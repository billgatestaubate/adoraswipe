"use server";
import { revalidatePath } from "next/cache";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { pastaDados, roda, todos, transacao, um } from "./db";
import { usuarioAtual } from "./auth";
import { tr } from "./i18n";
import { rodarDiario, avisarAnunciante, type Resultado } from "./diario";
import { buscarAnunciantes, metaLigada } from "./meta";
import { hojeISO, recalcular, registrarColeta } from "./ofertas";
import { paraSlug } from "./semente";
import { lerCSV } from "./csv";
import type { Res } from "./acoes";

const S = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const dataOk = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && d <= hojeISO();
const falha = async (pt: string, en: string) => ({ ok: false as const, erro: (await tr()).t(pt, en) });
const admin = async () => { const u = await usuarioAtual(); return u?.papel === "admin" ? u : null; };
const negado = () => falha("Só administradores podem fazer isso.", "Only admins can do this.");
const http = (u: string) => (u === "" || /^https?:\/\//i.test(u) || /^\/api\/midia\/[\w.-]+$/.test(u) ? u : "");

function slugLivre(nome: string, id = 0) {
  const b = paraSlug(nome); let s = b;
  for (let i = 2; um("SELECT 1 x FROM ofertas WHERE slug=? AND id<>?", s, id); i++) s = `${b}-${i}`;
  return s;
}
type Campos = Record<string, string>;
function campos(d: Campos) {
  const um_de = (v: string, l: string[], p: string) => (l.includes(v) ? v : p);
  return {
    nome: S(d.nome, 140), anunciante: S(d.anunciante, 120), dominio: S(d.dominio, 160).replace(/^https?:\/\//, "").replace(/\/.*$/, ""), mercado: um_de(S(d.mercado).toUpperCase(), ["BR", "GL"], "BR"), idioma: S(d.idioma, 5).toUpperCase() || "PT",
    nicho: S(d.nicho, 60) || "Outros", classe: um_de(S(d.classe).toLowerCase(), ["white", "black"], "white"), tipo: S(d.tipo, 60) || "Infoproduto", funil: S(d.funil, 60) || "VSL", trafego: S(d.trafego, 60) || "Meta", checkout: S(d.checkout, 60), preco: S(d.preco, 40),
    tags: JSON.stringify(S(d.tags, 400).split(/[|,]/).map((x) => x.trim()).filter(Boolean).slice(0, 12)), descricao: S(d.descricao, 2000), copy: S(d.copy, 30000), publica: /^(1|sim|yes|true|on)$/i.test(S(d.publica)) ? 1 : 0,
    meta_pagina: S(d.meta_pagina, 40).replace(/\D/g, ""), meta_paises: S(d.meta_paises, 80).toUpperCase(), no_ar_desde: dataOk(S(d.no_ar_desde)) ? S(d.no_ar_desde) : hojeISO(),
  };
}
function gravar(c: ReturnType<typeof campos>, id?: number) {
  const ks = Object.keys(c) as (keyof typeof c)[]; const vs = ks.map((k) => c[k]);
  if (id) { roda(`UPDATE ofertas SET ${ks.map((k) => `${k}=?`).join(",")}, demo=0 WHERE id=?`, ...vs, id); return id; }
  return roda(`INSERT INTO ofertas(slug,${ks.join(",")}) VALUES(?,${ks.map(() => "?").join(",")})`, slugLivre(c.nome), ...vs).id;
}

export async function gravarOferta(id: number | null, d: Campos): Promise<Res<{ id: number }>> {
  if (!(await admin())) return negado();
  const c = campos(d); if (!c.nome) return falha("Dê um nome para a oferta.", "Name the offer.");
  if (id && !um("SELECT 1 x FROM ofertas WHERE id=?", id)) return falha("Oferta não encontrada.", "Offer not found.");
  const novo = gravar(c, id ?? undefined);
  if (S(d.ads) !== "" && Number(d.ads) >= 0) registrarColeta(novo, hojeISO(), Number(d.ads));
  recalcular(novo);
  if (!id) avisarAnunciante(c.anunciante, c.nome, um("SELECT slug FROM ofertas WHERE id=?", novo).slug);
  revalidatePath("/", "layout");
  return { ok: true, id: novo };
}
async function apagarMidia(sql: string, ...p: (string | number)[]) {
  for (const m of todos(sql, ...p)) { const a = /^\/api\/midia\/([\w.-]+)$/.exec(m.url)?.[1]; if (a) await unlink(path.join(pastaDados(), "uploads", path.basename(a))).catch(() => {}); }
}
export async function excluirOferta(id: number): Promise<Res> {
  if (!(await admin())) return negado();
  await apagarMidia("SELECT url FROM criativos WHERE oferta_id=?1 UNION SELECT capa FROM criativos WHERE oferta_id=?1 UNION SELECT vsl FROM ofertas WHERE id=?1", Number(id));
  roda("DELETE FROM ofertas WHERE id=?", Number(id)); revalidatePath("/", "layout"); return { ok: true };
}
export async function gravarColeta(id: number, dia: string, ads: number): Promise<Res> {
  if (!(await admin())) return negado();
  if (!dataOk(dia) || !(Number(ads) >= 0)) return falha("Informe uma data até hoje e um número de anúncios.", "Enter a date up to today and an ad count.");
  registrarColeta(Number(id), dia, Number(ads)); recalcular(Number(id)); revalidatePath("/", "layout"); return { ok: true };
}
export async function gravarCriativo(ofertaId: number, d: Campos): Promise<Res> {
  if (!(await admin())) return negado();
  const titulo = S(d.titulo, 200), url = http(S(d.url, 2000));
  if (!titulo) return falha("Dê um título ao criativo.", "Give the creative a title.");
  if (d.url && !url) return falha("O endereço precisa começar com https://", "The address must start with https://");
  roda("INSERT INTO criativos(oferta_id,tipo,titulo,url,transcricao,semente) VALUES(?,?,?,?,?,?)", Number(ofertaId), d.tipo === "video" ? "video" : "imagem", titulo, url, S(d.transcricao, 30000), Math.floor(Math.random() * 999));
  revalidatePath("/", "layout"); return { ok: true };
}
export async function excluirCriativo(id: number): Promise<Res> {
  if (!(await admin())) return negado();
  await apagarMidia("SELECT url FROM criativos WHERE id=?1 UNION SELECT capa FROM criativos WHERE id=?1", Number(id));
  roda("DELETE FROM criativos WHERE id=?", Number(id)); revalidatePath("/", "layout"); return { ok: true };
}
export async function gravarEtapas(ofertaId: number, etapas: Campos[]): Promise<Res> {
  if (!(await admin())) return negado();
  transacao(() => {
    roda("DELETE FROM etapas WHERE oferta_id=?", Number(ofertaId));
    etapas.slice(0, 30).forEach((e, i) => { if (S(e.tipo)) roda("INSERT INTO etapas(oferta_id,tipo,titulo,url,preco,resumo,ordem) VALUES(?,?,?,?,?,?,?)", Number(ofertaId), S(e.tipo, 60), S(e.titulo, 200) || S(e.tipo, 60), http(S(e.url, 2000)), S(e.preco, 60), S(e.resumo, 600), i); });
  });
  revalidatePath("/", "layout"); return { ok: true };
}

/** CSV: uma linha por oferta. Se o nome + anunciante já existem, atualiza; senão, cria. */
export async function importarCSV(texto: string): Promise<Res<{ criadas: number; atualizadas: number; erros: string[] }>> {
  if (!(await admin())) return negado();
  const { t } = await tr();
  const linhas = lerCSV(String(texto)).slice(0, 5000);
  if (!linhas.length || !("nome" in linhas[0])) return falha("O arquivo precisa ter uma linha de cabeçalho com a coluna \"nome\".", "The file needs a header row with a \"nome\" column.");
  let criadas = 0, atualizadas = 0; const erros: string[] = []; const novas: [string, string, number][] = [];
  transacao(() => linhas.forEach((l, i) => {
    if (!l.nome) { erros.push(t(`Linha ${i + 2}: sem nome, ignorada.`, `Row ${i + 2}: no name, skipped.`)); return; }
    const ads = l.anuncios ?? l.ads ?? "";
    // "1.234" e "1,234" são mil duzentos e trinta e quatro
    const n = /^\d{1,3}([.,]\d{3})+$/.test(ads) ? Number(ads.replace(/[.,]/g, "")) : Number(ads || NaN);
    if (ads && !(n >= 0)) { erros.push(t(`Linha ${i + 2}: "${ads}" não é um número de anúncios.`, `Row ${i + 2}: "${ads}" is not an ad count.`)); return; }
    const dia = l.dia || hojeISO();
    if (!dataOk(dia)) { erros.push(t(`Linha ${i + 2}: use a data como AAAA-MM-DD.`, `Row ${i + 2}: use dates as YYYY-MM-DD.`)); return; }
    const ex = um("SELECT * FROM ofertas WHERE nome=? AND anunciante=?", S(l.nome, 140), S(l.anunciante, 120));
    let id: number;
    if (ex) {
      // Só mexe nas colunas que vieram preenchidas.
      const base = { ...ex, tags: JSON.parse(ex.tags).join("|"), publica: String(ex.publica), meta_pagina: ex.meta_pagina ?? "", meta_paises: ex.meta_paises ?? "" };
      id = gravar(campos({ ...base, ...Object.fromEntries(Object.entries(l).filter(([, v]) => v !== "")) }), ex.id); atualizadas++;
    } else { id = gravar(campos({ ...l, no_ar_desde: l.no_ar_desde || dia })); criadas++; novas.push([S(l.anunciante, 120), S(l.nome, 140), id]); }
    if (ads) registrarColeta(id, dia, n);
    recalcular(id);
  }));
  for (const [a, n, id] of novas) avisarAnunciante(a, n, um("SELECT slug FROM ofertas WHERE id=?", id).slug);
  revalidatePath("/", "layout");
  return { ok: true, criadas, atualizadas, erros: erros.slice(0, 20) };
}

export async function rodarColeta(): Promise<Res<{ resultado: Resultado }>> {
  if (!(await admin())) return negado();
  try { const resultado = await rodarDiario(); revalidatePath("/", "layout"); return { ok: true, resultado }; } catch (e) { console.error(e); return falha("A coleta parou com erro. Veja o registro do servidor.", "The run stopped with an error. Check the server log."); }
}
export async function buscarNaMeta(termo: string, paises: string): Promise<Res<{ itens: Awaited<ReturnType<typeof buscarAnunciantes>> }>> {
  if (!(await admin())) return negado();
  if (!metaLigada()) return falha("Defina META_TOKEN no arquivo .env.local e reinicie.", "Set META_TOKEN in .env.local and restart.");
  if (!S(termo)) return falha("Digite uma palavra para buscar.", "Type a search term.");
  try { return { ok: true, itens: await buscarAnunciantes(S(termo), S(paises) || "ALL") }; } catch (e) { return { ok: false, erro: (e as Error).message }; }
}
export async function apagarDemo(): Promise<Res> {
  if (!(await admin())) return negado();
  roda("DELETE FROM ofertas WHERE demo=1"); roda("DELETE FROM produtos WHERE demo=1"); revalidatePath("/", "layout"); return { ok: true };
}

export async function resolverRelato(id: number, resolvido: boolean): Promise<Res> { if (!(await admin())) return negado(); roda("UPDATE relatos SET resolvido=? WHERE id=?", resolvido ? 1 : 0, Number(id)); revalidatePath("/admin/relatos"); return { ok: true }; }
export async function mudarMembro(id: number, d: { plano?: string; papel?: string }): Promise<Res> {
  const eu = await admin(); if (!eu) return negado();
  if (d.plano && ["gratis", "essencial", "pro"].includes(d.plano)) {
    // Plano dado pelo admin: não vence sozinho.
    roda("UPDATE usuarios SET plano=?, ciclo=NULL, plano_ate=NULL WHERE id=?", d.plano, Number(id));
  }
  if (d.papel && ["membro", "admin"].includes(d.papel)) {
    if (Number(id) === eu.id) return falha("Você não pode mudar o próprio papel.", "You can't change your own role.");
    roda("UPDATE usuarios SET papel=? WHERE id=?", d.papel, Number(id));
  }
  revalidatePath("/admin/membros"); return { ok: true };
}
export async function gravarProduto(id: number | null, d: Campos): Promise<Res> {
  if (!(await admin())) return negado();
  const linha = d.linha === "saas" ? "saas" : "app"; const n = (k: string) => Number(String(d[k] ?? "").replace(",", ".")) || 0;
  if (!S(d.nome)) return falha("Dê um nome ao produto.", "Name the product.");
  const dados = linha === "app" ? { posicao: n("posicao"), anterior: n("anterior") || n("posicao"), nota: n("nota"), avaliacoes: n("avaliacoes"), ganho7: n("ganho7"), preco: S(d.preco, 30) || "Grátis" }
    : { receita30: n("receita30"), mrr: n("mrr"), crescimento: n("crescimento") / 100, via: S(d.via, 40), micro: d.micro === "1", verificada: d.verificada === "1", moeda: d.moeda === "R$" ? "R$" : "US$" };
  const v = [linha, S(d.nome, 120), S(d.autor, 120), S(d.site, 200), S(d.categoria, 60), d.pais === "GL" ? "GL" : "BR", JSON.stringify(dados), linha === "app" ? n("avaliacoes") : n("receita30"), d.anuncia === "1" ? 1 : 0] as const;
  if (id) roda("UPDATE produtos SET linha=?,nome=?,autor=?,site=?,categoria=?,pais=?,dados=?,ordem=?,anuncia=?,demo=0 WHERE id=?", ...v, id); else roda("INSERT INTO produtos(linha,nome,autor,site,categoria,pais,dados,ordem,anuncia) VALUES(?,?,?,?,?,?,?,?,?)", ...v);
  revalidatePath("/", "layout"); return { ok: true };
}
export async function excluirProduto(id: number): Promise<Res> { if (!(await admin())) return negado(); roda("DELETE FROM produtos WHERE id=?", Number(id)); revalidatePath("/", "layout"); return { ok: true }; }
