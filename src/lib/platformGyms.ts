// Platform console data layer — talks to the manage-gyms edge function (platform
// admins only). The edge function verifies the caller's JWT against
// public.platform_admins, so there's no secret to hold client-side.
import { supabase } from "@/lib/supabase";

export interface GymRow {
  id: string;
  name: string;
  status: "active" | "suspended";
  branding: any;
  features: any;
  created_at: string;
  roster_count: number;
  active_count: number;
  app_users: number;
}

/** Is the signed-in user a platform admin? (reads their own allowlist row). */
export async function isPlatformAdmin(): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  return !!data;
}

async function call<T = any>(body: any): Promise<T> {
  const { data, error } = await supabase.functions.invoke("manage-gyms", { body });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export const listGyms = () => call<{ gyms: GymRow[] }>({ action: "list" }).then((r) => r.gyms);

export const createGym = (gym: { id: string; name: string; branding: any }) =>
  call({ action: "create", gym });

export const updateGym = (id: string, patch: { name?: string; branding?: any; status?: string }) =>
  call({ action: "update", id, patch });

export const assignUser = (email: string, gym_id: string, role: "member" | "staff") =>
  call({ action: "assignUser", email, gym_id, role });

export const seedContent = (target: string, source = "etl", tables?: string[]) =>
  call<{ results: Record<string, string> }>({ action: "seedContent", target, source, tables });

/** Build the branding JSON the app expects from simple form fields. */
export function buildBranding(f: {
  app_name: string;
  brand_name: string;
  tagline?: string;
  logo_light?: string;
  logo_dark?: string;
  primary: string; // HSL triple, e.g. "20 90% 52%"
  accent?: string;
}) {
  const primary = f.primary.trim();
  const accent = (f.accent || f.primary).trim();
  return {
    app_name: f.app_name,
    brand_name: f.brand_name,
    tagline: f.tagline || `Powered by ${f.brand_name}`,
    logo_light: f.logo_light || "",
    logo_dark: f.logo_dark || "",
    theme: { primary, accent, ring: primary, sidebar_primary: primary },
  };
}
