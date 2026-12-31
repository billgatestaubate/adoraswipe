import type { Browser, BrowserContext, Page } from "playwright-core";
import { createHash, randomBytes } from "node:crypto";
import { readFile, statfs, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { pastaDados, roda, todos, transacao, um } from "./db";
import { avisarAnunciante } from "./diario";
import * as G from "./garimpo";
import { metaLigada } from "./meta";
import { hojeISO, recalcular, recalcularTudo, registrarColeta } from "./ofertas";
import { triagem } from "./risco";
import { paraSlug } from "./semente";
import { TERMOS, TERMOS_LOW } from "./termos";
import { abrirPagina, acharVsl, enderecoPublico } from "./vsl";

/**
 * Agente que procura ofertas na página pública da Biblioteca de Anúncios da Meta.
 * Usa um Chrome comum, sem login e devagar. Se a Meta pedir captcha ou login, ele para e espera: não tenta contornar.
 */
export type Config = { ligado: boolean; minAds: number; intervalo: number; videos: boolean; soLow: boolean };
export type Estado = { inicio?: string; fim?: string; fase?: string; termos?: number; novas?: number; atualizadas?: number; descartadas?: number; vsls?: number; criativos?: number; erro?: string; pausaAte?: string };
const PADRAO: Config = { ligado: true, minAds: 5, intervalo: 15, videos: true, soLow: true };
const POR_RODADA = { termos: 6, paginas: 24, atualizar: 15, criativos: 25, vsl: 45, precos: 120 };
const REVER_DESCARTE_DIAS = 7;

const ler = <T,>(k: string, p: T): T => { const c = um("SELECT valor FROM config WHERE chave=?", k); return c ? { ...p, ...JSON.parse(c.valor) } : p; };
const guardar = (k: string, v: unknown) => roda("INSERT INTO config VALUES(?,?) ON CONFLICT DO UPDATE SET valor=excluded.valor", k, JSON.stringify(v));
export const configAgente = () => ler<Config>("agente", PADRAO);
export const estadoAgente = () => ler<Estado>("agente_estado", {});
export const salvarConfig = (c: Config) => guardar("agente", c);
const g = globalThis as unknown as { __agente?: Promise<void> };
export const agenteRodando = () => !!g.__agente;

/** Preenche a lista de termos uma única vez, para não trazer de volta o que o admin apagar. */
export function semearTermos() {
  for (const [chave, termos] of [["agente_termos", TERMOS], ["agente_termos_low", TERMOS_LOW]] as const) {
    if (um("SELECT 1 FROM config WHERE chave=?", chave)) continue;
    transacao(() => {
      for (const [nicho, etiqueta, pais, l] of termos) for (const t of l.split("|")) roda("INSERT OR IGNORE INTO agente_termos(termo,pais,nicho,etiqueta) VALUES(?,?,?,?)", t, pais, nicho, etiqueta);
      guardar(chave, 1);
    });
    if (chave === "agente_termos_low") recalcularTudo();
  }
}

class Bloqueio extends Error {}
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const respiro = () => espera(4000 + Math.random() * 4000);

async function abrirChrome() {
  const { chromium } = await import("playwright-core");
  // O Chrome não aceita sandbox como root, que é o caso do contêiner Docker.
  const args = process.getuid?.() === 0 ? ["--no-sandbox"] : [];
  const caminho = process.env.CHROME_CAMINHO;
  if (caminho) return chromium.launch({ executablePath: caminho, args });
  try { return await chromium.launch({ channel: "chrome", args }); }
  catch { try { return await chromium.launch({ channel: "msedge", args }); } catch { throw new Error("Não achei o Chrome nem o Edge neste computador. Instale um deles ou defina CHROME_CAMINHO."); } }
}
const enderecoBusca = (termo: string, pais: string) => "https://www.facebook.com/ads/library/?" + new URLSearchParams({ active_status: "active", ad_type: "all", country: pais, media_type: "all", search_type: "keyword_unordered", q: termo });
const enderecoPagina = (id: string) => "https://www.facebook.com/ads/library/?" + new URLSearchParams({ active_status: "active", ad_type: "all", country: "ALL", media_type: "all", search_type: "page", view_all_page_id: id });

async function consultar(ctx: BrowserContext, url: string, rolagens: number) {
  const p: Page = await ctx.newPage(); const extras: string[] = [];
  try {
    p.on("response", async (r) => { if (r.url().includes("/api/graphql")) { const t = await r.text().catch(() => ""); if (t.includes("search_results_connection")) extras.push(t); } });
    await p.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    const tem = await p.waitForFunction(() => [...document.scripts].some((s) => s.type === "application/json" && s.textContent!.includes("search_results_connection")), undefined, { timeout: 25000 }).then(() => true, () => false);
    if (/\/(login|checkpoint)/.test(new URL(p.url()).pathname)) throw new Bloqueio("A Meta pediu login para mostrar a biblioteca.");
    const base = await p.$$eval('script[type="application/json"]', (l) => l.map((s) => s.textContent || "").filter((t) => t.includes("search_results_connection") || t.includes("captcha_required")));
    if (tem) for (let i = 0; i < rolagens; i++) {
      const antes = extras.length;
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      for (let k = 0; k < 12 && extras.length === antes; k++) await espera(500);
      if (extras.length === antes) break;
      await espera(1500);
    }
    const r = G.lerBlocos([...base, ...extras]);
    if (r.captcha) throw new Bloqueio("A Meta pediu captcha.");
    return r;
  } finally { await p.close().catch(() => {}); }
}

async function corpo(r: Response, max: number) {
  const partes: Uint8Array[] = []; let n = 0;
  for await (const b of r.body as unknown as AsyncIterable<Uint8Array>) { n += b.length; if (n > max) return { dados: Buffer.concat(partes), cortado: true }; partes.push(b); }
  return { dados: Buffer.concat(partes), cortado: false };
}
/** Lê o HTML da página de vendas para descobrir checkout, funil e preço. Qualquer falha só deixa esses campos vazios. */
async function lerPagina(link: string) {
  try {
    let u = new URL(link);
    for (let i = 0; i < 5; i++) {
      if (!(await enderecoPublico(u))) return "";
      const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Mozilla/5.0 (compatible; pesquisa de ofertas)", Accept: "text/html" } });
      const ir = r.status >= 300 && r.status < 400 && r.headers.get("location");
      if (ir) { await r.body?.cancel(); u = new URL(ir, u); continue; }
      if (!r.ok || !(r.headers.get("content-type") ?? "").includes("html")) { await r.body?.cancel(); return ""; }
      return (await corpo(r, 1500000)).dados.toString("utf8");
    }
  } catch { /* página fora do ar */ }
  return "";
}
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4" };
/** Os endereços da Meta vencem em poucos dias, então o arquivo é guardado aqui. */
async function baixar(url: string) {
  try {
    const u = new URL(url); if (u.protocol !== "https:" || !u.hostname.endsWith(".fbcdn.net")) return "";
    const r = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(60000) });
    const ext = EXT[(r.headers.get("content-type") ?? "").split(";")[0]];
    if (!r.ok || !ext) { await r.body?.cancel(); return ""; }
    const { dados, cortado } = await corpo(r, 25 * 1048576); if (cortado || !dados.length) return "";
    const nome = `${randomBytes(16).toString("hex")}.${ext}`;
    await writeFile(path.join(pastaDados(), "uploads", nome), dados);
    return `/api/midia/${nome}`;
  } catch { return ""; }
}
function slugLivre(nome: string) { const b = paraSlug(nome); let s = b; for (let i = 2; um("SELECT 1 FROM ofertas WHERE slug=?", s); i++) s = `${b}-${i}`; return s; }
const textoVisivel = (h: string) => h.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<(s|del|strike)\b[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/\s+/g, " ");

