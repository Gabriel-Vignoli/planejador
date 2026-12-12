"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Download, LogOut } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Assistants } from "./assistants";
import { EndedItems } from "@/components/ended-items";
import { Loaded, PageTitle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toaster";
import { send, useMe, type Me } from "@/lib/client/data";
import { setTheme, useTheme } from "@/lib/client/theme";
import { useToday } from "@/lib/client/today";

export function SettingsPage() {
  const me = useMe();
  const today = useToday();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <PageTitle>Ajustes</PageTitle>
      <Loaded queries={[me]}>
        {() => (
          <>
            <Profile me={me.data!} />
            <Appearance />
            <Password />
            <EndedItems
              today={today}
              kinds={["routine", "tracker", "care", "habit", "quit"]}
            />
            <Assistants />
            <Account email={me.data!.email} />
          </>
        )}
      </Loaded>
    </div>
  );
}

/** Cuida do envio: trava o botão, mostra o erro e avisa quando deu certo. */
function useSubmit(run: (form: HTMLFormElement) => Promise<string>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError(undefined);
    try {
      toast({ title: await run(form) });
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  }
  return { busy, error, onSubmit };
}

function Row({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-1 text-sm">
      {children}
    </div>
  );
}

function Profile({ me }: { me: Me }) {
  const client = useQueryClient();
  const { busy, error, onSubmit } = useSubmit(async (form) => {
    const data = new FormData(form);
    const saved = await send<Me>("/api/me", "PATCH", {
      name: data.get("name"),
      waterGoal: Number(data.get("waterGoal")),
      workoutGoal: Number(data.get("workoutGoal")),
    });
    client.setQueryData(["me"], saved);
    return "Salvo";
  });
  return (
    <Card>
      <CardHeader title="Perfil e metas" />
      <form onSubmit={onSubmit} className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <Field label="Nome" htmlFor="name" error={error}>
            <Input
              id="name"
              name="name"
              defaultValue={me.name}
              maxLength={60}
              required
            />
          </Field>
        </div>
        <Field label="Copos de água por dia" htmlFor="waterGoal">
          <Input
            id="waterGoal"
            name="waterGoal"
            type="number"
            min={1}
            max={40}
            defaultValue={me.waterGoal}
            required
          />
        </Field>
        <Field label="Treinos por semana" htmlFor="workoutGoal">
          <Input
            id="workoutGoal"
            name="workoutGoal"
            type="number"
            min={1}
            max={14}
            defaultValue={me.workoutGoal}
            required
          />
        </Field>
        <Button
          type="submit"
          variant="primary"
          disabled={busy}
          className="col-span-2 justify-self-end px-6"
        >
          Salvar
        </Button>
      </form>
    </Card>
  );
}

function Appearance() {
  const theme = useTheme();
  return (
    <Card>
      <Row>
        <h2 className="text-[17px] font-semibold">Aparência</h2>
        <div className="w-full max-w-72">
          <Segmented
            stretch
            label="Tema"
            value={theme}
            onChange={setTheme}
            options={[
              { value: "system", label: "Do aparelho" },
              { value: "light", label: "Claro" },
              { value: "dark", label: "Escuro" },
            ]}
          />
        </div>
      </Row>
    </Card>
  );
}

function Password() {
  const { busy, error, onSubmit } = useSubmit(async (form) => {
    const data = new FormData(form);
    await send("/api/me", "PUT", {
      current: data.get("current"),
      next: data.get("next"),
    });
    form.reset();
    return "Senha trocada. Os outros aparelhos precisam entrar de novo";
  });
  return (
    <Card>
      <CardHeader title="Trocar a senha" />
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Senha atual" htmlFor="current" error={error}>
          <Input
            id="current"
            name="current"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <Field
          label="Senha nova"
          htmlFor="next"
          hint="Pelo menos 10 caracteres."
        >
          <Input
            id="next"
            name="next"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={200}
            required
          />
        </Field>
        <Button
          type="submit"
          variant="primary"
          disabled={busy}
          className="self-end px-6"
        >
          Trocar senha
        </Button>
      </form>
    </Card>
  );
}

function Account({ email }: { email: string }) {
  const client = useQueryClient();
  return (
    <Card>
      <CardHeader title="Conta" />
      <Row>
        <p className="min-w-0 break-words text-ink-2">{email}</p>
        <Button
          icon={LogOut}
          onClick={() =>
            send("/api/logout", "POST").then(
              () => {
                client.clear();
                window.location.replace("/entrar");
              },
              (problem: Error) =>
                toast({ title: problem.message, tone: "error" }),
            )
          }
        >
          Sair
        </Button>
      </Row>
      <Row>
        <p className="text-ink-2">Uma cópia de tudo, em JSON</p>
        <a
          href="/api/export"
          download
          className="inline-flex h-10 items-center gap-2 rounded-full bg-paper px-4 text-sm font-medium shadow-lift transition-colors hover:bg-well"
        >
          <Download size={16} strokeWidth={1.75} aria-hidden />
          Baixar cópia
        </a>
      </Row>
    </Card>
  );
}
