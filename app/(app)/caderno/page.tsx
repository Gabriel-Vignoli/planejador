import type { Metadata } from "next";
import { NotebookPage } from "./notebook";

export const metadata: Metadata = { title: "Caderno" };

export default function Page() {
  return <NotebookPage />;
}
