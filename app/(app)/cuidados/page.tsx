import type { Metadata } from "next";
import { CarePage } from "./care";

export const metadata: Metadata = { title: "Cuidados" };

export default function Page() {
  return <CarePage />;
}
