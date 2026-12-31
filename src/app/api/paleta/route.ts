import { usuarioAtual } from "@/lib/auth";
import { listar } from "@/lib/ofertas";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 80) ?? "";
  const { itens } = listar({ q, por: "12", ordem: "teor" }, await usuarioAtual());
  return Response.json(itens.slice(0, 8).map((o) => ({ slug: o.slug, nome: o.nome, anunciante: o.anunciante, nicho: o.nicho, ads: o.ads, aberta: o.aberta, capa: o.capa })));
}
