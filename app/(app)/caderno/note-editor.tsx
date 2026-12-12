"use client";

import { Highlight } from "@tiptap/extension-highlight";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import clsx from "clsx";
import {
  Bold,
  Eraser,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Pencil,
  Quote,
  Redo2,
  Strikethrough,
  Type,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useActions } from "@/lib/client/data";
import type { Stroke } from "@/lib/db/schema";
import { PAPER_WIDTH, eraseAt, strokePath } from "@/lib/domain/drawing";
import type { Draft, Rows } from "@/lib/types";

type Tool = "type" | "pencil" | "marker" | "eraser";

const TOOLS: { value: Tool; label: string; icon: LucideIcon }[] = [
  { value: "type", label: "Escrever", icon: Type },
  { value: "pencil", label: "Lápis", icon: Pencil },
  { value: "marker", label: "Marcador", icon: Highlighter },
  { value: "eraser", label: "Borracha", icon: Eraser },
];
const INKS = [
  { value: "var(--ink)", label: "Preto" },
  { value: "var(--c-slate)", label: "Azul" },
  { value: "var(--c-brick)", label: "Vermelho" },
  { value: "var(--c-moss)", label: "Verde" },
  { value: "var(--c-amber)", label: "Laranja" },
];
const SAVE_AFTER = 800;

/** Junta as mudanças e grava depois de uma pausa, ou na hora ao sair da página. */
function useAutosave(id: string) {
  const { edit } = useActions("notes");
  const pending = useRef<Draft<"notes">>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  return useMemo(() => {
    const flush = () => {
      clearTimeout(timer.current);
      if (!Object.keys(pending.current).length) return;
      const patch = pending.current;
      pending.current = {};
      void edit(id, { ...patch, updatedAt: new Date().toISOString() });
    };
    const save = (patch: Draft<"notes">) => {
      pending.current = { ...pending.current, ...patch };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_AFTER);
    };
    return { save, flush };
  }, [edit, id]);
}

