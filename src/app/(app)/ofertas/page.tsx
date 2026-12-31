import { pago, usuarioAtual } from "@/lib/auth"; import { tr } from "@/lib/i18n"; import { limparFiltros, listar, opcoes, ultimaColeta } from "@/lib/ofertas"; import { ha } from "@/lib/rotulos"; import { Biblioteca } from "@/components/Biblioteca";
export const metadata = { title: "Ofertas" };
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await usuarioAtual(); const { lang } = await tr(); const x = listar(limparFiltros(await searchParams), u); const d = ultimaColeta();
  return <Biblioteca {...x} op={opcoes()} pago={pago(u)} coleta={ha(d, lang)} />;
}
