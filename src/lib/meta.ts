/**
 * Cliente da API oficial da Biblioteca de Anúncios da Meta (/ads_archive).
 * Limite da própria API: fora da União Europeia ela só devolve anúncios sociais, eleitorais ou políticos.
 */
const base = () => `${process.env.META_API_URL || "https://graph.facebook.com"}/${process.env.META_VERSAO || "v25.0"}/ads_archive`;
export const metaLigada = () => !!process.env.META_TOKEN;
type Anuncio = { id: string; page_id?: string; page_name?: string; ad_creative_bodies?: string[]; ad_delivery_start_time?: string };

async function pagina(params: Record<string, string>) {
  const u = new URL(base());
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("access_token", process.env.META_TOKEN || "");
  const r = await fetch(u, { signal: AbortSignal.timeout(30000), cache: "no-store" });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`Meta ${j.error?.code ?? r.status}: ${j.error?.message ?? "erro desconhecido"}`.slice(0, 300));
  return { dados: (j.data ?? []) as Anuncio[], depois: j.paging?.next ? (j.paging?.cursors?.after as string | undefined) : undefined };
}
const paisesValidos = (p: string) => { const l = p.toUpperCase().split(/[^A-Z]+/).filter((x) => /^[A-Z]{2}$|^ALL$/.test(x)); return JSON.stringify(l.length ? l : ["ALL"]); };

/** Conta os anúncios ativos de uma página do Facebook. */
export async function contarAtivos(paginaId: string, paises: string) {
  let total = 0, depois: string | undefined;
  for (let i = 0; i < 40; i++) {
    const r = await pagina({ search_page_ids: JSON.stringify([paginaId]), ad_reached_countries: paisesValidos(paises), ad_active_status: "ACTIVE", ad_type: "ALL", fields: "id", limit: "250", ...(depois ? { after: depois } : {}) });
    total += r.dados.length;
    if (!(depois = r.depois)) break;
  }
  return total;
}
/** Busca por palavra e agrupa por anunciante, do que tem mais anúncios para o que tem menos. */
export async function buscarAnunciantes(termo: string, paises: string) {
  const mapa = new Map<string, { id: string; nome: string; ads: number; desde: string; texto: string }>();
  let depois: string | undefined;
  for (let i = 0; i < 4; i++) {
    const r = await pagina({ search_terms: termo.slice(0, 100), ad_reached_countries: paisesValidos(paises), ad_active_status: "ACTIVE", ad_type: "ALL", fields: "id,page_id,page_name,ad_creative_bodies,ad_delivery_start_time", limit: "100", ...(depois ? { after: depois } : {}) });
    for (const a of r.dados) {
      if (!a.page_id) continue;
      const m = mapa.get(a.page_id) ?? { id: a.page_id, nome: a.page_name ?? a.page_id, ads: 0, desde: "9999", texto: a.ad_creative_bodies?.[0]?.slice(0, 600) ?? "" };
      m.ads++;
      const ini = a.ad_delivery_start_time?.slice(0, 10);
      if (ini && ini < m.desde) m.desde = ini;
      mapa.set(a.page_id, m);
    }
    if (!(depois = r.depois)) break;
  }
  return [...mapa.values()].sort((a, b) => b.ads - a.ads).slice(0, 50);
}
