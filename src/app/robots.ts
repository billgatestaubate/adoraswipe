import type { MetadataRoute } from "next"; import { siteUrl } from "@/lib/marca";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/conta", "/api/", "/entrar/link", "/definir-senha"] }, sitemap: `${siteUrl()}/sitemap.xml` }; }
