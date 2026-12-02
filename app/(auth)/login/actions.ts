"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSafeRedirectPath } from "@/lib/auth/redirect";
import { createClient } from "@/utils/supabase/server";

export type LoginActionState = {
  error?: string;
};

const INVALID_CREDENTIALS = "Email o contraseña incorrectos.";
const UNEXPECTED_ERROR = "No pudimos iniciar sesión. Intentá de nuevo.";

export async function login(
  _state: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = getSafeRedirectPath(String(formData.get("next") ?? ""));

  if (!email || !password) {
    return { error: "Completá tu email y contraseña." };
  }

  const supabase = createClient(await cookies());
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return {
      error:
        error.code === "invalid_credentials"
          ? INVALID_CREDENTIALS
          : UNEXPECTED_ERROR,
    };
  }

  redirect(next);
}
