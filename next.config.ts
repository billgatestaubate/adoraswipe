import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  "frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://fast.wistia.net https://*.tv.pandavideo.com.br",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// adoraswipe.com e www abrem a landing (public/lp). O app fica em app.adoraswipe.com.
const naLanding = [{ type: "host" as const, value: "(?:www\\.)?adoraswipe\\.com" }];
const cspLanding = csp.replace("script-src 'self'", "script-src 'self' https://cdn.jsdelivr.net/npm/lenis@1.1.20/").replace("style-src 'self'", "style-src 'self' https://fonts.googleapis.com").replace("font-src 'self'", "font-src 'self' https://fonts.gstatic.com");

const config: NextConfig = {
  poweredByHeader: false,
  // Pacote da Vercel: leva o banco de teste e deixa de fora o que só o agente usa.
  outputFileTracingIncludes: { "/**": ["./nuvem/base.db"] },
  outputFileTracingExcludes: { "/**": ["./data/**", "./public/midia/**", "./demo/**", "./node_modules/ffmpeg-static/ffmpeg*"] },
  serverExternalPackages: ["playwright-core", "ffmpeg-static"],
  turbopack: { root: import.meta.dirname },
  experimental: { optimizePackageImports: ["@phosphor-icons/react"], serverActions: { bodySizeLimit: "4mb" } },
  async rewrites() {
    return { beforeFiles: [
      { source: "/", has: naLanding, destination: "/lp/index.html" },
      { source: "/favicon.ico", has: naLanding, destination: "/marca/a.webp" },
      { source: "/img/:path*", has: naLanding, destination: "/lp/img/:path*" },
    ], afterFiles: [], fallback: [] };
  },
  async redirects() {
    return [{ source: "/:tela(hoje|tendencias|feed|ofertas|criativos|peneira|quadro|buscas|capturas|alertas|planos|conta|entrar|criar-conta|esqueci-senha|definir-senha|termos|privacidade)/:resto*", has: naLanding, destination: "https://app.adoraswipe.com/:tela/:resto*", permanent: false }];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
      ],
    }, { source: "/", has: naLanding, headers: [{ key: "Content-Security-Policy", value: cspLanding }] }];
  },
};
export default config;
