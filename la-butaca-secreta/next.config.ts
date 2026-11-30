import type { NextConfig } from "next";

/**
 * Cabeceras de seguridad (Lighthouse → Best Practices → Trust and
 * Safety).
 *
 * La CSP se queda deliberadamente permisiva en `script-src`
 * ('unsafe-inline'), no restrictiva por nonce/hash: el App Router de
 * Next.js inyecta datos de cada página como <script> inline para la
 * hidratación (RSC streaming) con contenido distinto en cada petición,
 * así que una CSP estricta sin nonce los bloquearía y rompería la
 * interactividad del sitio entero; y un nonce por petición obligaría a
 * renderizar cada página de forma dinámica, perdiendo el HTML estático
 * servido desde CDN que hoy nos da el rendimiento.
 *
 * Con esto no se cierra del todo el aviso "Ensure CSP is effective
 * against XSS" de Lighthouse (pide no usar 'unsafe-inline'), pero sí
 * se gana lo demás sin ningún riesgo: aislamiento de origen (COOP),
 * protección contra clickjacking (frame-ancestors + X-Frame-Options),
 * y bloqueo de vectores como <base> o formularios hacia otro origen.
 */
const csp = [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/client`,
  `style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style`,
  `img-src 'self' blob: data:`,
  `font-src 'self'`,
  // El login (Supabase) llama a su API por fetch desde el navegador
  // (enlace mágico, sesión, etc.); sin esto, connect-src 'self' lo
  // bloquearía con "Failed to fetch".
  `connect-src 'self' https://*.supabase.co https://accounts.google.com/gsi/`,
  // El botón "Ver tráiler" embebe un <iframe> de YouTube
  // (DetailsModal.tsx); sin esto, default-src 'self' lo bloquearía.
  // "Continuar con Google" (Google Identity Services, GoogleButton.tsx)
  // pinta su botón en un <iframe> de accounts.google.com.
  `frame-src https://www.youtube-nocookie.com https://accounts.google.com/gsi/`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `frame-ancestors 'none'`,
  `upgrade-insecure-requests`,
].join("; ");

const nextConfig: NextConfig = {
  images: {
    // Los pósters de fondo de PosterWall (móvil) se muestran a 280px de
    // ancho, pero el valor por defecto salta de 256 a 384: sin un
    // tamaño intermedio, Next.js sirve de más (~22 KiB de margen,
    // visto en Lighthouse). Con 288 ya hay un tamaño ajustado a eso.
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 288, 384],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
      },
    ],
  },

  async headers() {
    // Los archivos de /public se sirven sin ningún Cache-Control propio
    // (Next.js los deja en "public, max-age=0, must-revalidate" por
    // defecto), así que el navegador revalida con el servidor en cada
    // carga aunque el archivo no haya cambiado nunca: una ida y vuelta
    // (304) que no hace falta. Son todos binarios estáticos de verdad
    // (pósters de fondo, logo, iconos de instalación) que no se
    // actualizan in-place con el mismo nombre, así que cachearlos un año
    // como inmutables es seguro; si algún día se reemplaza uno, basta
    // con cambiarle el nombre de archivo (igual que un asset con hash).
    const immutableAsset = {
      key: "Cache-Control",
      value: "public, max-age=31536000, immutable",
    };

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Cross-Origin-Opener-Policy",
            // "allow-popups": la ventana de "Continuar con Google" se
            // comunica con la página que la abre (lo pide Google).
            value: "same-origin-allow-popups",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      { source: "/posters/:path*", headers: [immutableAsset] },
      { source: "/share/:path*", headers: [immutableAsset] },
      { source: "/icons/:path*", headers: [immutableAsset] },
      { source: "/Logo.png", headers: [immutableAsset] },
      { source: "/butaca-icon.png", headers: [immutableAsset] },
      { source: "/logito.png", headers: [immutableAsset] },
      { source: "/minilogo2.png", headers: [immutableAsset] },
      { source: "/tmdb-logo.svg", headers: [immutableAsset] },
      { source: "/placeholder-poster.svg", headers: [immutableAsset] },
    ];
  },
};

export default nextConfig;
