import type { Lang } from "@/lib/i18n";
import type { Partes } from "@/lib/metricas";
import { STATUS, pct, num } from "@/lib/rotulos";
import { ImageIcon, LockSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

export function Spark({ pontos, w = 74, h = 26, area }: { pontos: number[]; w?: number; h?: number; area?: boolean }) {
  if (pontos.length < 2) return <span className="t3 pp" aria-hidden="true">—</span>;
  const min = Math.min(...pontos), max = Math.max(...pontos), f = max - min || 1;
  // Oscilação pequena aparece pequena: a escala nunca amplia menos de 10% do valor.
  const esc = Math.max(f, max * 0.1); const base = (max + min) / 2 - esc / 2;
  const xy = pontos.map((p, i) => [2 + (i / (pontos.length - 1)) * (w - 7), h - 4 - ((p - base) / esc) * (h - 8)]);
  const cor = "var(--tinta2)";
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">{area && <path d={"M" + xy.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L") + `L${xy.at(-1)![0]} ${h}L2 ${h}Z`} fill={cor} opacity=".07" />}<path d={"M" + xy.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")} fill="none" stroke={cor} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" /><circle cx={xy.at(-1)![0]} cy={xy.at(-1)![1]} r="2.600" fill={cor} /></svg>;
}
export function Teor({ teor, partes, lang, barra = true }: { teor: number; partes: Partes; lang: Lang; barra?: boolean }) {
  const en = lang === "en";
  const tit = en ? `Strength ${teor}/100: volume ${partes.volume}, growth ${partes.crescimento}, consistency ${partes.constancia}, time live ${partes.tempo}` : `Força ${teor}/100: volume ${partes.volume}, crescimento ${partes.crescimento}, constância ${partes.constancia}, tempo no ar ${partes.tempo}`;
  return <span className={`teor ${barra ? "" : "so"}`} title={tit}><b className="n">{teor}</b>{barra && <span className="teor-b" aria-hidden="true"><i className="g1" style={{ width: `${teor}%` }} /></span>}</span>;
}
export function Situacao({ status, lang }: { status: keyof typeof STATUS; lang: Lang }) {
  return <span className={`st ${status}`}>{STATUS[status][lang]}</span>;
}
export const Classe = ({ classe }: { classe: string }) => <span className={`et ${classe}`}>{classe === "black" ? "Black" : "White"}</span>;
export const Variacao = ({ v, lang }: { v: number | null; lang: Lang }) => <span className={`n ${v === null || Math.abs(v) < 0.005 ? "t2" : v > 0 ? "sobe" : "cai"}`} title={v === null ? (lang === "en" ? "Less than 7 days of data" : "Menos de 7 dias de dados") : undefined}>{pct(v, lang)}</span>;
/** Imagem da oferta sem o texto do anúncio, para miniatura e card. Sem imagem, mostra um ícone. */
export const Arte = ({ id }: { id: number | null }) => id ? <img src={`/api/arte/${id}?limpa&v=3`} alt="" loading="lazy" /> : <span className="sem-arte"><ImageIcon size="40%" weight="light" /></span>;
export const Capa = ({ id, tam = 46 }: { id: number | null; tam?: number }) => <span className="capa" style={{ width: tam, height: tam }}><Arte id={id} /></span>;
export const Ads = ({ n, lang }: { n: number; lang: Lang }) => <>{num(n, lang)}</>;
export function Trava({ lang, pro, texto }: { lang: Lang; pro?: boolean; texto: string }) {
  const en = lang === "en";
  return <div className="vazio"><LockSimpleIcon size={30} /><h2>{pro ? (en ? "Part of the Pro plan" : "Faz parte do plano Pro") : en ? "Part of the paid plans" : "Faz parte dos planos pagos"}</h2><p>{texto}</p><Link className="bt forte" href="/planos">{en ? "See plans" : "Ver planos"}</Link></div>;
}
