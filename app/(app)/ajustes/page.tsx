import type { Metadata } from "next";
import { SettingsPage } from "./settings";

export const metadata: Metadata = { title: "Ajustes" };

export default function Page() {
  return <SettingsPage />;
}
