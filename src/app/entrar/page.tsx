import { redirect } from "next/navigation"; import { acessoLivre, usuarioAtual } from "@/lib/auth"; import { todos, um } from "@/lib/db"; import { Porta, type Peca } from "@/components/Porta"; export const metadata = { title: "Entrar" };
export default async function P({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  const { volta } = await searchParams; if (await usuarioAtual()) redirect("/hoje");
  // Só a capa de cada oferta, que já é aberta a quem não entrou.
  const pecas = todos("SELECT o.slug, o.nome, o.preco, o.ads, CASE c.tipo WHEN 'imagem' THEN c.url ELSE c.capa END foto FROM vitrine o JOIN criativos c ON c.id=(SELECT min(id) FROM criativos x WHERE x.oferta_id=o.id) WHERE o.low=1 AND o.preco<>'' AND foto<>'' ORDER BY o.ads DESC LIMIT 40").map((x) => ({ ...x })) as Peca[];
  return <Porta volta={volta} livre={await acessoLivre()} pecas={pecas} total={um("SELECT count(*) n FROM vitrine")!.n} />;
}