const MAX_CRIATIVOS = 12, MAX_VIDEOS = 5;
type Novo = { tipo: string; titulo: string; url: string; capa: string };
const arquivo = (u: string) => path.join(pastaDados(), "uploads", path.basename(u));
const marcaDe = async (u: string) => { try { return createHash("sha1").update(await readFile(arquivo(u))).digest("hex"); } catch { return ""; } };
/** Guarda até 12 criativos por oferta, com no máximo 5 vídeos. `tem` são os que já estão na oferta; arquivo igual não entra de novo. */
async function baixarCriativos(ads: G.Anuncio[], nome: string, videos: boolean, tem: Novo[] = []) {
  const hashes = new Set<string>((await Promise.all(tem.map((x) => marcaDe(x.url)))).filter(Boolean)), r: Novo[] = [];
  // Vídeo é o que mais ocupa espaço: para com o disco quase cheio.
  const disco = await statfs(pastaDados()); const podeVideo = videos && disco.bavail * disco.bsize > 20 * 1024 ** 3; let nv = tem.filter((x) => x.tipo === "video").length;
  const novo = async (u: string) => { const f = await baixar(u); if (!f) return ""; const h = await marcaDe(f); if (hashes.has(h)) { await unlink(arquivo(f)).catch(() => {}); return ""; } hashes.add(h); return f; };
  const fila = G.filaDeCriativos(ads, nome); const cheio = () => tem.length + r.length >= MAX_CRIATIVOS;
  // Metade das vagas espera pelos vídeos, para uma página cheia de imagens não ficar com todas.
  const ordem = [...fila.filter((x) => x.midia.tipo === "video").slice(0, MAX_VIDEOS + 3), ...fila.filter((x) => x.midia.tipo === "imagem")];
  for (const { midia: m, titulo } of ordem) {
    if (cheio()) break;
    if (m.tipo === "imagem") { const url = await novo(m.url); if (url) r.push({ tipo: "imagem", titulo, url, capa: "" }); continue; }
    if (nv >= MAX_VIDEOS) continue;
    if (podeVideo) { const url = await novo(m.url); if (url) { nv++; r.push({ tipo: "video", titulo, url, capa: m.capa ? await baixar(m.capa) : "" }); } }
    else if (m.capa) { const url = await novo(m.capa); if (url) r.push({ tipo: "imagem", titulo, url, capa: "" }); }
  }
  return r;
}
const gravarCriativo = (id: number, x: Novo) => roda("INSERT INTO criativos(oferta_id,tipo,titulo,url,capa,semente) VALUES(?,?,?,?,?,?)", id, x.tipo, x.titulo, x.url, x.capa, Math.floor(Math.random() * 999));
/** Completa os criativos de uma oferta que já está na biblioteca. */
async function completarCriativos(o: { id: number; nome: string; dominio: string }, ads: G.Anuncio[], videos: boolean) {
  const tem = todos<Novo>("SELECT tipo,titulo,url,capa FROM criativos WHERE oferta_id=? ORDER BY id", o.id); const daqui = ads.filter((a) => G.dominioDe(a.link) === o.dominio);
  const novos = await baixarCriativos(daqui.length ? daqui : ads, o.nome, videos, tem);
  transacao(() => { novos.forEach((x) => gravarCriativo(o.id, x)); roda("UPDATE ofertas SET criativos_visto=datetime('now') WHERE id=?", o.id); });
  return novos.length;
}

