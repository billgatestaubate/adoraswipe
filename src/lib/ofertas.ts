import type { SQLInputValue } from "node:sqlite";
import { normal, roda, todos, transacao, um } from "./db";
import { lowTicket, valorDe } from "./garimpo";
import { calcular, type Partes, type Status } from "./metricas";
import { pago, type Usuario } from "./auth";

export type Oferta = {
  id: number; slug: string; nome: string; anunciante: string; dominio: string; mercado: "BR" | "GL"; idioma: string; nicho: string; classe: "white" | "black";
  tipo: string; funil: string; trafego: string; checkout: string; preco: string; tags: string[]; descricao: string; copy: string; publica: number; demo: number;
  meta_pagina: string | null; meta_paises: string | null; no_ar_desde: string; criado: string; ads: number; var7: number | null; tracao: number; dias: number; pico: number;
  teor: number; partes: Partes; status: Status; spark: number[]; coletado: string | null; vsl: string; vsl_seg: number; low: number; valor: number;
};
/** Versão que vai para o navegador. `aberta` diz se a pessoa pode ver o conteúdo; quando não pode, ele nem sai do servidor. */
export type Resumo = Omit<Oferta, "copy" | "vsl" | "meta_pagina" | "meta_paises"> & { aberta: boolean; salva: boolean; capa: number | null };
export type Filtros = Partial<Record<"q" | "classe" | "mercado" | "idioma" | "nicho" | "tipo" | "funil" | "trafego" | "checkout" | "status" | "dias" | "tag" | "ticket" | "faixa" | "ordem" | "pagina" | "por" | "vista" | "guardadas", string>>;
export const CHAVES = ["q", "classe", "mercado", "idioma", "nicho", "tipo", "funil", "trafego", "checkout", "status", "dias", "tag", "ticket", "faixa", "ordem"] as const;

/** Faixas de preço em reais: [chave, de, até]. */
export const FAIXAS: [string, number, number][] = [["10", 0, 10.99], ["27", 11, 27.99], ["47", 28, 47.99], ["97", 48, 97.99], ["98", 98, 1e9]];
export const abrir = (r: any): Oferta => ({ ...r, tags: JSON.parse(r.tags), partes: JSON.parse(r.partes), spark: JSON.parse(r.spark) });
export const podeAbrir = (o: { publica: number }, u: Usuario | null) => !!o.publica || pago(u);

