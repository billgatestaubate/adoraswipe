import { cookies } from "next/headers";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { deflateRawSync, inflateRawSync } from "node:zlib";

/**
 * Versão publicada na Vercel. Lá não existe disco permanente: o banco é uma cópia de `nuvem/base.db` em /tmp
 * e o que cada visitante guarda fica num cookie dele. O agente e a administração só existem no computador do dono.
 */
export const NUVEM = process.env.VERCEL === "1" || process.env.NUVEM === "1";
export const pastaNuvem = () => path.join(os.tmpdir(), "adora");
export function prepararBanco(destino: string) {
  if (existsSync(destino)) return;
  mkdirSync(path.dirname(destino), { recursive: true });
  copyFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "nuvem", "base.db"), destino);
}

const TOKEN = "adora_visita", ESTADO = "adora_estado";
const opcoes = { httpOnly: true, sameSite: "lax" as const, secure: process.env.VERCEL === "1", path: "/", maxAge: 180 * 86400 };
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
type Estado = { n: string; b: number; ni: string[]; q: (number | [number, string])[]; v: [number, number, number][]; a: string[]; p: number[]; s: [number, string, string, number, number][]; f: [string, string][]; c: [number, string, string, string, string][] };
const g = globalThis as unknown as { __visitas?: Map<string, string> }; const vistos = (g.__visitas ??= new Map());

const abrir = (v: string): Partial<Estado> => { try { return JSON.parse(inflateRawSync(Buffer.from(v, "base64url"), { maxOutputLength: 200_000 }).toString()); } catch { return {}; } };
const fechar = (e: Estado) => deflateRawSync(JSON.stringify(e)).toString("base64url");
const lista = <T,>(v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []) as T[];
const int = (v: unknown) => (Number.isSafeInteger(v) ? Number(v) : 0), txt = (v: unknown, max: number) => String(v ?? "").slice(0, max);

export async function iniciarVisita() { (await cookies()).set(TOKEN, randomBytes(32).toString("base64url"), opcoes); }
export async function encerrarVisita() { const c = await cookies(); c.delete(TOKEN); c.delete(ESTADO); }

