import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Polla FPC — Liga BetPlay Dimayor II 2026",
  description:
    "Plataforma de predicciones deportivas de la Liga BetPlay Dimayor II 2026, para máximo 50 participantes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
