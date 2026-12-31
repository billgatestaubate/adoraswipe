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

const config: NextConfig = {
  poweredByHeader: false,
  // Pacote da Vercel: leva o banco de teste e deixa de fora o que só o agente usa.
  outputFileTracingIncludes: { "/**": ["./nuvem/base.db"] },
  outputFileTracingExcludes: { "/**": ["./data/**", "./public/midia/**", "./demo/**", "./node_modules/ffmpeg-static/ffmpeg*"] },
  serverExternalPackages: ["playwright-core", "ffmpeg-static"],
  turbopack: { root: import.meta.dirname },
  experimental: { optimizePackageImports: ["@phosphor-icons/react"], serverActions: { bodySizeLimit: "4mb" } },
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
    }];
  },
};
export default config;
