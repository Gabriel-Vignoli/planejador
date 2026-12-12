import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { themeScript } from "@/lib/client/theme-script";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: { default: "Planejador", template: "%s · Planejador" },
  description: "Hábitos, rotina, comida, treino e dinheiro num lugar só",
  appleWebApp: {
    capable: true,
    title: "Planejador",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9e7e3" },
    { media: "(prefers-color-scheme: dark)", color: "#141312" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={figtree.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
      </body>
    </html>
  );
}
