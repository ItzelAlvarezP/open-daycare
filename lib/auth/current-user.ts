import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

export type UserRole = "staff" | "parent" | "admin";

const ROLE_LABELS: Record<UserRole, string> = {
  staff: "Docente",
  parent: "Familia",
  admin: "Admin",
};

export type CurrentUserProfile = {
  id: string;
  fullName: string;
  role: UserRole;
  roleLabel: string;
  daycareName: string;
};

export type CurrentUser = {
  id: string;
  email: string | null;
  profile: CurrentUserProfile | null;
};

/**
 * Verifica la sesión con getClaims() (firma del JWT) y carga el perfil
 * de public.users con el nombre de su guardería.
 * Devuelve null solo cuando no hay sesión válida.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  const { data: profile } = await supabase
    .from("users")
    .select("full_name, role, daycares(name)")
    .eq("id", userId)
    .maybeSingle();

  return {
    id: userId,
    email: data.claims.email ?? null,
    profile: profile ? mapProfile(userId, profile) : null,
  };
}

type ProfileRow = {
  full_name: string;
  role: UserRole;
  daycares: { name: string } | { name: string }[] | null;
};

function mapProfile(id: string, row: ProfileRow): CurrentUserProfile {
  const daycare = Array.isArray(row.daycares) ? row.daycares[0] : row.daycares;

  return {
    id,
    fullName: row.full_name,
    role: row.role,
    roleLabel: ROLE_LABELS[row.role] ?? "Familia",
    daycareName: daycare?.name ?? "",
  };
}
