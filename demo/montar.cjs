// Monta em demo/site a versão estática para mostrar por link: sem servidor, sem admin, com uma amostra das ofertas low ticket.
const fs = require("fs"), path = require("path"), { spawn } = require("child_process"), { DatabaseSync } = require("node:sqlite"), sharp = require("sharp");
const QTD = Number(process.argv[2]) || 60, fora = new Set((process.argv[3] || "").split(",").filter(Boolean));
const S = process.argv[4] || path.join(__dirname, "site"), IMG = path.join(__dirname, "fotos"), UP = path.join(__dirname, "../data/uploads"), ff = path.join(__dirname, "../node_modules/ffmpeg-static", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
for (const p of [path.join(S, "img"), path.join(S, "vid"), path.join(IMG, "img")]) fs.mkdirSync(p, { recursive: true });
const arq = (u) => { const m = /^\/api\/midia\/([\w.-]+)$/.exec(u || ""); return m && fs.existsSync(path.join(UP, m[1])) ? path.join(UP, m[1]) : ""; };
const rodar = (a) => new Promise((r) => { const p = spawn(ff, ["-v", "error", "-nostdin", "-y", ...a], { windowsHide: true }); p.on("close", (c) => r(c === 0)); p.on("error", () => r(false)); });
const video = (de, para, seg) => fs.existsSync(para) ? true : rodar(["-i", de, "-t", String(seg), "-vf", "scale='if(gt(iw,ih),480,270)':-2", "-r", "24", "-c:v", "libx264", "-preset", "veryfast", "-crf", "31", "-c:a", "aac", "-b:a", "48k", "-ac", "1", "-movflags", "+faststart", "-threads", "2", para]);
async function emLotes(l, n, f) { const q = [...l]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); }
(async () => {
  const d = new DatabaseSync(path.join(__dirname, "../data/garimpo.db"), { readOnly: true });
  const os = d.prepare("SELECT o.*, (SELECT count(*) FROM criativos WHERE oferta_id=o.id) nc FROM vitrine o WHERE low=1 AND demo=0 ORDER BY criativos_visto IS NOT NULL AND nc>3 DESC, vsl LIKE '/%' DESC, ads DESC").all().filter((o) => !fora.has(o.slug)).slice(0, QTD); const saida = [];
  await emLotes(os, 4, async (o) => {
    const cr = [];
    for (const c of d.prepare("SELECT * FROM criativos WHERE oferta_id=? ORDER BY id").all(o.id)) {
      const foto = arq(c.tipo === "video" ? c.capa : c.url), v = c.tipo === "video" ? arq(c.url) : ""; const img = `img/${c.id}.webp`, vid = `vid/${c.id}.mp4`;
      if (!foto && !v) continue;
      if (!fs.existsSync(path.join(IMG, img))) { if (foto) await sharp(foto).resize(560, 700, { fit: "inside", withoutEnlargement: true }).webp({ quality: 74 }).toFile(path.join(IMG, img)).catch(() => {}); else await rodar(["-ss", "0.5", "-i", v, "-frames:v", "1", "-vf", "scale=400:-2", path.join(IMG, img)]); }
      if (!fs.existsSync(path.join(IMG, img))) continue;
      const temV = v && cr.filter((x) => x.v).length < 5 && await video(v, path.join(S, vid), 30);
      cr.push({ id: c.id, t: c.titulo, i: img, ...(temV ? { v: vid } : {}) });
    }
    if (!cr.length) return;
    let vsl = ""; const a = arq(o.vsl); if (a) { vsl = `vid/vsl-${o.id}.mp4`; if (!await video(a, path.join(S, vsl), 90)) vsl = ""; }
    const et = d.prepare("SELECT tipo,titulo,url,preco FROM etapas WHERE oferta_id=? ORDER BY ordem").all(o.id);
    saida.push({ id: o.id, slug: o.slug, nome: o.nome, dominio: o.dominio, mercado: o.mercado, idioma: o.idioma, nicho: o.nicho, classe: o.classe, funil: o.funil, checkout: o.checkout, preco: o.preco, valor: o.valor, descricao: o.descricao, copy: o.copy.slice(0, 4000), desde: o.no_ar_desde, criado: o.criado.slice(0, 10), ads: o.ads, dias: o.dias, pico: o.pico, teor: o.teor, status: o.status, partes: JSON.parse(o.partes), vsl, vslSeg: o.vsl_seg, temVsl: !!o.vsl, etapas: et, cr });
  });
  saida.sort((a, b) => b.teor - a.teor || b.ads - a.ads);
  fs.writeFileSync(path.join(S, "ofertas.json"), "[\n" + saida.map((x) => JSON.stringify({ ...x, cr: x.cr.map(({ i, ...c }) => c) })).join(",\n") + "\n]\n");
  const lista = (l) => "[\n" + l.map((c) => JSON.stringify({ id: c.id, foto: "data:image/webp;base64," + fs.readFileSync(path.join(IMG, c.i)).toString("base64") })).join(",\n") + "\n]\n";
  fs.writeFileSync(path.join(S, "capas.json"), lista(saida.map((o) => o.cr[0]))); for (const o of saida) fs.writeFileSync(path.join(S, "img", o.id + ".json"), lista(o.cr));
  // Apaga mídia de ofertas que saíram da amostra.
  const usa = new Set(saida.flatMap((o) => [`img/${o.id}.json`, ...o.cr.map((c) => c.v), o.vsl])); for (const p of ["img", "vid"]) for (const f of fs.readdirSync(path.join(S, p))) if (!usa.has(`${p}/${f}`)) fs.rmSync(path.join(S, p, f));
  const { TEMAS, cores, cssTemas } = await import("../src/lib/temas.ts");
  fs.writeFileSync(path.join(S, "temas.json"), "[\n" + TEMAS.map((t) => JSON.stringify({ id: t.id, nome: t.nome, mono: !!t.mono, reto: !!t.reto, c: cores(t) })).join(",\n") + "\n]\n");
  fs.writeFileSync(path.join(S, "estilo.css"), cssTemas + "\n" + fs.readFileSync(path.join(__dirname, "../src/app/globals.css"), "utf8"));
  for (const f of ["logo.webp", "a.webp"]) fs.copyFileSync(path.join(__dirname, "../public/marca", f), path.join(S, f));
  for (const f of ["index.html", "app.js", "extra.css"]) fs.copyFileSync(path.join(__dirname, f), path.join(S, f));
  const n = (p) => fs.readdirSync(path.join(S, p)); const mb = (p) => (n(p).reduce((s, f) => s + fs.statSync(path.join(S, p, f)).size, 0) / 1048576).toFixed(1);
  console.log(`${saida.length} ofertas, ${n("img").length} imagens (${mb("img")} MB), ${n("vid").length} vídeos (${mb("vid")} MB), dados ${(fs.statSync(path.join(S, "ofertas.json")).size / 1024).toFixed(0)} KB`);
})();
