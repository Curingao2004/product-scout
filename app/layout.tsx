import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Navegacion from "./navegacion";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Product Scout",
  description: "Analisis de productos de dropshipping",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <div className="app">
          <Navegacion />
          <div className="app-contenido">{children}</div>
        </div>
      </body>
    </html>
  );
}
