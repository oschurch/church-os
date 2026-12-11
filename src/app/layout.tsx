import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

/*
 * Fontes livres (licença OFL) para o repositório público:
 * Montserrat no lugar da Kessel 105 e Playfair Display no lugar da Freight Display.
 * As fontes pagas da Metodista Livre NÃO podem entrar neste repositório.
 */
const textos = localFont({
  src: [
    { path: "./fonts/montserrat-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/montserrat-latin-ext-wght-normal.woff2", weight: "100 900", style: "normal" },
  ],
  variable: "--font-texto",
  display: "swap",
});

const titulos = localFont({
  src: [
    { path: "./fonts/playfair-display-latin-wght-normal.woff2", weight: "400 900", style: "normal" },
    { path: "./fonts/playfair-display-latin-wght-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-titulos",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Church OS", template: "%s · Church OS" },
  description: "Membresia e presença para igrejas pequenas e médias.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#19325C",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${textos.variable} ${titulos.variable}`}>
      <body>{children}</body>
    </html>
  );
}
