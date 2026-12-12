import type * as schema from "@/lib/db/schema";
import type { ResourceName } from "@/lib/resources";

/** Linha como chega no navegador: sem o dono e com os instantes em texto. */
type Wire<T> = {
  [K in Exclude<keyof T, "userId">]: T[K] extends Date ? string : T[K];
};

export type Rows = {
  [K in ResourceName]: Wire<(typeof schema)[K]["$inferSelect"]>;
};
export type Draft<K extends ResourceName> = Partial<
  Omit<Rows[K], "createdAt">
>;

export type Item = Rows["items"];
export type Check = Rows["checks"];
export type Task = Rows["tasks"];
export type Workout = Rows["workouts"];
export type { ResourceName };
