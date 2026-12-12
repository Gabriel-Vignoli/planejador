import type { Metadata } from "next";
import { MoneyPage } from "./money";

export const metadata: Metadata = { title: "Dinheiro" };

export default function Page() {
  return <MoneyPage />;
}
