import type { Metadata } from "next";
import { Figtree, Gabarito } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const gabarito = Gabarito({ subsets: ["latin"], variable: "--font-gabarito" });

export const metadata: Metadata = {
  title: "Seja Sócio Contribuinte • APAE de Cerquilho",
  description:
    "Apoie a manutenção contínua dos atendimentos da APAE de Cerquilho com uma contribuição mensal a partir de R$ 20,00.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${figtree.variable} ${gabarito.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