type Termo = { id: number; termo: string; pais: string; nicho: string; etiqueta: string };
/** Devolve o motivo quando descarta, ou vazio quando cria. */
async function criarOferta(nav: Browser, pagina: string, total: number, ads: G.Anuncio[], t: Termo, c: Config) {
  const dominio = G.principal(ads);
  const daqui = ads.filter((a) => G.dominioDe(a.link) === dominio).sort((a, b) => b.copias - a.copias);
  const links = [...new Set(daqui.map((a) => G.semParametros(a.link)))].slice(0, 4);
  let html = await lerPagina(daqui[0].link);
  const textos = [...new Set(daqui.map((a) => a.texto).filter(Boolean))];
  const titulos = [...new Set(daqui.map((a) => a.titulo).filter(Boolean))];
  const tudo = [...titulos, ...textos].join("\n"), semAbrir = textoVisivel(html).slice(0, 200000);
  const nome = daqui.find((a) => a.nome)?.nome || dominio;
  const doTermo = G.falaDe(`${nome}\n${tudo}`, t.termo);
  const nicho = G.classificarNicho(`${nome}\n${tudo}`, doTermo ? t.nicho : ""), idioma = G.idiomaDe(tudo, { BR: "PT", MX: "ES" }[t.pais] ?? "EN");
  let preco = G.precoDe(tudo) || G.precoDe(semAbrir), checkout = G.checkoutDe(html + links.join(" "));
  if (!preco || !checkout) { const a = await abrirPagina(nav, daqui[0].link); html += a.html; preco ||= G.precoDe(a.texto); checkout ||= G.checkoutDe(a.html); }
  const funil = G.funilDe(daqui[0].link, html), tipo = G.tipoDe(tudo, html);
  if (G.marcaGrande(dominio, Math.max(...ads.map((a) => a.curtidas)), checkout)) return "marca grande";
  if (!G.pareceOferta(tudo, { preco, checkout, funil })) return "não parece oferta";
  if (c.soLow && !G.lowTicket({ preco, tipo, checkout, texto: `${nome}\n${tudo}` })) return preco ? "não é low ticket" : "sem preço à vista";
  const copy = textos.slice(0, 5).join("\n\n———\n\n").slice(0, 30000);
  const inicio = ads.map((a) => a.inicio).filter(Boolean).sort()[0] ?? hojeISO();
  const criativos = await baixarCriativos(daqui, nome, c.videos);
  const slug = transacao(() => {
    const s = slugLivre(nome);
    const id = roda(`INSERT INTO ofertas(slug,nome,anunciante,dominio,mercado,idioma,nicho,classe,tipo,funil,trafego,checkout,preco,tags,descricao,copy,publica,meta_pagina,meta_paises,no_ar_desde,origem,preco_visto,criativos_visto) VALUES(?,?,?,?,?,?,?,?,?,?,'Meta',?,?,?,?,?,0,?,'ALL',?,'agente',datetime('now'),datetime('now'))`,
      s, nome.slice(0, 140), nome.slice(0, 120), dominio, t.pais === "BR" && idioma === "PT" ? "BR" : "GL", idioma, nicho, triagem(copy).nivel === "alto" ? "black" : "white", tipo, funil, checkout, preco,
      JSON.stringify(t.etiqueta && doTermo && nicho === t.nicho ? [t.etiqueta] : []), G.gancho(textos[0] ?? "", titulos[0] ?? ""), copy, pagina, inicio).id;
    const etapa = (tipo: string, titulo: string, url: string, p: string, i: number) => roda("INSERT INTO etapas(oferta_id,tipo,titulo,url,preco,ordem) VALUES(?,?,?,?,?,?)", id, tipo, titulo, url, p, i);
    etapa("Anúncio", "Anúncios na Biblioteca da Meta", enderecoPagina(pagina), "", 0);
    links.forEach((l, i) => etapa(i ? "Página de vendas" : funil, i ? "Outra página anunciada" : funil, l, i ? "" : preco, i + 1));
    if (checkout) etapa("Checkout", checkout, "", "", links.length + 1);
    for (const x of criativos) gravarCriativo(id, x);
    registrarColeta(id, hojeISO(), total); recalcular(id);
    marcar(pagina, "adicionada", total);
    return s;
  });
  avisarAnunciante(nome.slice(0, 120), nome.slice(0, 140), slug);
  return "";
}
const marcar = (pagina: string, motivo: string, ads: number) => roda("INSERT INTO agente_paginas(pagina,motivo,ads) VALUES(?,?,?) ON CONFLICT DO UPDATE SET motivo=excluded.motivo, ads=excluded.ads, visto=datetime('now')", pagina, motivo, ads);
/** Página já na biblioteca, já adicionada antes (mesmo que o admin tenha excluído) ou descartada há pouco. */
const conhecida = (p: string) => !!um("SELECT 1 FROM ofertas WHERE meta_pagina=?", p) || !!um("SELECT 1 FROM agente_paginas WHERE pagina=? AND (motivo='adicionada' OR visto>datetime('now',?))", p, `-${REVER_DESCARTE_DIAS} days`);

