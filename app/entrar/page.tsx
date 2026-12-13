import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:grid-rows-1">
      <div className="flex items-center gap-5 overflow-hidden bg-brand px-6 pt-[calc(env(safe-area-inset-top)+28px)] pb-7 text-on-brand md:flex-col md:items-start md:justify-between md:gap-10 md:p-12 lg:p-16">
        <Logo
          settle
          className="w-20 shrink-0 md:my-auto md:w-[min(100%,52dvh,460px)]"
        />
        <div>
          <p className="text-[34px] leading-none font-semibold tracking-[-0.035em] md:text-[56px] lg:text-[68px]">
            pedradia
          </p>
          <p className="mt-2 text-base md:mt-4 md:text-xl">
            Uma pedra por dia.
          </p>
        </div>
      </div>
      <div className="grid items-start px-6 py-10 md:place-items-center md:p-12">
        <div className="w-full max-w-sm max-md:mx-auto">
          <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.02em]">
            Entrar
          </h1>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
