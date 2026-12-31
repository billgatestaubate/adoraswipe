import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { roda, um } from "./db";
import { contaDaVisita, encerrarVisita, iniciarVisita, NUVEM } from "./nuvem";
import { CREDITOS, siteUrl, type Plano } from "./marca";

const scrypt = promisify(_scrypt) as (s: string, salt: Buffer, n: number) => Promise<Buffer>;
const COOKIE = "garimpo_sessao";
export const resumo = (t: string) => createHash("sha256").update(t).digest("hex");

export async function gerarSenha(senha: string) {
  const sal = randomBytes(16);
  return `${sal.toString("hex")}:${(await scrypt(senha, sal, 64)).toString("hex")}`;
}
export async function conferirSenha(senha: string, guardada: string | null) {
  // Sempre calcula, mesmo sem usuário, para o tempo de resposta não revelar quem tem conta.
  const [sal, h] = (guardada || `${"0".repeat(32)}:${"0".repeat(128)}`).split(":");
  const calc = await scrypt(senha, Buffer.from(sal, "hex"), 64);
  return timingSafeEqual(calc, Buffer.from(h, "hex")) && !!guardada;
}

export type Usuario = {
  id: number; email: string; nome: string; papel: "membro" | "admin"; plano: Plano; ciclo: string | null; plano_ate: string | null;
  stripe_cliente: string | null; nichos: string[]; creditos_usados: number; creditos_mes: string | null; avisos_email: number; temSenha: boolean; bemvindo: boolean; criado: string;
};

/** Conta usada quando ACESSO_LIVRE=1. Não tem senha, então deixa de existir como acesso ao desligar a chave. */
export const VISITANTE = "visitante@local";
/** Entrar sem senha: no próprio computador, ou na versão de teste da nuvem, onde o visitante não é administrador. */
export const acessoLivre = async () => NUVEM || process.env.ACESSO_LIVRE === "1" && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test((await headers()).get("host") ?? "");
/** Com o acesso livre, a tela de login aceita qualquer coisa e abre a conta de visitante. */
export async function entrarComoVisitante() {
  if (NUVEM) return iniciarVisita();
  roda("INSERT OR IGNORE INTO usuarios(email,nome,papel,avisos_email) VALUES(?,'Visitante','admin',0)", VISITANTE);
  const { id } = um("SELECT id FROM usuarios WHERE email=?", VISITANTE);
  await abrirSessao(id);
}

export const usuarioAtual = cache(async (): Promise<Usuario | null> => {
  const t = NUVEM ? "" : (await cookies()).get(COOKIE)?.value; const visita = NUVEM ? await contaDaVisita() : null;
  const u = visita ? um("SELECT * FROM usuarios WHERE id=?", visita) : t && um(`SELECT u.* FROM sessoes s JOIN usuarios u ON u.id=s.usuario_id WHERE s.token=? AND s.expira>datetime('now')`, resumo(t));
  // A sessão de visitante só vale enquanto o acesso livre estiver ligado e neste computador.
  if (!u || (u.email === VISITANTE && !(await acessoLivre()))) return null;
  const vencido = u.plano !== "gratis" && u.plano_ate && u.plano_ate < new Date().toISOString();
  return {
    id: u.id, email: u.email, nome: u.nome, papel: u.papel, plano: vencido ? "gratis" : u.plano, ciclo: u.ciclo, plano_ate: u.plano_ate, stripe_cliente: u.stripe_cliente,
    nichos: JSON.parse(u.nichos), creditos_usados: u.creditos_mes === mesAtual() ? u.creditos_usados : 0, creditos_mes: u.creditos_mes, avisos_email: u.avisos_email, temSenha: !!u.senha, bemvindo: !!u.bemvindo, criado: u.criado,
  };
});
export const mesAtual = () => new Date().toISOString().slice(0, 7);
export const pago = (u: Usuario | null) => !!u && (u.papel === "admin" || u.plano !== "gratis");
export const ehPro = (u: Usuario | null) => !!u && (u.papel === "admin" || u.plano === "pro");
export const creditosTotais = (u: Usuario) => (u.papel === "admin" ? CREDITOS.pro : CREDITOS[u.plano]);

export async function exigirLogin(volta = "/hoje") {
  const u = await usuarioAtual();
  if (!u) redirect(`/entrar?volta=${encodeURIComponent(volta)}`);
  return u;
}
export async function exigirAdmin() {
  const u = await usuarioAtual();
  if (!u) redirect("/entrar?volta=/admin");
  if (u.papel !== "admin") redirect("/hoje");
  return u;
}

export async function abrirSessao(usuarioId: number) {
  const t = randomBytes(32).toString("base64url");
  roda("DELETE FROM sessoes WHERE expira<=datetime('now')");
  roda("INSERT INTO sessoes VALUES(?,?,datetime('now','+30 days'))", resumo(t), usuarioId);
  (await cookies()).set(COOKIE, t, { httpOnly: true, sameSite: "lax", secure: siteUrl().startsWith("https"), path: "/", maxAge: 30 * 86400 });
}
export async function fecharSessao() {
  if (NUVEM) return encerrarVisita();
  const c = await cookies();
  const t = c.get(COOKIE)?.value;
  if (t) roda("DELETE FROM sessoes WHERE token=?", resumo(t));
  c.delete(COOKIE);
}

/** Link de uso único para entrar ou trocar a senha. */
export function criarLink(usuarioId: number, tipo: "entrar" | "senha") {
  const t = randomBytes(32).toString("base64url");
  roda("DELETE FROM links WHERE usuario_id=? AND tipo=?", usuarioId, tipo);
  roda(`INSERT INTO links VALUES(?,?,?,datetime('now','${tipo === "entrar" ? "+20 minutes" : "+60 minutes"}'))`, resumo(t), usuarioId, tipo);
  return `${siteUrl()}/${tipo === "entrar" ? "entrar/link" : "definir-senha"}?t=${t}`;
}
export function usarLink(t: string, tipo: "entrar" | "senha"): number | null {
  const l = um("DELETE FROM links WHERE token=? AND tipo=? AND expira>datetime('now') RETURNING usuario_id", resumo(t), tipo);
  return l?.usuario_id ?? null;
}

/** Devolve false quando a chave passou do limite na janela. */
export function dentroDoLimite(chave: string, max: number, minutos: number) {
  const agora = Date.now();
  roda("DELETE FROM tentativas WHERE quando<?", agora - 86400000);
  if (um("SELECT count(*) n FROM tentativas WHERE chave=? AND quando>?", chave, agora - minutos * 60000).n >= max) return false;
  roda("INSERT INTO tentativas VALUES(?,?)", chave, agora);
  return true;
}
export async function ip() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
}
