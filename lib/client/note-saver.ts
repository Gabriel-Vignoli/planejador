import type { ApiError } from "@/lib/client/data";
import type { Draft } from "@/lib/types";

export type SaveStatus = "saved" | "dirty" | "failed" | "conflict";
type Patch = Draft<"notes">;
type Write = (patch: Patch, base?: string) => Promise<ApiError | null>;

const SAVE_AFTER = 800;
const RETRY_MAX = 30_000;

/**
 * Guarda o que falta salvar de uma página do caderno. Vive fora do componente:
 * sair da tela, ou perder a rede, não joga fora o que foi escrito.
 */
export class NoteSaver {
  status: SaveStatus = "saved";
  /** Sobe quando o conteúdo é trocado pelo do servidor: o editor precisa remontar. */
  version = 0;
  /** Mudanças ainda não confirmadas pelo servidor. */
  pending: Patch = {};
  private sending: Patch | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private listeners = new Set<() => void>();

  constructor(
    /** Versão do servidor em que as mudanças se apoiam. */
    public base: string | undefined,
    private write: Write,
  ) {}

  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };
  getStatus = () => this.status;
  getVersion = () => this.version;

  get idle() {
    return !this.sending && !Object.keys(this.pending).length;
  }
  /** Tudo que o servidor ainda não tem, para reabrir a página como estava. */
  get draft(): Patch {
    return { ...this.sending, ...this.pending };
  }

  change(patch: Patch) {
    this.pending = { ...this.pending, ...patch };
    if (this.status === "conflict") return;
    if (this.status === "saved") this.setStatus("dirty");
    this.schedule(SAVE_AFTER);
  }

  flush = async () => {
    clearTimeout(this.timer);
    if (this.sending || this.status === "conflict" || this.idle) return;
    // Texto primeiro: um desenho grande demais não pode levar o texto junto.
    const { drawing, ...text } = this.pending;
    const next: Patch = Object.keys(text).length ? text : { drawing };
    this.pending = Object.keys(text).length && drawing ? { drawing } : {};
    this.sending = next;
    const updatedAt = new Date().toISOString();
    const error = await this.write({ ...next, updatedAt }, this.base);
    this.sending = null;
    if (!error) {
      this.base = updatedAt;
      this.failures = 0;
      if (this.idle) return this.setStatus("saved");
      this.setStatus("dirty");
      return this.schedule(0);
    }
    this.pending = { ...next, ...this.pending };
    if (error.status === 409) return this.setStatus("conflict");
    this.setStatus("failed");
    this.schedule(Math.min(RETRY_MAX, 2_000 * 2 ** this.failures++));
  };

  /** Conflito: fica com o que está nesta tela, por cima do outro aparelho. */
  keepMine() {
    this.base = undefined;
    this.setStatus("dirty");
    void this.flush();
  }
  /** Descarta o que está aqui e aceita a versão do servidor. */
  takeTheirs(base: string) {
    clearTimeout(this.timer);
    this.pending = {};
    this.base = base;
    this.version++;
    this.setStatus("saved");
  }

  private schedule(delay: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(this.flush, delay);
  }
  private setStatus(status: SaveStatus) {
    this.status = status;
    this.listeners.forEach((notify) => notify());
  }
}

const savers = new Map<string, NoteSaver>();

export function noteSaver(id: string, base: string, write: Write) {
  let saver = savers.get(id);
  if (!saver) savers.set(id, (saver = new NoteSaver(base, write)));
  return saver;
}
export const forgetNote = (id: string) => savers.delete(id);
export const hasUnsavedNotes = () =>
  [...savers.values()].some((saver) => !saver.idle);
export const flushNotes = () => savers.forEach((saver) => void saver.flush());
