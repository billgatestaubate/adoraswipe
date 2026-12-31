import type { MetadataRoute } from "next"; import { todos } from "@/lib/db"; import { siteUrl } from "@/lib/marca";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap { const b = siteUrl(); return [...["", "/hoje", "/ofertas", "/planos", "/termos", "/privacidade"].map((p) => ({ url: b + p })), ...todos("SELECT slug, coletado FROM vitrine WHERE publica=1").map((o) => ({ url: `${b}/ofertas/${o.slug}`, lastModified: o.coletado ?? undefined }))]; }
