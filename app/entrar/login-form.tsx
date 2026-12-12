"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { send } from "@/lib/client/data";

export function LoginForm() {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      await send("/api/login", "POST", {
        email: form.get("email"),
        password: form.get("password"),
      });
      // Carga completa: nada da sessão anterior sobra na memória.
      window.location.assign("/");
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="mt-6 flex flex-col gap-4">
      <Field label="E-mail" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
        />
      </Field>
      <Field label="Senha" htmlFor="password" error={error}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={!!error}
          aria-describedby={error ? "password-error" : undefined}
        />
      </Field>
      <Button
        type="submit"
        variant="primary"
        disabled={busy}
        className="mt-1 h-11"
      >
        {busy ? "Entrando" : "Entrar"}
      </Button>
    </form>
  );
}