export function limparFiltros(sp: Record<string, string | string[] | undefined>): Filtros {
  const f: Filtros = {};
  for (const k of [...CHAVES, "pagina", "por", "vista", "guardadas"] as const) { const v = sp[k]; if (typeof v === "string" && v) f[k] = v.slice(0, 120); }
  return f;
}
const ORDENS: Record<string, string> = {
  teor: "teor DESC, ads DESC", ads: "ads DESC", tracao: "tracao DESC", queda: "tracao ASC", novas: "criado DESC, id DESC", dias: "dias DESC", nome: "nome COLLATE NOCASE ASC",
};
function onde(f: Filtros, u: Usuario | null) {
  const c: string[] = ["1=1"]; const p: SQLInputValue[] = [];
  for (const k of ["classe", "mercado", "idioma", "nicho", "tipo", "funil", "trafego", "checkout", "status"] as const) if (f[k]) { c.push(`${k}=?`); p.push(f[k]!); }
  if (f.ticket === "low") c.push("low=1");
  const fx = FAIXAS.find(([k]) => k === f.faixa); if (fx) { c.push("preco LIKE 'R$%' AND valor>0 AND valor BETWEEN ? AND ?"); p.push(fx[1], fx[2]); }
  if (f.guardadas) { c.push("id IN (SELECT oferta_id FROM quadro WHERE usuario_id=?)"); p.push(u?.id ?? 0); }
  if (f.tag) { c.push("EXISTS(SELECT 1 FROM json_each(tags) WHERE value=?)"); p.push(f.tag); }
  if (f.dias === "14") c.push("dias<=14"); else if (f.dias === "60") c.push("dias BETWEEN 15 AND 60"); else if (f.dias === "61") c.push("dias>60");
  if (f.q) {
    // Quem não assina só pesquisa no que consegue ver, para a busca não vazar domínio e copy.
    const campos = pago(u) ? "nome||' '||anunciante||' '||nicho||' '||dominio||' '||descricao||' '||copy" : "nome||' '||anunciante||' '||nicho";
    for (const termo of normal(f.q).split(/\s+/).filter(Boolean).slice(0, 6)) { c.push(`instr(limpa(${campos}), ?)>0`); p.push(termo); }
  }
  return { sql: c.join(" AND "), p };
}
export function resumir(rows: any[], u: Usuario | null): Resumo[] {
  if (!rows.length) return [];
  const ids = JSON.stringify(rows.map((r) => r.id));
  const salvas = new Set(u ? todos("SELECT oferta_id FROM quadro WHERE usuario_id=? AND oferta_id IN (SELECT value FROM json_each(?))", u.id, ids).map((r) => r.oferta_id) : []);
  const capas = new Map(todos("SELECT oferta_id, min(id) id FROM criativos WHERE oferta_id IN (SELECT value FROM json_each(?)) GROUP BY oferta_id", ids).map((r) => [r.oferta_id, r.id]));
  return rows.map((r) => {
    const { copy, vsl, meta_pagina, meta_paises, ...o } = abrir(r);
    const aberta = podeAbrir(o, u);
    return { ...o, dominio: aberta ? o.dominio : "", descricao: aberta ? o.descricao : "", aberta, salva: salvas.has(o.id), capa: capas.get(o.id) ?? null };
  });
}
export function listar(f: Filtros, u: Usuario | null) {
  const w = onde(f, u);
  const total = um("SELECT count(*) n FROM vitrine WHERE " + w.sql, ...w.p).n as number;
  const por = [12, 24, 48].includes(Number(f.por)) ? Number(f.por) : 24;
  const paginas = Math.max(1, Math.ceil(total / por));
  const pagina = Math.min(paginas, Math.max(1, Math.floor(Number(f.pagina)) || 1));
  const itens = resumir(todos(`SELECT * FROM vitrine WHERE ${w.sql} ORDER BY ${ORDENS[f.ordem ?? ""] ?? ORDENS.teor}, id LIMIT ? OFFSET ?`, ...w.p, por, (pagina - 1) * por), u);
  const semClasse = onde({ ...f, classe: undefined }, u);
  const conta = { white: 0, black: 0 } as Record<string, number>;
  for (const r of todos("SELECT classe, count(*) n FROM vitrine WHERE " + semClasse.sql + " GROUP BY classe", ...semClasse.p)) conta[r.classe] = r.n;
  return { itens, total, pagina, paginas, por, conta };
}
export const novasDaBusca = (f: Filtros, u: Usuario, desde: number) => { const w = onde(f, u); return um(`SELECT count(*) n FROM vitrine WHERE ${w.sql} AND id>?`, ...w.p, desde).n as number; };
export const paraExportar = (f: Filtros, u: Usuario) => { const w = onde(f, u); return todos(`SELECT * FROM vitrine WHERE ${w.sql} ORDER BY ${ORDENS[f.ordem ?? ""] ?? ORDENS.teor} LIMIT 5000`, ...w.p).map(abrir); };
export const escolher = (sql: string, u: Usuario | null, ...p: SQLInputValue[]) => resumir(todos(`SELECT * FROM vitrine ofertas ${sql}`, ...p), u);
export function opcoes() {
  const lista = (c: string) => todos(`SELECT DISTINCT ${c} v FROM vitrine WHERE ${c}<>'' ORDER BY 1`).map((r) => r.v as string);
  return { nicho: lista("nicho"), tipo: lista("tipo"), funil: lista("funil"), trafego: lista("trafego"), checkout: lista("checkout"), idioma: lista("idioma"), tag: todos("SELECT DISTINCT value v FROM vitrine, json_each(tags) ORDER BY 1").map((r) => r.v as string) };
}
export type Opcoes = ReturnType<typeof opcoes>;
export const porSlug = (slug: string) => { const r = um("SELECT * FROM ofertas WHERE slug=?", slug); return r ? abrir(r) : null; };
export const ultimaColeta = () => um("SELECT max(dia) d FROM coletas").d as string | null;
export const hojeISO = () => new Date().toISOString().slice(0, 10);

export function recalcular(id: number) {
  const o = um("SELECT no_ar_desde,preco,tipo,checkout,nome,descricao,copy FROM ofertas WHERE id=?", id);
  if (!o) return;
  const cs = todos("SELECT dia, ads FROM coletas WHERE oferta_id=? ORDER BY dia", id);
  const m = calcular(cs, o.no_ar_desde, hojeISO());
  roda("UPDATE ofertas SET ads=?,var7=?,tracao=?,dias=?,pico=?,teor=?,partes=?,status=?,spark=?,coletado=?,valor=?,low=? WHERE id=?", m.ads, m.var7, m.tracao, m.dias, m.pico, m.teor, JSON.stringify(m.partes), m.status, JSON.stringify(m.spark), m.coletado, valorDe(o.preco), lowTicket({ ...o, texto: `${o.nome}\n${o.descricao}\n${o.copy}` } as any) ? 1 : 0, id);
}
export function registrarColeta(id: number, dia: string, ads: number) {
  roda("INSERT INTO coletas VALUES(?,?,?) ON CONFLICT DO UPDATE SET ads=excluded.ads", id, dia, Math.max(0, Math.round(ads)));
}
export const recalcularTudo = () => transacao(() => { for (const r of todos("SELECT id FROM ofertas")) recalcular(r.id); });
