// Prepara a versão da Vercel: mídia comprimida em public/midia e um banco sem contas em nuvem/base.db.
// Uso: node nuvem/montar.cjs (o que já foi comprimido é aproveitado)
const fs = require("fs"), path = require("path"), { spawn } = require("child_process"), { DatabaseSync } = require("node:sqlite"), sharp = require("sharp");
const R = path.join(__dirname, ".."), UP = path.join(R, "data/uploads"), S = path.join(R, "public/midia"), B = path.join(__dirname, "base.db"), ff = path.join(R, "node_modules/ffmpeg-static", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
const arq = (u) => { const m = /^\/api\/midia\/([\w.-]+)$/.exec(u || ""); return m && fs.existsSync(path.join(UP, m[1])) ? path.join(UP, m[1]) : ""; };
const rodar = (a) => new Promise((r) => { const p = spawn(ff, ["-v", "error", "-nostdin", "-y", ...a], { windowsHide: true }); p.on("close", (c) => r(c === 0)); p.on("error", () => r(false)); });
const video = async (de, nome, seg) => { const f = path.join(S, nome); if (fs.existsSync(f)) return true; const t = f + ".parte.mp4"; const ok = await rodar(["-i", de, "-t", String(seg), "-vf", "scale='if(gt(iw,ih),480,270)':-2", "-r", "24", "-c:v", "libx264", "-preset", "veryfast", "-crf", "31", "-c:a", "aac", "-b:a", "48k", "-ac", "1", "-movflags", "+faststart", "-threads", "2", t]); if (ok) fs.renameSync(t, f); else fs.rmSync(t, { force: true }); return ok; };
async function emLotes(l, n, f) { const q = [...l]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); }
(async () => {
  fs.mkdirSync(S, { recursive: true }); fs.rmSync(B, { force: true });
  const o = new DatabaseSync(path.join(R, "data/garimpo.db"), { readOnly: true }); o.exec(`VACUUM INTO '${B.replace(/\\/g, "/").replace(/'/g, "''")}'`); o.close();
  const d = new DatabaseSync(B); d.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=DELETE");
  // Nada de contas, atividade, termos do agente ou ofertas que o dono escondeu.
  for (const t of ["usuarios", "sessoes", "links", "tentativas", "alertas", "conversas", "mensagens", "emails", "pagamentos", "relatos", "quadro", "puladas", "vigia", "vigia_anunciantes", "buscas", "favoritos", "capturas", "agente_termos", "agente_paginas", "produtos", "aulas"]) d.exec(`DELETE FROM ${t}`);
  d.exec("DELETE FROM ofertas WHERE demo=1 OR oculta=1; DELETE FROM config WHERE chave LIKE 'agente%' OR chave LIKE '%token%'");
  const usa = new Set(), muda = d.prepare("UPDATE criativos SET tipo=?, url=?, capa=? WHERE id=?");
  await emLotes(d.prepare("SELECT * FROM criativos").all(), 4, async (c) => {
    const foto = arq(c.tipo === "video" ? c.capa : c.url), v = c.tipo === "video" ? arq(c.url) : "", img = `${c.id}.webp`, f = path.join(S, img);
    if (!fs.existsSync(f)) { if (foto) await sharp(foto).resize(560, 700, { fit: "inside", withoutEnlargement: true }).webp({ quality: 74 }).toFile(f).catch(() => {}); else if (v) await rodar(["-ss", "0.5", "-i", v, "-frames:v", "1", "-vf", "scale=400:-2", f]); }
    if (!fs.existsSync(f)) return void d.prepare("DELETE FROM criativos WHERE id=?").run(c.id);
    usa.add(img); const ok = v && await video(v, `${c.id}.mp4`, 30); if (ok) usa.add(`${c.id}.mp4`);
    muda.run(ok ? "video" : "imagem", ok ? `/midia/${c.id}.mp4` : `/midia/${img}`, ok ? `/midia/${img}` : "", c.id);
  });
  d.exec("DELETE FROM ofertas WHERE id NOT IN (SELECT oferta_id FROM criativos)");
  await emLotes(d.prepare("SELECT id,vsl FROM ofertas WHERE vsl LIKE '/api/midia/%'").all(), 3, async (x) => { const n = `vsl-${x.id}.mp4`, a = arq(x.vsl), ok = a && await video(a, n, 90); if (ok) usa.add(n); d.prepare("UPDATE ofertas SET vsl=? WHERE id=?").run(ok ? `/midia/${n}` : "pagina", x.id); });
  for (const f of fs.readdirSync(S)) if (!usa.has(f)) fs.rmSync(path.join(S, f));
  d.exec("VACUUM"); const n = (q) => Object.values(d.prepare(q).get())[0];
  console.log(`${n("SELECT count(*) FROM ofertas")} ofertas, ${n("SELECT count(*) FROM criativos")} criativos, ${n("SELECT count(*) FROM criativos WHERE tipo='video'")} vídeos, contas: ${n("SELECT count(*) FROM usuarios")}, mídia ${(fs.readdirSync(S).reduce((s, f) => s + fs.statSync(path.join(S, f)).size, 0) / 1048576).toFixed(0)} MB, banco ${(fs.statSync(B).size / 1024).toFixed(0)} KB, endereços locais sobrando: ${n("SELECT count(*) FROM criativos WHERE url LIKE '/api/%' OR capa LIKE '/api/%'")}`); d.close();
})();
