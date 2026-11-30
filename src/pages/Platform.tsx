// Platform console — platform admins (you + Barrie) manage every gym here.
// Gated: non-admins are redirected home. All privileged work goes through the
// manage-gyms edge function.
import { useEffect, useState, useCallback } from "react";
import { Navigate } from "react-router-dom";
import { Loader2, Plus, Building2, Users, UserPlus, Sprout, Power, Palette } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  isPlatformAdmin,
  listGyms,
  createGym,
  updateGym,
  assignUser,
  seedContent,
  buildBranding,
  type GymRow,
} from "@/lib/platformGyms";

export default function Platform() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [gyms, setGyms] = useState<GymRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  useEffect(() => { isPlatformAdmin().then(setAllowed); }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try { setGyms(await listGyms()); }
    catch (e: any) { toast.error(e.message || "Couldn't load gyms"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { if (allowed) reload(); }, [allowed, reload]);

  if (allowed === null) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }
  if (!allowed) return <Navigate to="/" replace />;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Building2 className="h-6 w-6 text-primary" />
          <h1 className="font-heading text-2xl tracking-wide">Platform</h1>
          <span className="text-sm text-muted-foreground">· {gyms.length} gym{gyms.length === 1 ? "" : "s"}</span>
        </div>
        <Button onClick={() => setAdding((a) => !a)} className="gap-1">
          <Plus className="h-4 w-4" /> Add gym
        </Button>
      </div>

      {adding && <AddGymForm onDone={() => { setAdding(false); reload(); }} />}

      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground py-10 justify-center">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading gyms…
        </div>
      ) : (
        <div className="space-y-3">
          {gyms.map((g) => <GymCard key={g.id} gym={g} onChange={reload} />)}
        </div>
      )}
    </div>
  );
}

function Swatch({ branding }: { branding: any }) {
  const primary = branding?.theme?.primary || "84.8 100% 46.5%";
  return <span className="inline-block h-5 w-5 rounded-md border border-border" style={{ background: `hsl(${primary})` }} />;
}

