import type { Metadata } from "next";
import { SessionProvider } from "@/components/session/session-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Catálogo de Productos UPC",
  description: "Gestión del catálogo de productos identificados por código UPC.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <SessionProvider>{children}</SessionProvider>
        <Toaster richColors closeButton position="top-right" />
      </body>
    </html>
  );
}