/** Abre a página de cada oferta que ainda não foi conferida, três por vez. Cada página é de um site diferente. */
async function buscarVsls(nav: Browser, videos: boolean, aviso: (n: number) => void) {
  const fila = todos("SELECT o.id, (SELECT url FROM etapas WHERE oferta_id=o.id AND ordem=1) link FROM ofertas o WHERE origem='agente' AND oculta=0 AND vsl_visto IS NULL ORDER BY funil='VSL' DESC, ads DESC LIMIT ?", POR_RODADA.vsl); let n = 0;
  await Promise.all([1, 2, 3].map(async () => {
    for (let o; (o = fila.shift());) {
      const disco = await statfs(pastaDados());
      const v = o.link ? await acharVsl(nav, o.link, videos && disco.bavail * disco.bsize > 20 * 1024 ** 3).catch(() => null) : null;
      transacao(() => {
        roda("UPDATE ofertas SET vsl=?, vsl_seg=?, vsl_visto=datetime('now') WHERE id=?", v?.url ?? "", v?.segundos ?? 0, o.id);
        if (v) { roda("UPDATE ofertas SET funil='VSL' WHERE id=? AND funil='Página de vendas'", o.id); roda("UPDATE etapas SET tipo='VSL', titulo='VSL' WHERE oferta_id=? AND ordem=1 AND tipo='Página de vendas'", o.id); }
      });
      if (v) aviso(++n);
    }
  }));
}
/** Acha o preço e o checkout das ofertas que entraram sem eles. */
async function buscarPrecos(nav: Browser) {
  const fila = todos("SELECT id, preco, checkout, copy, (SELECT url FROM etapas WHERE oferta_id=ofertas.id AND ordem=1) link FROM ofertas WHERE origem='agente' AND oculta=0 AND preco_visto IS NULL ORDER BY preco<>'', ads DESC LIMIT ?", POR_RODADA.precos);
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let o; (o = fila.shift());) {
      // Preço lido errado de frases como "entrada de R$ 37 mil".
      let preco: string = o.preco && o.copy.includes(`${o.preco} mil`) ? G.precoDe(o.copy) : o.preco, checkout: string = o.checkout;
      if (o.link && (!preco || !checkout)) { const a = await abrirPagina(nav, o.link).catch(() => null); if (a) { preco ||= G.precoDe(a.texto); checkout ||= G.checkoutDe(a.html); } }
      transacao(() => {
        roda("UPDATE ofertas SET preco=?, checkout=?, preco_visto=datetime('now') WHERE id=?", preco, checkout, o.id);
        roda("UPDATE etapas SET preco=? WHERE oferta_id=? AND ordem=1", preco, o.id);
        if (checkout && !o.checkout) roda("INSERT INTO etapas(oferta_id,tipo,titulo,url,preco,ordem) VALUES(?,'Checkout',?,'','',(SELECT max(ordem)+1 FROM etapas WHERE oferta_id=?))", o.id, checkout, o.id);
        recalcular(o.id);
      });
    }
  }));
}
/** Esconde marcas grandes que entraram antes do filtro. */
function esconderMarcas() { for (const o of todos("SELECT id, dominio FROM ofertas WHERE origem='agente' AND oculta=0")) if (G.marcaGrande(o.dominio)) roda("UPDATE ofertas SET oculta=1 WHERE id=?", o.id); }

