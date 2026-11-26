import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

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
    <html lang="pt-BR">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
