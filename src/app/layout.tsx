import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/fredoka";
import "./globals.css";
import { Provedor } from "@/components/Idioma";
import { tr } from "@/lib/i18n";
import { MARCA, siteUrl } from "@/lib/marca";
import { COOKIE_COR, COOKIE_TEMA, corValida, cssTemas, temaDe, varsDaCor } from "@/lib/temas";
const escolhido = async () => { const c = await cookies(); return { tema: temaDe(c.get(COOKIE_TEMA)?.value), cor: corValida(c.get(COOKIE_COR)?.value) }; };
export async function generateViewport(): Promise<Viewport> { const { tema } = await escolhido(); return { themeColor: tema.fundo, colorScheme: tema.claro ? "light" : "dark" }; }
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await tr(); const d = t("Veja quais ofertas estão escalando no Brasil e lá fora, entenda o funil e crie a sua.", "See which offers are scaling in Brazil and abroad, understand the funnel and build your own.");
  return { metadataBase: new URL(siteUrl()), title: { default: MARCA.nome, template: `%s · ${MARCA.nome}` }, description: d, openGraph: { title: MARCA.nome, description: d, type: "website" } };
}
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { lang } = await tr(); const { tema, cor } = await escolhido();
  return <html lang={lang === "en" ? "en" : "pt-BR"} data-tema={tema.id} style={cor ? varsDaCor(cor) as React.CSSProperties : undefined}><head><style dangerouslySetInnerHTML={{ __html: cssTemas }} /></head><body><Provedor lang={lang}>{children}</Provedor></body></html>;
}
