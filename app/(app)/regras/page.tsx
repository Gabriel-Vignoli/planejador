import type { Metadata } from "next";
import { RulesPage } from "./rules";

export const metadata: Metadata = { title: "Regras" };

export default function Page() {
  return <RulesPage />;
}
