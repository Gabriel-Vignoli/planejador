import type { Metadata } from "next";
import { TrainingPage } from "./training";

export const metadata: Metadata = { title: "Treino" };

export default function Page() {
  return <TrainingPage />;
}
