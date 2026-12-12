import { Suspense } from "react";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/shell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Providers>
      <Shell>
        {/* O dia aberto vem do endereço, que só existe no navegador. */}
        <Suspense>{children}</Suspense>
      </Shell>
    </Providers>
  );
}
