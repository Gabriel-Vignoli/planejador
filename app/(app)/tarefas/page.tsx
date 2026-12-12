import type { Metadata } from "next";
import { TasksPage } from "./tasks";

export const metadata: Metadata = { title: "Tarefas" };

export default function Page() {
  return <TasksPage />;
}
