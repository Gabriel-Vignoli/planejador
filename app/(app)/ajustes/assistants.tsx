"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus } from "lucide-react";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Empty } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Switch } from "@/components/ui/field";
import { toast } from "@/components/ui/toaster";
import { request, send } from "@/lib/client/data";
import { useToday } from "@/lib/client/today";
import { localDay, relativeDay } from "@/lib/dates";

type ApiKey = {
  id: string;
  name: string;
  hint: string;
  canWrite: boolean;
  lastUsedAt: string | null;
};

const none = () => () => {};
const useAddress = () =>
  useSyncExternalStore(
    none,
    () => `${window.location.origin}/api/mcp`,
    () => "",
  );

/** Chaves para o OpenBot, o Claude e outros assistentes lerem e anotarem aqui. */
export function Assistants() {
  const client = useQueryClient();
  const today = useToday();
  const address = useAddress();
  const { data: keys, error } = useQuery({
    queryKey: ["keys"],
    queryFn: () => request<ApiKey[]>("/api/keys"),
  });
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ApiKey | null>(null);
  const refresh = () => client.invalidateQueries({ queryKey: ["keys"] });

  async function remove(key: ApiKey) {
    try {
      await send(`/api/keys/${key.id}`, "DELETE");
      toast({ title: "Chave apagada. Quem a usava perdeu o acesso" });
    } catch (problem) {
      toast({ title: (problem as Error).message, tone: "error" });
    }
    void refresh();
  }

  return (
    <Card>
      <CardHeader title="Assistentes">
        <Button
          size="sm"
          variant="primary"
          icon={Plus}
          onClick={() => setCreating(true)}
        >
          Chave
        </Button>
      </CardHeader>
      <p className="text-sm text-ink-2">
        Uma chave deixa um assistente, como um Bot do OpenBot, ver o seu
        planejador por este endereço MCP. Nenhum deles apaga nada nem lê o
        Caderno.
      </p>
      <div className="mt-3 flex items-center gap-2 rounded-xl bg-well py-1.5 pr-1.5 pl-3">
        <code className="min-w-0 flex-1 truncate text-[13px]">{address}</code>
        <CopyButton text={address} label="Copiar" />
      </div>
      <div className="mt-4">
        {error ? (
          <p role="alert" className="text-sm text-alert">
            Não deu para ver as chaves. {error.message}
          </p>
        ) : keys?.length ? (
          <ul className="divide-y divide-line">
            {keys.map((key) => (
              <li key={key.id} className="flex items-center gap-2 py-2.5">
                <span className="min-w-0 flex-1 break-words">
                  {key.name}
                  <span className="block text-[13px] text-ink-3">
                    Termina em {key.hint}.{" "}
                    {key.canWrite ? "Vê e anota" : "Só vê"}.{" "}
                    {key.lastUsedAt
                      ? `Usada por último: ${relativeDay(localDay(new Date(key.lastUsedAt)), today).toLowerCase()}`
                      : "Ainda não foi usada"}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => setDeleting(key)}
                >
                  Apagar
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          keys && <Empty>Nenhuma chave criada.</Empty>
        )}
      </div>
      {creating && (
        <CreateKey onCreated={refresh} onClose={() => setCreating(false)} />
      )}
      {deleting && (
        <ConfirmDialog
          open
          onClose={() => setDeleting(null)}
          title="Apagar esta chave?"
          description={`Quem usa "${deleting.name}" perde o acesso na hora.`}
          confirmLabel="Apagar"
          onConfirm={() => void remove(deleting)}
        />
      )}
    </Card>
  );
}

function CreateKey({
  onCreated,
  onClose,
}: {
  onCreated: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [canWrite, setCanWrite] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [key, setKey] = useState<string>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const created = await send<{ key: string }>("/api/keys", "POST", {
        name,
        canWrite,
      });
      setKey(created.key);
      onCreated();
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  }

  if (key)
    return (
      <Dialog
        open
        onClose={onClose}
        title="Copie a chave agora"
        description="Ela não aparece de novo. Se perder, apague e crie outra."
      >
        <code
          aria-label="Chave"
          className="block rounded-xl bg-well p-3 text-[13px] break-all select-all"
        >
          {key}
        </code>
        <div className="mt-5 flex justify-end gap-2">
          <CopyButton text={key} label="Copiar chave" />
          <Button variant="primary" onClick={onClose}>
            Já guardei
          </Button>
        </div>
      </Dialog>
    );

  return (
    <Dialog open onClose={onClose} title="Nova chave">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Para quem é" htmlFor="key-name" error={error}>
          <Input
            id="key-name"
            placeholder="OpenBot"
            value={name}
            maxLength={60}
            required
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Switch
          label="Pode anotar (tarefas, gastos, treinos)"
          checked={canWrite}
          onChange={setCanWrite}
        />
        <Button
          type="submit"
          variant="primary"
          disabled={busy || !name.trim()}
          className="self-end px-6"
        >
          Criar chave
        </Button>
      </form>
    </Dialog>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  return (
    <Button
      size="sm"
      icon={Copy}
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => toast({ title: "Copiado" }),
          () =>
            toast({ title: "Selecione o texto e copie à mão", tone: "error" }),
        )
      }
    >
      {label}
    </Button>
  );
}