export function NoteEditor({ note }: { note: Rows["notes"] }) {
  const { save, flush } = useAutosave(note.id);
  const [title, setTitle] = useState(note.title);
  const [tool, setTool] = useState<Tool>("type");
  const [ink, setInk] = useState(INKS[0].value);
  const [strokes, setStrokes] = useState<Stroke[]>(note.drawing);
  const [undone, setUndone] = useState<Stroke[][]>([]);
  const [past, setPast] = useState<Stroke[][]>([]);

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [flush]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, protocols: ["http", "https", "mailto"] },
      }),
      Highlight,
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: "Comece a escrever" }),
    ],
    content: note.content,
    immediatelyRender: false,
    editorProps: {
      attributes: { "aria-label": "Texto da página", class: "note-text" },
    },
    onUpdate: ({ editor: current }) =>
      save({
        content: current.getJSON(),
        excerpt: current.getText({ blockSeparator: " " }).trim().slice(0, 140),
      }),
  });

  function draw(next: Stroke[], before = strokes) {
    setPast((history) => [...history.slice(-50), before]);
    setUndone([]);
    setStrokes(next);
    save({ drawing: next });
  }
  function step(
    from: Stroke[][],
    setFrom: typeof setPast,
    setTo: typeof setPast,
  ) {
    const target = from.at(-1);
    if (!target) return;
    setFrom(from.slice(0, -1));
    setTo((history) => [...history, strokes]);
    setStrokes(target);
    save({ drawing: target });
  }

  return (
    <div className="min-w-0">
      <div className="sticky top-2 z-10 mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-sheet p-2 shadow-lift lg:top-20">
        <div role="group" aria-label="Ferramenta" className="flex gap-0.5">
          {TOOLS.map((option) => (
            <ToolButton
              key={option.value}
              {...option}
              text={option.label}
              active={tool === option.value}
              onClick={() => setTool(option.value)}
            />
          ))}
        </div>
        <span aria-hidden className="hidden h-6 w-px bg-line sm:block" />
        {tool === "type" ? (
          editor && <TextTools editor={editor} />
        ) : (
          <div className="flex items-center gap-1">
            {tool !== "eraser" &&
              INKS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-label={option.label}
                  aria-pressed={ink === option.value}
                  title={option.label}
                  onClick={() => setInk(option.value)}
                  className={clsx(
                    "relative size-7 rounded-full border-[3px] border-sheet outline-2 after:absolute after:-inset-1",
                    ink === option.value
                      ? "outline-ink"
                      : "outline-transparent",
                  )}
                  style={{ background: option.value }}
                />
              ))}
            <ToolButton
              label="Desfazer traço"
              icon={Undo2}
              disabled={!past.length}
              onClick={() => step(past, setPast, setUndone)}
            />
            <ToolButton
              label="Refazer traço"
              icon={Redo2}
              disabled={!undone.length}
              onClick={() => step(undone, setUndone, setPast)}
            />
          </div>
        )}
      </div>
      <div className="note-paper relative min-h-[70dvh] rounded-[20px] bg-paper px-5 pt-8 pb-16 shadow-lift sm:px-10">
        <input
          aria-label="Título da página"
          placeholder="Sem título"
          value={title}
          maxLength={200}
          onChange={(event) => {
            setTitle(event.target.value);
            save({ title: event.target.value });
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            // O focus() do Tiptap espera um quadro, e a primeira letra cairia no título.
            editor?.commands.setTextSelection(0);
            editor?.view.focus();
          }}
          className="mb-8 block h-8 w-full bg-transparent text-[26px] font-semibold tracking-[-0.01em] placeholder:text-ink-3 focus:outline-none"
        />
        <EditorContent editor={editor} />
        <Canvas tool={tool} ink={ink} strokes={strokes} onChange={draw} />
      </div>
    </div>
  );
}

function ToolButton({
  label,
  icon: Icon,
  text,
  active,
  disabled,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  text?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      // Mantém o cursor no texto ao clicar na barra.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={clsx(
        "inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-medium transition-colors disabled:opacity-35",
        text && "px-2.5",
        active ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-well",
      )}
    >
      <Icon size={17} strokeWidth={1.75} aria-hidden />
      {text && <span className="hidden sm:inline">{text}</span>}
    </button>
  );
}

function TextTools({ editor }: { editor: Editor }) {
  const on = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      h2: current.isActive("heading", { level: 2 }),
      h3: current.isActive("heading", { level: 3 }),
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      underline: current.isActive("underline"),
      strike: current.isActive("strike"),
      highlight: current.isActive("highlight"),
      bullet: current.isActive("bulletList"),
      ordered: current.isActive("orderedList"),
      tasks: current.isActive("taskList"),
      quote: current.isActive("blockquote"),
      undo: current.can().undo(),
      redo: current.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();
  return (
    <div
      role="group"
      aria-label="Formatação"
      className="flex flex-wrap items-center gap-0.5"
    >
      <ToolButton
        label="Título"
        icon={Heading2}
        active={on.h2}
        onClick={() => run().toggleHeading({ level: 2 }).run()}
      />
      <ToolButton
        label="Subtítulo"
        icon={Heading3}
        active={on.h3}
        onClick={() => run().toggleHeading({ level: 3 }).run()}
      />
      <ToolButton
        label="Negrito"
        icon={Bold}
        active={on.bold}
        onClick={() => run().toggleBold().run()}
      />
      <ToolButton
        label="Itálico"
        icon={Italic}
        active={on.italic}
        onClick={() => run().toggleItalic().run()}
      />
      <ToolButton
        label="Sublinhado"
        icon={Underline}
        active={on.underline}
        onClick={() => run().toggleUnderline().run()}
      />
      <ToolButton
        label="Riscado"
        icon={Strikethrough}
        active={on.strike}
        onClick={() => run().toggleStrike().run()}
      />
      <ToolButton
        label="Destacar texto"
        icon={Highlighter}
        active={on.highlight}
        onClick={() => run().toggleHighlight().run()}
      />
      <ToolButton
        label="Lista"
        icon={List}
        active={on.bullet}
        onClick={() => run().toggleBulletList().run()}
      />
      <ToolButton
        label="Lista numerada"
        icon={ListOrdered}
        active={on.ordered}
        onClick={() => run().toggleOrderedList().run()}
      />
      <ToolButton
        label="Lista de marcar"
        icon={ListChecks}
        active={on.tasks}
        onClick={() => run().toggleTaskList().run()}
      />
      <ToolButton
        label="Citação"
        icon={Quote}
        active={on.quote}
        onClick={() => run().toggleBlockquote().run()}
      />
      <ToolButton
        label="Desfazer"
        icon={Undo2}
        disabled={!on.undo}
        onClick={() => run().undo().run()}
      />
      <ToolButton
        label="Refazer"
        icon={Redo2}
        disabled={!on.redo}
        onClick={() => run().redo().run()}
      />
    </div>
  );
}

