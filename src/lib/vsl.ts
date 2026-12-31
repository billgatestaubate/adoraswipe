import type { Browser } from "playwright-core";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { lookup } from "node:dns/promises";
import { rename, rm, stat } from "node:fs/promises";
import { BlockList, isIPv6 } from "node:net";
import path from "node:path";
import { pastaDados } from "./db";
import { duracaoHLS, embutido, melhorVariante } from "./garimpo";

/**
 * Acha a VSL da página de vendas. Vídeo aberto é guardado aqui; YouTube, Vimeo e afins são tocados pelo player deles.
 * Vídeo criptografado ou com endereço assinado só roda na página original, e não é contornado.
 */
export type Vsl = { url: string; segundos: number };
/** Valor de `vsl` quando a página tem vídeo, mas ele só toca lá. */
export const SO_NA_PAGINA = "pagina";
const MINIMO = 60, MAX_BYTES = 500 * 1048576;

// Endereços internos ficam de fora: o link vem de um anúncio de terceiros e o servidor não pode ser levado a abrir a própria rede.
const INTERNOS = new BlockList();
for (const [r, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const) INTERNOS.addSubnet(r, n);
for (const [r, n] of [["::", 127], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) INTERNOS.addSubnet(r, n, "ipv6");
export async function enderecoPublico(u: URL) {
  if (!/^https?:$/.test(u.protocol) || u.port) return false;
  const ips = await lookup(u.hostname.replace(/^\[|\]$/g, ""), { all: true }).catch(() => []);
  return ips.length > 0 && !ips.some((x) => INTERNOS.check(x.address, isIPv6(x.address) ? "ipv6" : "ipv4"));
}
const SERVIDORES = /(^|\.)(converteai\.net|tv\.pandavideo\.com\.br)$/;
async function lista(url: string) {
  const u = new URL(url); if (u.protocol !== "https:" || !SERVIDORES.test(u.hostname)) return "";
  const r = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(15000) }).catch(() => null);
  const t = r?.ok ? await r.text() : ""; return t.startsWith("#EXTM3U") ? t : "";
}
async function caminhoFfmpeg() { return process.env.FFMPEG_CAMINHO || path.join(process.cwd(), "node_modules", "ffmpeg-static", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"); }
/** Junta os pedaços do vídeo num MP4, sem recodificar. */
async function guardar(url: string) {
  const nome = `${randomBytes(16).toString("hex")}.mp4`, fim = path.join(pastaDados(), "uploads", nome), tmp = fim + ".parte"; const bin = await caminhoFfmpeg();
  const ok = await new Promise<boolean>((res) => {
    // Sem o protocolo "crypto": vídeo criptografado falha aqui e fica só na página original.
    const p = spawn(/* turbopackIgnore: true */ bin, ["-v", "error", "-nostdin", "-y", "-protocol_whitelist", "https,tls,tcp", "-i", url, "-map", "0:v:0", "-map", "0:a:0?", "-c", "copy", "-fs", String(MAX_BYTES), "-movflags", "+faststart", "-f", "mp4", tmp], { windowsHide: true, stdio: "ignore" });
    const t = setTimeout(() => p.kill(), 8 * 60000);
    p.on("error", () => { clearTimeout(t); res(false); }); p.on("close", (c) => { clearTimeout(t); res(c === 0); });
  });
  if (!ok || (await stat(tmp).catch(() => null))?.size! < 100000) { await rm(tmp, { force: true }); return ""; }
  await rename(tmp, fim); return `/api/midia/${nome}`;
}
/** Contexto que não deixa a página de terceiros alcançar a rede interna. */
async function contexto(nav: Browser) {
  const ctx = await nav.newContext({ locale: "pt-BR", viewport: { width: 1280, height: 850 }, acceptDownloads: false }); const vistos = new Map<string, Promise<boolean>>();
  await ctx.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (["image", "font"].includes(r.request().resourceType())) return r.abort();
    if (!/^https?:$/.test(u.protocol)) return r.continue();
    if (!vistos.has(u.host)) vistos.set(u.host, enderecoPublico(u));
    return (await vistos.get(u.host)) ? r.continue() : r.abort();
  });
  return ctx;
}
/** Abre a página num navegador de verdade: muita página de vendas só escreve o preço e o botão de compra depois de carregar. */
export async function abrirPagina(nav: Browser, link: string) {
  if (!(await enderecoPublico(new URL(link)))) return { html: "", texto: "" };
  const ctx = await contexto(nav);
  try {
    const p = await ctx.newPage(); await p.goto(link, { waitUntil: "domcontentloaded", timeout: 25000 }); await p.waitForTimeout(3500);
    const html = (await p.content()).slice(0, 3000000);
    // Tira o preço riscado antes de ler o texto.
    const texto = await p.evaluate(() => { document.querySelectorAll("body *").forEach((e) => { if (/^(S|DEL|STRIKE)$/.test(e.tagName) || (!e.children.length && getComputedStyle(e).textDecorationLine.includes("line-through"))) e.remove(); }); return document.body.innerText; });
    return { html, texto: texto.replace(/\s+/g, " ").slice(0, 200000) };
  } catch { return { html: "", texto: "" }; } finally { await ctx.close().catch(() => {}); }
}
/** Devolve nulo quando a página não tem VSL. */
export async function acharVsl(nav: Browser, link: string, baixar: boolean): Promise<Vsl | null> {
  if (!(await enderecoPublico(new URL(link)))) return null;
  const ctx = await contexto(nav);
  try {
    const hls = new Set<string>(); let protegido = false;
    ctx.on("request", (r) => { const u = r.url(); if (!/\.m3u8(\?|$)/.test(u)) return; if (SERVIDORES.test(new URL(u).hostname)) { if (/\/(main|playlist)\.m3u8/.test(u)) hls.add(u); } else protegido = true; });
    const p = await ctx.newPage();
    await p.goto(link, { waitUntil: "domcontentloaded", timeout: 25000 });
    for (let i = 0; i < 9 && !hls.size; i++) await p.waitForTimeout(1000);
    await p.waitForTimeout(1500);

    // Com vários vídeos na página, a VSL é o mais longo; os outros costumam ser depoimentos.
    let melhor = { url: "", segundos: 0 };
    for (const m of [...hls].slice(0, 6)) {
      const v = melhorVariante(await lista(m), m); const t = v && await lista(v); if (!t) { protegido = true; continue; }
      if (/#EXT-X-KEY:(?!METHOD=NONE)/.test(t)) { protegido = true; continue; }
      const s = duracaoHLS(t); if (s > melhor.segundos) melhor = { url: v, segundos: s };
    }
    if (melhor.segundos >= MINIMO) { const url = baixar ? await guardar(melhor.url) : ""; return { url: url || SO_NA_PAGINA, segundos: Math.round(melhor.segundos) }; }
    // Player de terceiros: o primeiro visível e largo o bastante para ser o vídeo principal.
    const quadros = await p.$$eval("iframe", (l) => l.map((f) => ({ src: f.src || f.dataset.src || "", w: f.clientWidth, y: f.getBoundingClientRect().top + scrollY })).filter((f) => f.w >= 280 && f.y < 2500).map((f) => f.src));
    for (const q of quadros) { const e = embutido(q); if (e) return { url: e, segundos: 0 }; }
    return protegido ? { url: SO_NA_PAGINA, segundos: 0 } : null;
  } finally { await ctx.close().catch(() => {}); }
}