/** Acha a conta do visitante neste servidor, ou a recria a partir do cookie. */
export async function contaDaVisita(): Promise<number | null> {
  const c = await cookies(); const token = c.get(TOKEN)?.value; if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const { roda, transacao, um } = await import("./db");
  const email = `visitante-${hash(token).slice(0, 12)}@adora.teste`, bruto = c.get(ESTADO)?.value ?? "", marca = hash(bruto);
  const id = um("SELECT id FROM usuarios WHERE email=?", email)?.id as number | undefined;
  if (id && vistos.get(email) === marca) return id;
  const e = abrir(bruto);
  const novo = transacao(() => {
    roda("DELETE FROM usuarios WHERE email=?", email);
    const u = roda("INSERT INTO usuarios(email,nome,plano,avisos_email,nichos,bemvindo) VALUES(?,?,'pro',0,?,?)", email, txt(e.n, 80) || "Visitante", JSON.stringify(lista(e.ni, 40).map((x) => txt(x, 60))), e.b ? 1 : 0).id;
    lista<Estado["q"][number]>(e.q, 400).forEach((x, i) => { const [o, c] = Array.isArray(x) ? x : [x, "salvas"]; roda("INSERT OR IGNORE INTO quadro(usuario_id,oferta_id,ordem,coluna) SELECT ?,id,?,? FROM ofertas WHERE id=?", u, i, ["estudando", "modelando", "rodando"].includes(c) ? c : "salvas", int(o)); });
    for (const x of lista<Estado["v"][number]>(e.v, 200)) roda("INSERT OR IGNORE INTO vigia(usuario_id,oferta_id,limiar,base) SELECT ?,id,?,? FROM ofertas WHERE id=?", u, Math.min(200, Math.max(5, int(x[1]))), int(x[2]), int(x[0]));
    for (const x of lista<string>(e.a, 100)) roda("INSERT OR IGNORE INTO vigia_anunciantes(usuario_id,anunciante) VALUES(?,?)", u, txt(x, 200));
    lista<number>(e.p, 400).forEach((o) => roda("INSERT OR IGNORE INTO puladas SELECT ?,id FROM ofertas WHERE id=?", u, int(o)));
    for (const x of lista<Estado["s"][number]>(e.s, 50)) { let params = "{}"; try { const p = JSON.parse(txt(x[2], 2000)); if (p && typeof p === "object") params = JSON.stringify(p); } catch { /* cookie alterado: busca sem filtro */ } roda("INSERT OR IGNORE INTO buscas(id,usuario_id,nome,params,alerta,vista_ate) VALUES(?,?,?,?,?,?)", int(x[0]) || null, u, txt(x[1], 80), params, x[3] ? 1 : 0, int(x[4])); }
    for (const x of lista<Estado["f"][number]>(e.f, 200)) roda("INSERT OR IGNORE INTO favoritos(usuario_id,tipo,ref) VALUES(?,?,?)", u, txt(x[0], 20), txt(x[1], 80));
    for (const x of lista<Estado["c"][number]>(e.c, 100)) if (/^https?:\/\//.test(txt(x[2], 2000))) roda("INSERT OR IGNORE INTO capturas(id,usuario_id,titulo,url,texto,criado) VALUES(?,?,?,?,?,?)", int(x[0]) || null, u, txt(x[1], 200), txt(x[2], 2000), txt(x[3], 8000), /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(x[4]) ? x[4] : new Date().toISOString().slice(0, 19).replace("T", " "));
    return u;
  });
  vistos.set(email, marca); return novo;
}

/** Chamado no fim de cada ação que muda algo do visitante. Fora da nuvem não faz nada: o banco já guardou. */
export async function guardado(id: number): Promise<{ ok: true }> {
  if (!NUVEM) return { ok: true };
  const { roda, todos, um } = await import("./db");
  // O número precisa ser o mesmo em qualquer servidor, então sai do sequencial local.
  for (const t of ["buscas", "capturas"]) for (const x of todos(`SELECT id FROM ${t} WHERE usuario_id=? AND id<1000000`, id)) roda(`UPDATE ${t} SET id=? WHERE id=?`, 1_000_000 + randomInt(2 ** 46), x.id);
  const u = um("SELECT email,nome,nichos,bemvindo FROM usuarios WHERE id=?", id); if (!u) return { ok: true };
  const col = (sql: string) => todos(sql, id).map((x) => Object.values(x)) as any[];
  const e: Estado = { n: u.nome, b: u.bemvindo, ni: JSON.parse(u.nichos), q: col("SELECT oferta_id,coluna FROM quadro WHERE usuario_id=? ORDER BY ordem").map(([o, c]) => (c === "salvas" ? o : [o, c])), v: col("SELECT oferta_id,limiar,base FROM vigia WHERE usuario_id=?"), a: col("SELECT anunciante FROM vigia_anunciantes WHERE usuario_id=?").flat(), p: col("SELECT oferta_id FROM puladas WHERE usuario_id=?").flat(),
    s: col("SELECT id,nome,params,alerta,vista_ate FROM buscas WHERE usuario_id=? ORDER BY id"), f: col("SELECT tipo,ref FROM favoritos WHERE usuario_id=? ORDER BY criado"), c: col("SELECT id,titulo,url,texto,criado FROM capturas WHERE usuario_id=? ORDER BY criado DESC") };
  // Um cookie aceita cerca de 4 KB. Se passar, corta primeiro os textos longos e depois os itens mais antigos.
  let v = fechar(e);
  if (v.length > 3700) { e.c = e.c.map((x) => [x[0], x[1], x[2], x[3].slice(0, 300), x[4]]); v = fechar(e); }
  while (v.length > 3700 && (e.c.length || e.p.length || e.f.length || e.s.length || e.q.length)) { if (e.c.length) e.c.pop(); else if (e.p.length) e.p.splice(0, 20); else if (e.f.length) e.f.shift(); else if (e.s.length) e.s.shift(); else e.q.pop(); v = fechar(e); }
  (await cookies()).set(ESTADO, v, opcoes); vistos.set(u.email, hash(v)); return { ok: true };
}
