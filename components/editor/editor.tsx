"use client";

import { Plus, Trash2 } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useId,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import {
  Chips,
  ColorPicker,
  Field,
  Input,
  Switch,
  Textarea,
  WeekdayPicker,
} from "@/components/ui/field";
import { BLANK, useActions, useRows } from "@/lib/client/data";
import { colorVar, nextColor } from "@/lib/colors";
import type { Draft, ResourceName, Rows } from "@/lib/types";
import {
  editorConfig,
  type EditorTarget,
  type FieldConfig,
  type RefResource,
} from "./config";
import { fromInput, isNumeric, problemWith, toInput } from "./values";

type Open = <K extends ResourceName>(target: EditorTarget<K>) => void;
const EditorContext = createContext<Open>(() => {});

/** Abre o formulário de qualquer registro, de qualquer tela. */
export const useEditor = () => useContext(EditorContext);

export function EditorProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<EditorTarget | null>(null);
  const open = useCallback<Open>(
    (next) => setTarget(next as unknown as EditorTarget),
    [],
  );
  return (
    <EditorContext value={open}>
      {children}
      {target && (
        <RecordDialog target={target} onClose={() => setTarget(null)} />
      )}
    </EditorContext>
  );
}

type Values = Record<string, unknown>;

function RecordDialog({
  target,
  onClose,
}: {
  target: EditorTarget;
  onClose: () => void;
}) {
  const { resource, row, initial } = target;
  const config = editorConfig(target);
  const [values, setValues] = useState<Values>(() => {
    const source = (row ?? { ...BLANK[resource], ...initial }) as Values;
    return Object.fromEntries(
      config.fields.map((field) => [
        field.name,
        toInput(field, source[field.name]),
      ]),
    );
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const { add, edit, remove, removeWithUndo } = useActions(resource);
  const id = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed: Values = {};
    const problems: Record<string, string> = {};
    for (const field of config.fields) {
      const value = fromInput(field, values[field.name]);
      const problem = problemWith(field, value);
      if (problem) problems[field.name] = problem;
      // "Já guardado" vazio é zero: a coluna não aceita vazio.
      parsed[field.name] = field.name === "savedCents" ? (value ?? 0) : value;
    }
    const { startsOn, endsOn } = parsed as {
      startsOn?: string;
      endsOn?: string;
    };
    if (startsOn && endsOn && endsOn < startsOn)
      problems.endsOn = "O fim precisa ser depois do começo";
    setErrors(problems);
    const [first] = Object.keys(problems);
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }
    if (row) void edit(row.id, parsed as Draft<ResourceName>);
    else void add({ ...initial, ...parsed } as Draft<ResourceName>);
    onClose();
  }

  if (confirming && row)
    return (
      <ConfirmDialog
        open
        onClose={() => setConfirming(false)}
        title="Apagar de vez?"
        description={config.deleteWarning!}
        confirmLabel="Apagar"
        onConfirm={() => {
          void remove(row.id, config.sync);
          onClose();
        }}
      />
    );

  return (
    <Dialog open onClose={onClose} title={row ? config.edit : config.create}>
      <form onSubmit={submit} noValidate>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          {config.fields.map((field) => (
            <div
              key={field.name}
              className={field.half ? "col-span-1" : "col-span-2"}
            >
              <FieldInput
                field={field}
                id={`${id}-${field.name}`}
                value={values[field.name]}
                error={errors[field.name]}
                onChange={(value) =>
                  setValues((current) => ({ ...current, [field.name]: value }))
                }
              />
            </div>
          ))}
        </div>
        <footer className="mt-6 flex items-center gap-2">
          {row && (
            <Button
              variant="danger"
              icon={Trash2}
              onClick={() => {
                if (config.deleteWarning) return setConfirming(true);
                removeWithUndo(row as Rows[ResourceName]);
                onClose();
              }}
            >
              Apagar
            </Button>
          )}
          <Button type="submit" variant="primary" className="ml-auto px-6">
            {row ? "Salvar" : "Adicionar"}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}

function FieldInput({
  field,
  id,
  value,
  error,
  onChange,
}: {
  field: FieldConfig;
  id: string;
  value: unknown;
  error?: string;
  onChange: (value: unknown) => void;
}) {
  const shell = { label: field.label, htmlFor: id, hint: field.hint, error };
  const text = {
    id,
    value: String(value ?? ""),
    placeholder: field.type === "money" ? "R$ 0,00" : field.placeholder,
    "aria-invalid": !!error,
    "aria-describedby": error ? `${id}-error` : undefined,
    onChange: (event: { target: { value: string } }) =>
      onChange(event.target.value),
  };
  switch (field.type) {
    case "toggle":
      return (
        <Switch label={field.label} checked={!!value} onChange={onChange} />
      );
    case "textarea":
      return (
        <Field {...shell}>
          <Textarea {...text} maxLength={2000} />
        </Field>
      );
    case "weekdays":
      return (
        <Field {...shell} group>
          <WeekdayPicker value={value as number[]} onChange={onChange} />
        </Field>
      );
    case "color":
      return (
        <Field {...shell} group>
          <ColorPicker value={String(value)} onChange={onChange} />
        </Field>
      );
    case "chips":
      return (
        <Field {...shell} group>
          <Chips
            options={field.options!}
            value={value as string | number}
            onChange={onChange}
          />
        </Field>
      );
    case "ref":
      return (
        <Field {...shell} group>
          <RefChips
            resource={field.resource!}
            optional={!field.required}
            value={(value as string) || null}
            onChange={onChange}
          />
        </Field>
      );
    default:
      return (
        <Field {...shell}>
          <Input
            {...text}
            type={
              field.type === "date" || field.type === "time"
                ? field.type
                : "text"
            }
            inputMode={
              field.type === "int"
                ? "numeric"
                : isNumeric(field)
                  ? "decimal"
                  : undefined
            }
            maxLength={200}
            autoComplete="off"
          />
        </Field>
      );
  }
}

/** Escolhe um registro ligado a este e cria outro ali mesmo, se faltar. */
export function RefChips({
  resource,
  value,
  onChange,
  optional,
}: {
  resource: RefResource;
  value: string | null;
  onChange: (value: string | null) => void;
  optional?: boolean;
}) {
  const { data = [] } = useRows(resource);
  const { add } = useActions(resource);
  const [name, setName] = useState<string | null>(null);

  function create() {
    if (name?.trim()) {
      const color =
        resource === "products"
          ? {}
          : { color: nextColor(data as { color: string }[]) };
      const { ids } = add({
        name: name.trim(),
        ...color,
      } as Draft<RefResource>);
      onChange(ids[0]);
    }
    setName(null);
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Chips
        inline
        options={data.map((row) => ({
          value: row.id,
          label: row.name,
          color: "color" in row ? colorVar(row.color) : undefined,
        }))}
        value={value}
        onChange={(next) => onChange(optional && next === value ? null : next)}
      />
      {name === null ? (
        <Button
          size="sm"
          variant="quiet"
          icon={Plus}
          onClick={() => setName("")}
        >
          {data.length ? "Outro" : "Criar"}
        </Button>
      ) : (
        <Input
          autoFocus
          data-escape="own"
          aria-label="Nome do novo"
          placeholder="Nome e Enter"
          value={name}
          className="h-9! w-40!"
          maxLength={200}
          onChange={(event) => setName(event.target.value)}
          onBlur={create}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              create();
            }
            if (event.key === "Escape") setName(null);
          }}
        />
      )}
    </div>
  );
}