function GymCard({ gym, onChange }: { gym: GymRow; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [openAssign, setOpenAssign] = useState(false);
  const [openTheme, setOpenTheme] = useState(false);

  const toggleStatus = async () => {
    setBusy(true);
    try {
      await updateGym(gym.id, { status: gym.status === "active" ? "suspended" : "active" });
      toast.success(gym.status === "active" ? "Suspended" : "Reactivated");
      onChange();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };

  const seed = async () => {
    if (!confirm(`Copy ETL's starter content (recipes, workout of the week, posts, wellness) into ${gym.name}?`)) return;
    setBusy(true);
    try {
      const r = await seedContent(gym.id, "etl");
      toast.success("Seeded: " + Object.entries(r.results).map(([k, v]) => `${k} ${v}`).join(", "));
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };

  return (
    <Card className={gym.status === "suspended" ? "opacity-60" : ""}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <Swatch branding={gym.branding} />
            <div className="min-w-0">
              <div className="font-semibold text-sm truncate">
                {gym.name} <span className="text-muted-foreground font-normal">· {gym.id}</span>
                {gym.status === "suspended" && <span className="ml-2 text-[10px] text-amber-600">suspended</span>}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {gym.branding?.app_name || "—"} · {gym.active_count}/{gym.roster_count} active · {gym.app_users} app users
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => setOpenTheme((o) => !o)} className="gap-1 h-8"><Palette className="h-3.5 w-3.5" /> Brand</Button>
            <Button size="sm" variant="outline" onClick={() => setOpenAssign((o) => !o)} className="gap-1 h-8"><UserPlus className="h-3.5 w-3.5" /> Assign</Button>
            {gym.id !== "etl" && <Button size="sm" variant="outline" onClick={seed} disabled={busy} className="gap-1 h-8"><Sprout className="h-3.5 w-3.5" /> Seed</Button>}
            {gym.id !== "etl" && <Button size="sm" variant="ghost" onClick={toggleStatus} disabled={busy} className="gap-1 h-8"><Power className="h-3.5 w-3.5" /></Button>}
          </div>
        </div>
        {openTheme && <ThemeEditor gym={gym} onDone={() => { setOpenTheme(false); onChange(); }} />}
        {openAssign && <AssignForm gymId={gym.id} onDone={() => setOpenAssign(false)} />}
      </CardContent>
    </Card>
  );
}

function Field({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <Input {...p} className="h-8 text-sm" />
    </label>
  );
}

function AddGymForm({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ id: "", name: "", app_name: "", brand_name: "", primary: "20 90% 52%", logo_light: "", logo_dark: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async () => {
    if (!f.id || !f.name) { toast.error("Slug and name required"); return; }
    setBusy(true);
    try {
      await createGym({
        id: f.id, name: f.name,
        branding: buildBranding({
          app_name: f.app_name || f.name, brand_name: f.brand_name || f.name,
          primary: f.primary, logo_light: f.logo_light, logo_dark: f.logo_dark,
        }),
      });
      toast.success("Gym created");
      onDone();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };

  return (
    <Card><CardContent className="p-4 space-y-3">
      <div className="font-semibold text-sm">New gym</div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Slug (url-safe, e.g. ironworks)" value={f.id} onChange={set("id")} placeholder="ironworks" />
        <Field label="Name" value={f.name} onChange={set("name")} placeholder="Ironworks Strength" />
        <Field label="App name (shown to members)" value={f.app_name} onChange={set("app_name")} placeholder="Ironworks" />
        <Field label="Brand name (Powered by …)" value={f.brand_name} onChange={set("brand_name")} placeholder="Ironworks Strength" />
        <Field label="Primary colour (HSL triple)" value={f.primary} onChange={set("primary")} placeholder="20 90% 52%" />
        <div />
        <Field label="Logo URL (light bg)" value={f.logo_light} onChange={set("logo_light")} placeholder="https://…" />
        <Field label="Logo URL (dark bg)" value={f.logo_dark} onChange={set("logo_dark")} placeholder="https://…" />
      </div>
      <p className="text-[11px] text-muted-foreground">Colour is an HSL triple like <code>20 90% 52%</code> (hue sat light) — same format as the theme.</p>
      <div className="flex gap-2">
        <Button size="sm" onClick={submit} disabled={busy} className="gap-1">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </CardContent></Card>
  );
}

function ThemeEditor({ gym, onDone }: { gym: GymRow; onDone: () => void }) {
  const b = gym.branding || {};
  const [f, setF] = useState({
    app_name: b.app_name || "", brand_name: b.brand_name || "",
    primary: b.theme?.primary || "84.8 100% 46.5%",
    logo_light: b.logo_light || "", logo_dark: b.logo_dark || "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF((s) => ({ ...s, [k]: e.target.value }));
  const save = async () => {
    setBusy(true);
    try {
      await updateGym(gym.id, { branding: buildBranding({ ...f, accent: f.primary }) });
      toast.success("Branding updated");
      onDone();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="rounded-lg border border-border/60 p-3 grid grid-cols-2 gap-3">
      <Field label="App name" value={f.app_name} onChange={set("app_name")} />
      <Field label="Brand name" value={f.brand_name} onChange={set("brand_name")} />
      <Field label="Primary colour (HSL)" value={f.primary} onChange={set("primary")} />
      <div />
      <Field label="Logo (light)" value={f.logo_light} onChange={set("logo_light")} />
      <Field label="Logo (dark)" value={f.logo_dark} onChange={set("logo_dark")} />
      <div className="col-span-2 flex gap-2">
        <Button size="sm" onClick={save} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save branding"}</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Close</Button>
      </div>
    </div>
  );
}

function AssignForm({ gymId, onDone }: { gymId: string; onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "staff">("member");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!email) return;
    setBusy(true);
    try {
      await assignUser(email, gymId, role);
      toast.success(`Assigned to ${gymId}`);
      setEmail("");
      onDone();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="rounded-lg border border-border/60 p-3 flex items-end gap-2 flex-wrap">
      <label className="flex-1 min-w-[200px] space-y-1">
        <span className="text-[11px] text-muted-foreground">Assign a user by email (they must have signed up)</span>
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="person@example.com" className="h-8 text-sm" />
      </label>
      <select value={role} onChange={(e) => setRole(e.target.value as any)} className="h-8 rounded-md border border-border bg-background px-2 text-sm">
        <option value="member">Member</option>
        <option value="staff">Staff</option>
      </select>
      <Button size="sm" onClick={submit} disabled={busy} className="gap-1 h-8">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />} Assign</Button>
    </div>
  );
}
