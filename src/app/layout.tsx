import type { Metadata } from "next";
import { RulesGate } from "@/components/RulesGate";
import "./globals.css";

export const metadata: Metadata = {
  title: "DAV List — Geometry Dash Rankings",
  description: "Independent Geometry Dash player and demon rankings."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>
        {children}
        <RulesGate />
      </body>
    </html>
  );
}