async function executar() {
  const c = configAgente(); const e: Estado = { inicio: new Date().toISOString(), termos: 0, novas: 0, atualizadas: 0, descartadas: 0 };
  const fase = (f: string) => { e.fase = f; guardar("agente_estado", e); };
  let nav: Awaited<ReturnType<typeof abrirChrome>> | undefined, vazias = 0;
  // Duas consultas seguidas sem dados indicam bloqueio silencioso ou mudança na página.
  const conferir = (total: number | null) => { if (total !== null) { vazias = 0; return true; } if (++vazias >= 2) throw new Bloqueio("A biblioteca abriu sem resultados duas vezes seguidas."); return false; };
  try {
    fase("Abrindo o navegador"); semearTermos(); esconderMarcas();
    nav = await abrirChrome(); const ctx = await nav.newContext({ locale: "pt-BR", viewport: { width: 1366, height: 900 } });
    // Não carrega imagens nem vídeos: a leitura só precisa dos dados.
    await ctx.route("**/*", (r) => (["image", "media", "font"].includes(r.request().resourceType()) ? r.abort() : r.continue()));

    const hoje = hojeISO();
    // Uma visita à página do anunciante resolve duas coisas: os criativos que faltam e o número de anúncios do dia.
    for (const o of todos("SELECT id, nome, dominio, meta_pagina FROM ofertas WHERE origem='agente' AND oculta=0 AND meta_pagina<>'' AND (criativos_visto IS NULL OR criativos_visto<datetime('now','-7 days')) ORDER BY criativos_visto IS NOT NULL, low DESC, ads DESC LIMIT ?", POR_RODADA.criativos)) {
      fase(`Buscando mais criativos de ${o.nome}`);
      const r = await consultar(ctx, enderecoPagina(o.meta_pagina), 1);
      if (conferir(r.total)) { registrarColeta(o.id, hoje, r.total!); recalcular(o.id); e.criativos = (e.criativos ?? 0) + await completarCriativos(o as any, r.anuncios, c.videos); }
      await respiro();
    }
    fase("Conferindo preços nas páginas de venda"); await buscarPrecos(nav);
    for (const o of todos(`SELECT id, nome, meta_pagina FROM ofertas WHERE demo=0 AND oculta=0 AND meta_pagina<>'' AND (origem='agente' OR ?) AND coalesce(coletado,'')<? ORDER BY coalesce(coletado,'') LIMIT ?`, metaLigada() ? 0 : 1, hoje, POR_RODADA.atualizar)) {
      fase(`Atualizando ${o.nome}`);
      const r = await consultar(ctx, enderecoPagina(o.meta_pagina), 0);
      if (conferir(r.total)) { registrarColeta(o.id, hoje, r.total!); recalcular(o.id); e.atualizadas!++; }
      await respiro();
    }
    let vagas = POR_RODADA.paginas;
    for (const t of todos<Termo>("SELECT id,termo,pais,nicho,etiqueta FROM agente_termos WHERE ativo=1 ORDER BY coalesce(ultima,''), random() LIMIT ?", POR_RODADA.termos)) {
      if (vagas <= 0) break;
      fase(`Buscando "${t.termo}"`);
      const r = await consultar(ctx, enderecoBusca(t.termo, t.pais), 4);
      if (!conferir(r.total)) continue;
      e.termos!++;
      const grupos = new Map<string, G.Anuncio[]>(); for (const a of r.anuncios) grupos.set(a.pagina, [...(grupos.get(a.pagina) ?? []), a]);
      // Quem aparece com mais anúncios na busca é conferido primeiro.
      const peso = (l: G.Anuncio[]) => l.reduce((s, a) => s + a.copias, 0);
      const fila = [...grupos].filter(([p, l]) => G.principal(l) && !G.marcaGrande(G.principal(l)) && !conhecida(p)).sort((a, b) => peso(b[1]) - peso(a[1]));
      let novas = 0;
      // Divide as vagas entre os termos, para uma busca grande não tomar a rodada inteira.
      for (const [p, l] of fila.slice(0, Math.min(vagas, 6))) {
        vagas--; fase(`Conferindo ${l[0].nome}`); await respiro();
        const d = await consultar(ctx, enderecoPagina(p), 0);
        if (!conferir(d.total)) continue;
        if (d.total! < c.minAds || !G.principal(d.anuncios)) { marcar(p, d.total! < c.minAds ? "poucos anúncios" : "sem página própria", d.total!); e.descartadas!++; continue; }
        const motivo = await criarOferta(nav, p, d.total!, d.anuncios, t, c);
        if (motivo) { marcar(p, motivo, d.total!); e.descartadas!++; } else { novas++; e.novas!++; }
        fase(e.fase!);
      }
      roda("UPDATE agente_termos SET ultima=datetime('now'), resultados=?, novas=novas+? WHERE id=?", r.total, novas, t.id);
      await respiro();
    }
    fase("Procurando VSL nas páginas de venda"); await buscarVsls(nav, c.videos, (n) => { e.vsls = n; guardar("agente_estado", e); });
  } catch (x) {
    console.error("[agente]", x);
    e.erro = (x as Error).message.split("\n")[0].slice(0, 300);
    if (x instanceof Bloqueio) e.pausaAte = new Date(Date.now() + 6 * 3600000).toISOString();
  } finally {
    await nav?.close().catch(() => {});
    delete e.fase; e.fim = new Date().toISOString(); guardar("agente_estado", e);
  }
}
/** Uma rodada por vez. */
export function rodarAgente() { return (g.__agente ??= executar().finally(() => { g.__agente = undefined; })); }
/** Chamado a cada minuto pelo servidor. */
export async function conferirAgente() {
  semearTermos();
  const c = configAgente(), e = estadoAgente(); if (!c.ligado || agenteRodando()) return;
  if (e.pausaAte && e.pausaAte > new Date().toISOString()) return;
  if (e.fim && Date.now() - Date.parse(e.fim) < c.intervalo * 60000) return;
  await rodarAgente();
}
