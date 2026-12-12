import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm rounded-[28px] bg-sheet p-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={72} height={72} className="-ml-3" />
        <h1 className="mt-3 text-[28px] leading-tight font-semibold tracking-[-0.01em]">
          Entrar no planejador
        </h1>
        <LoginForm />
      </div>
    </main>
  );
}
