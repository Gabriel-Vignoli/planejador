import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export type Skill = {
  slug: string;
  title: string;
  summary: string;
  instructions: string;
};
export type Bot = {
  slug: string;
  name: string;
  title: string;
  instructions: string;
  skills: string[];
  routines: string[];
  examples: string[];
};

/** Cabeçalho simples: uma chave por linha, que pode se repetir. */
function parse(path: string) {
  const text = readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  const match = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`${path}: falta o cabeçalho`);
  const fields = match[1].split("\n").map((line) => {
    const at = line.indexOf(": ");
    if (at < 1) throw new Error(`${path}: linha inválida "${line}"`);
    return [line.slice(0, at), line.slice(at + 2).trim()] as const;
  });
  const all = (key: string) =>
    fields.filter(([name]) => name === key).map(([, value]) => value);
  const one = (key: string) => {
    const [value] = all(key);
    if (!value) throw new Error(`${path}: falta "${key}"`);
    return value;
  };
  return { all, one, body: match[2].trim() };
}

export function loadPack(root: string): { bots: Bot[]; skills: Skill[] } {
  const skills = readdirSync(join(root, "skills")).map((slug) => {
    const { one, body } = parse(join(root, "skills", slug, "SKILL.md"));
    if (one("name") !== slug)
      throw new Error(`Skill ${slug}: o nome difere da pasta`);
    return {
      slug,
      title: one("title"),
      summary: one("description"),
      instructions: body,
    };
  });
  const bots = readdirSync(join(root, "bots")).map((file) => {
    const { one, all, body } = parse(join(root, "bots", file));
    return {
      slug: file.replace(/\.md$/, ""),
      name: one("name"),
      title: one("title"),
      instructions: body,
      skills: one("skills").split(/,\s*/),
      routines: all("routine"),
      examples: all("ask"),
    };
  });
  return { bots, skills };
}
