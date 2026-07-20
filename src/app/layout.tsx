import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import "./globals.css";

// Tipografías del sistema de diseño "Noche de estadio": Archivo para display
// y números (marcadores, puntajes), Inter para texto de interfaz. next/font
// las sirve auto-alojadas, sin peticiones a Google en tiempo de ejecución.
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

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
    <html lang="es" className={`${archivo.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