/** Folha transparente sobre o texto. Só recebe o toque quando há uma ferramenta de desenho. */
function Canvas({
  tool,
  ink,
  strokes,
  onChange,
}: {
  tool: Tool;
  ink: string;
  strokes: Stroke[];
  onChange: (next: Stroke[], before?: Stroke[]) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [current, setCurrent] = useState<Stroke | null>(null);
  // O que sobrou durante o gesto da borracha; só vira mudança ao soltar.
  const [erasing, setErasing] = useState<Stroke[] | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  const scale = size.width ? PAPER_WIDTH / size.width : 1;
  function locate(event: PointerEvent): [number, number, number] {
    const box = ref.current!.getBoundingClientRect();
    const round = (value: number) => Math.round(value * 10) / 10;
    return [
      round((event.clientX - box.left) * scale),
      round((event.clientY - box.top) * scale),
      round(event.pressure || 0.5),
    ];
  }

  function start(event: PointerEvent) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = locate(event);
    if (tool === "eraser")
      return setErasing(eraseAt(strokes, point[0], point[1], 10 * scale));
    setCurrent({
      tool: tool as "pencil" | "marker",
      color: ink,
      size: Math.min(64, (tool === "pencil" ? 5 : 22) * scale),
      points: [point],
    });
  }
  function move(event: PointerEvent) {
    const point = locate(event);
    if (erasing)
      setErasing(eraseAt(erasing, point[0], point[1], 10 * scale));
    if (current && current.points.length < 5000)
      setCurrent({ ...current, points: [...current.points, point] });
  }
  function end() {
    if (erasing && erasing.length !== strokes.length) onChange(erasing);
    if (current) onChange([...strokes, current]);
    setErasing(null);
    setCurrent(null);
  }

  const shown = erasing ?? strokes;
  const paths = useMemo(() => shown.map(strokePath), [shown]);
  const opacity = (stroke: Stroke) => (stroke.tool === "marker" ? 0.35 : 1);
  return (
    <svg
      ref={ref}
      aria-hidden
      viewBox={`0 0 ${PAPER_WIDTH} ${Math.max(1, size.height * scale)}`}
      preserveAspectRatio="none"
      className={clsx(
        "absolute inset-0 size-full",
        tool === "type"
          ? "pointer-events-none"
          : "cursor-crosshair touch-none",
      )}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {shown.map((stroke, index) => (
        <path
          key={index}
          d={paths[index]}
          fill={stroke.color}
          opacity={opacity(stroke)}
        />
      ))}
      {current && (
        <path
          d={strokePath(current)}
          fill={current.color}
          opacity={opacity(current)}
        />
      )}
    </svg>
  );
}
