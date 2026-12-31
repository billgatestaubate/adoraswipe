"use server";
import { revalidatePath } from "next/cache";
import { usuarioAtual } from "./auth";
import { roda } from "./db";
import { agenteRodando, configAgente, estadoAgente, rodarAgente, salvarConfig } from "./minerador";
import type { Res } from "./acoes";

const admin = async () => (await usuarioAtual())?.papel === "admin";
const negado = { ok: false as const, erro: "Só administradores podem fazer isso." };
const S = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const inteiro = (v: unknown, a: number, b: number, p: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : p; };
const pronto = () => { revalidatePath("/admin/agente"); return { ok: true as const }; };

export async function iniciarAgente(): Promise<Res> {
  if (!(await admin())) return negado;
  if (agenteRodando()) return { ok: false, erro: "O agente já está rodando." };
  const e = estadoAgente();
  if (e.pausaAte && e.pausaAte > new Date().toISOString()) return { ok: false, erro: "O agente está em pausa porque a Meta bloqueou a leitura. Espere o fim da pausa." };
  void rodarAgente(); // leva alguns minutos; a tela acompanha pelo estado
  return pronto();
}
export async function mudarAgente(d: { ligado?: boolean; minAds?: number; intervalo?: number; videos?: boolean; soLow?: boolean }): Promise<Res> {
  if (!(await admin())) return negado;
  const c = configAgente();
  salvarConfig({ ligado: typeof d.ligado === "boolean" ? d.ligado : c.ligado, soLow: typeof d.soLow === "boolean" ? d.soLow : c.soLow, videos: typeof d.videos === "boolean" ? d.videos : c.videos, minAds: inteiro(d.minAds ?? c.minAds, 1, 1000, c.minAds), intervalo: inteiro(d.intervalo ?? c.intervalo, 15, 1440, c.intervalo) });
  return pronto();
}
export async function adicionarTermos(d: { termos: string; pais: string; nicho: string; etiqueta: string }): Promise<Res<{ n: number }>> {
  if (!(await admin())) return negado;
  const pais = /^[A-Z]{2}$/.test(S(d.pais, 2).toUpperCase()) ? S(d.pais, 2).toUpperCase() : "BR"; let n = 0;
  for (const t of S(d.termos, 10000).split(/[\n;]/).map((x) => x.trim().slice(0, 100)).filter(Boolean).slice(0, 300)) n += roda("INSERT OR IGNORE INTO agente_termos(termo,pais,nicho,etiqueta) VALUES(?,?,?,?)", t, pais, S(d.nicho, 60), S(d.etiqueta, 60)).n;
  return n ? { ...pronto(), n } : { ok: false, erro: "Nenhum termo novo: escreva um por linha. Os repetidos são ignorados." };
}
export async function mudarTermo(id: number, ativo: boolean): Promise<Res> { if (!(await admin())) return negado; roda("UPDATE agente_termos SET ativo=? WHERE id=?", ativo ? 1 : 0, Number(id)); return pronto(); }
export async function excluirTermo(id: number): Promise<Res> { if (!(await admin())) return negado; roda("DELETE FROM agente_termos WHERE id=?", Number(id)); return pronto(); }
