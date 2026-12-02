"use client";

import { useActionState } from "react";
import { login, type LoginActionState } from "./actions";

const INITIAL_STATE: LoginActionState = {};

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, INITIAL_STATE);

  return (
    <form action={action}>
      <input type="hidden" name="next" value={next} />

      <label htmlFor="email" className="mb-2 block text-xs font-bold tracking-[.7px] text-muted-dark">
        EMAIL
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        className="mb-[18px] w-full rounded-cta border border-auth-border bg-white px-4 py-3.5 text-[15px] text-ink placeholder:text-placeholder focus:outline-none"
      />

      <label htmlFor="password" className="mb-2 block text-xs font-bold tracking-[.7px] text-muted-dark">
        CONTRASEÑA
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="••••••••"
        required
        className="mb-[10px] w-full rounded-cta border border-auth-border bg-white px-4 py-3.5 text-[15px] text-ink placeholder:text-placeholder focus:outline-none"
      />

      <div className="mb-5 text-right">
        <a href="#" className="text-[13.5px] font-bold text-clay-deep">
          ¿Olvidaste tu contraseña?
        </a>
      </div>

      {state.error && (
        <p
          role="alert"
          className="mb-4 rounded-cta border border-clay bg-clay-soft px-4 py-3 text-[13.5px] font-semibold text-clay-dark"
        >
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-[15px] bg-[linear-gradient(180deg,var(--color-cta-from),var(--color-cta-to))] py-[15px] text-center text-base font-extrabold text-white shadow-auth-cta disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? "Ingresando…" : "Iniciar sesión"}
      </button>
    </form>
  );
}
