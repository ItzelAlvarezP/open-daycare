import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/current-user";
import { AppSidebar, type SidebarUser } from "../_components/app-sidebar";

// El layout valida la sesión en el servidor antes de renderizar el shell privado.
export const instant = false;

function toSidebarUser(user: CurrentUser): SidebarUser {
  if (user.profile) {
    return {
      fullName: user.profile.fullName,
      roleLabel: user.profile.roleLabel,
      daycareName: user.profile.daycareName,
    };
  }

  // Sesión válida sin perfil en public.users: evitamos un loop de redirects.
  return {
    fullName: user.email?.split("@")[0] ?? "Usuario",
    roleLabel: "Sin perfil",
    daycareName: "",
  };
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-dvh md:flex">
      <AppSidebar user={toSidebarUser(user)} />
      {children}
    </div>
  );
}
