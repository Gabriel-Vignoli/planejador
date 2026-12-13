"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { send } from "@/lib/client/data";

export function LoginForm() {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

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
    <form method="post" onSubmit={submit} className="mt-7 flex flex-col gap-5">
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
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            spellCheck={false}
            required
            aria-invalid={!!error}
            aria-describedby={error ? "password-error" : undefined}
            className="pr-12"
          />
          <button
            type="button"
            aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
            aria-controls="password"
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-ink-2 hover:text-ink"
          >
            {visible ? (
              <EyeOff aria-hidden size={18} />
            ) : (
              <Eye aria-hidden size={18} />
            )}
          </button>
        </div>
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
