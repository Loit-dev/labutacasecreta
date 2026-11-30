import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Geist, Manrope, Yellowtail } from "next/font/google";

import Analytics from "@/components/layout/Analytics";
import Footer from "@/components/layout/Footer";
import SpeedInsights from "@/components/layout/SpeedInsights";
import ReturnAfterLogin from "@/components/layout/ReturnAfterLogin";
import AchievementsProvider from "@/components/achievements/AchievementsProvider";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_URL,
} from "@/lib/site";
import { structuredDataScript } from "@/lib/structuredData";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

// Tipografía de marquesina (titulares "entrada de cine"): solo para
// titulares grandes y rótulos cortos, nunca para texto de lectura. Ver
// DECISIONS.md, "Entrada de cine: tipografía de marquesina" y
// docs/BRAND.md.
const bebasNeue = Bebas_Neue({
  variable: "--font-marquee",
  weight: "400",
  subsets: ["latin"],
});

// Script navideña, solo para la cinta de "Mi Resumen Anual" en
// temporada (WrappedRibbon.tsx) — look de tarjeta de felicitación
// navideña escrita a mano, nada que ver con la marquesina de cine de
// arriba. Yellowtail es una caligrafía de pincel con trazos gruesos y
// mucho contraste grueso/fino (a diferencia de Dancing Script, que a
// petición del usuario resultó "feísimo": demasiado fino, sin
// personalidad navideña) — solo tiene un peso ("400", el único que
// ofrece Google Fonts para esta familia).
const yellowtail = Yellowtail({
  variable: "--font-festive",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: `${SITE_NAME} · ${SITE_TAGLINE}`,
    template: `%s · ${SITE_NAME}`,
  },

  description: SITE_DESCRIPTION,

  applicationName: SITE_NAME,

  keywords: [
    "qué ver hoy",
    "recomendaciones de películas",
    "recomendaciones de series",
    "Netflix",
    "Prime Video",
    "Disney+",
    "Max",
    "Filmin",
  ],

  alternates: {
    canonical: "/",
  },

  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: SITE_NAME,
    title: `${SITE_NAME} · ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    url: "/",
  },

  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} · ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },

  robots: {
    index: true,
    follow: true,
  },

  // Verificación de propiedad del sitio en Google Search Console.
  // Dos códigos porque hay dos propiedades verificadas con cuentas
  // de Google distintas (la de siempre y labutacasecreta.media@,
  // esta última para la verificación OAuth de "página principal").
  verification: {
    google: [
      "1axYKhgmC2YcMj6PlYbyz0lTINnA_y-2s3x1AudJWL0",
      "BOp-7wc7QoHw0SMatV1LONxpmazPXtAreoA7pTu89IA",
    ],
  },

  // Icono al «Añadir a pantalla de inicio» (iPhone)
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },

  appleWebApp: {
    capable: true,
    title: "Butaca Secreta",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`
        ${geistSans.variable}
        ${manrope.variable}
        ${bebasNeue.variable}
        ${yellowtail.variable}
        h-full
        antialiased
      `}
    >
      <body className="min-h-full flex flex-col">
        {/*
          Casi cualquier página pinta pósters servidos desde
          image.tmdb.org (recomendaciones, catálogo, fichas de
          título...). Sin esto, el navegador no abre la conexión
          (DNS + TLS) hasta ver la primera <img>; con el preconnect
          ya está lista cuando llega esa petición, lo que adelanta el
          LCP en páginas donde el póster es la imagen más grande.
        */}
        <link rel="preconnect" href="https://image.tmdb.org" />
        <link rel="dns-prefetch" href="https://image.tmdb.org" />

        <script
          type="application/ld+json"
          // Datos fijos y de confianza (sin nada que venga del
          // usuario), así que no hay riesgo de inyección aquí.
          dangerouslySetInnerHTML={{
            __html: structuredDataScript,
          }}
        />

        <AchievementsProvider>{children}</AchievementsProvider>

        <Footer />

        <Analytics />

        <SpeedInsights />

        <ReturnAfterLogin />
      </body>
    </html>
  );
}