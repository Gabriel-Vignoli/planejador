import type { Metadata } from "next";
import { CalendarPage } from "./calendar";

export const metadata: Metadata = { title: "Calendário" };

export default function Page() {
  return <CalendarPage />;
}
