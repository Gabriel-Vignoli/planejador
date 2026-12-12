import type { Metadata } from "next";
import { FoodPage } from "./food";

export const metadata: Metadata = { title: "Comida" };

export default function Page() {
  return <FoodPage />;
}
