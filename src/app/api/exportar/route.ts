import { pago, usuarioAtual } from "@/lib/auth";
import { escreverCSV } from "@/lib/csv";
import { limparFiltros, paraExportar } from "@/lib/ofertas";
export async function GET(req: Request) {
  const u = await usuarioAtual();
  if (!pago(u)) return new Response("Faz parte dos planos pagos.", { status: 403 });
  const f = limparFiltros(Object.fromEntries(new URL(req.url).searchParams));
  const cab = ["nome", "anunciante", "dominio", "mercado", "idioma", "nicho", "classe", "tipo", "funil", "trafego", "checkout", "preco", "anuncios", "variacao_7d_pct", "teor", "status", "dias_no_ar", "pico", "no_ar_desde", "coletado"];
  const linhas = paraExportar(f, u!).map((o) => [o.nome, o.anunciante, o.dominio, o.mercado, o.idioma, o.nicho, o.classe, o.tipo, o.funil, o.trafego, o.checkout, o.preco, o.ads, o.var7 === null ? null : Math.round(o.var7 * 1000) / 10, o.teor, o.status, o.dias, o.pico, o.no_ar_desde, o.coletado]);
  return new Response(escreverCSV(cab, linhas), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="ofertas-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
