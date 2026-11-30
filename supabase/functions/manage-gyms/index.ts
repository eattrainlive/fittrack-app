// Supabase Edge Function: manage-gyms
// The platform console's privileged backend. ONLY platform admins (you + Barrie,
// per public.platform_admins) may call it. Verifies the caller's JWT and checks
// platform_admins — no shared secret, because this spans every tenant.
// Deploy: supabase functions deploy manage-gyms
//
// Actions:
//   { action:"list" }                                  -> all gyms + member/active counts
//   { action:"create", gym:{id,name,branding} }        -> add a tenant
//   { action:"update", id, patch:{name?,branding?,status?} } -> edit a tenant
//   { action:"assignUser", email, gym_id, role }       -> move a member/staff onto a gym
//   { action:"seedContent", target, source?, tables? } -> copy starter content to a new gym

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (o: any, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

// Content tables safe to clone into a fresh gym (standalone, gym-owned, no member
// PII, no internal FK remapping needed). Programmes/challenges follow once
// per-gym feature_settings lands.
const SEED_TABLES = ["stream_recipes", "workout_of_week", "content_posts", "wellness_tracks"];

async function pageAll(q: (from: number) => Promise<{ data: any[] | null }>): Promise<any[]> {
  const out: any[] = [];
  for (let f = 0; ; f += 1000) { const { data } = await q(f); out.push(...(data || [])); if (!data || data.length < 1000) break; }
  return out;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { autoRefreshToken: false, persistSession: false } });

  try {
    // ── Auth: must be a signed-in platform admin ──────────────────────────────
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const { data: userData } = await db.auth.getUser(token);
    const uid = userData?.user?.id;
    if (!uid) return json({ error: "not signed in" }, 401);
    const { data: admin } = await db.from("platform_admins").select("user_id").eq("user_id", uid).maybeSingle();
    if (!admin) return json({ error: "platform admins only" }, 403);

    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === "list") {
      const { data: gyms } = await db.from("gyms").select("*").order("created_at");
      // member + active counts per gym (paginated; roster can be large).
      const roster = await pageAll((f) => db.from("gym_members").select("gym_id, status").range(f, f + 999));
      const members = await pageAll((f) => db.from("members").select("gym_id").range(f, f + 999));
      const memberCount: Record<string, number> = {};
      const activeCount: Record<string, number> = {};
      const appCount: Record<string, number> = {};
      for (const r of roster) {
        const g = r.gym_id || "etl";
        memberCount[g] = (memberCount[g] || 0) + 1;
        if (r.status === "active") activeCount[g] = (activeCount[g] || 0) + 1;
      }
      for (const m of members) { const g = m.gym_id || "etl"; appCount[g] = (appCount[g] || 0) + 1; }
      const out = (gyms || []).map((g: any) => ({
        ...g,
        roster_count: memberCount[g.id] || 0,
        active_count: activeCount[g.id] || 0,
        app_users: appCount[g.id] || 0,
      }));
      return json({ ok: true, gyms: out });
    }

    if (action === "create") {
      const g = body.gym || {};
      const id = String(g.id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
      if (!id) return json({ error: "a url-safe slug is required" }, 400);
      if (!g.name) return json({ error: "name is required" }, 400);
      const { error } = await db.from("gyms").insert({
        id, name: g.name, status: "active",
        branding: g.branding || {}, features: g.features || {},
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true, id });
    }

    if (action === "update") {
      const id = String(body.id || "").trim();
      if (!id) return json({ error: "id required" }, 400);
      const patch: any = {};
      if (body.patch?.name !== undefined) patch.name = body.patch.name;
      if (body.patch?.branding !== undefined) patch.branding = body.patch.branding;
      if (body.patch?.status !== undefined) patch.status = body.patch.status;
      if (!Object.keys(patch).length) return json({ error: "nothing to update" }, 400);
      const { error } = await db.from("gyms").update(patch).eq("id", id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "assignUser") {
      const email = String(body.email || "").trim().toLowerCase();
      const gym_id = String(body.gym_id || "").trim();
      const role = body.role === "staff" ? "staff" : "member";
      if (!email || !gym_id) return json({ error: "email and gym_id required" }, 400);
      // Confirm the gym exists.
      const { data: gym } = await db.from("gyms").select("id").eq("id", gym_id).maybeSingle();
      if (!gym) return json({ error: "unknown gym" }, 400);
      if (role === "member") {
        const { data, error } = await db.from("members").update({ gym_id }).ilike("email", email).select("id");
        if (error) return json({ error: error.message }, 400);
        if (!data?.length) return json({ error: "no app member with that email (they must sign up first)" }, 404);
        return json({ ok: true, updated: data.length });
      } else {
        // Staff: find their auth user by email, ensure staff_users row, set gym.
        const { data: list } = await db.auth.admin.listUsers();
        const u = list?.users?.find((x: any) => String(x.email).toLowerCase() === email);
        if (!u) return json({ error: "no auth user with that email" }, 404);
        await db.from("staff_users").upsert({ user_id: u.id, gym_id, note: email }, { onConflict: "user_id" });
        return json({ ok: true });
      }
    }

    if (action === "seedContent") {
      const target = String(body.target || "").trim();
      const source = String(body.source || "etl").trim();
      if (!target || target === source) return json({ error: "valid target gym required" }, 400);
      const tables: string[] = Array.isArray(body.tables) && body.tables.length ? body.tables : SEED_TABLES;
      const results: Record<string, any> = {};
      for (const t of tables) {
        if (!SEED_TABLES.includes(t)) { results[t] = "skipped (not seedable)"; continue; }
        try {
          const rows = await pageAll((f) => db.from(t).select("*").eq("gym_id", source).range(f, f + 999));
          if (!rows.length) { results[t] = "0 (source empty)"; continue; }
          const cloned = rows.map((r: any) => {
            const { id, created_at, updated_at, ...rest } = r;
            return { ...rest, gym_id: target };
          });
          const { error } = await db.from(t).insert(cloned);
          results[t] = error ? `error: ${error.message}` : `copied ${cloned.length}`;
        } catch (e: any) { results[t] = `error: ${e.message}`; }
      }
      return json({ ok: true, results });
    }

    return json({ error: "unknown action" }, 400);
  } catch (e: any) {
    return json({ error: e.message || String(e) }, 500);
  }
});
