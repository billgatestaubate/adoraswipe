"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { dataCurta, num } from "@/lib/rotulos";
import { useT } from "./Idioma";
import { useLargura } from "./useLargura";

function teto(n: number) { const e = 10 ** Math.floor(Math.log10(Math.max(n, 1))); return ([1, 2, 4, 5, 8, 10].find((x) => x * e >= n) ?? 10) * e; }

export function Evolucao({ dados }: { dados: { dia: string; ads: number }[] }) {
  const { t, lang } = useT(); const [faixa, setFaixa] = useState(30); const [r, w] = useLargura(700); const [i, setI] = useState<number | null>(null); const [tabela, setTabela] = useState(false);
  const ini = dados.length ? new Date(Date.parse(dados.at(-1)!.dia) - faixa * 86400000).toISOString().slice(0, 10) : "";
  const d = dados.filter((x) => x.dia >= ini);
  const H = 250, L = 46, B = 26, T = 10, R = 10;
  const max = teto(Math.max(...d.map((x) => x.ads), 4));
  // Eixo por data real: se faltou coleta em um dia, o espaço aparece.
  const t0 = Date.parse(d[0]?.dia ?? ini), t1 = Date.parse(d.at(-1)?.dia ?? ini);
  const x = (k: number) => L + ((Date.parse(d[k].dia) - t0) / Math.max(1, t1 - t0)) * (w - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const linha = d.map((p, k) => `${x(k).toFixed(1)} ${y(p.ads).toFixed(1)}`).join("L");
  const marcas = d.length > 1 ? [...new Set(Array.from({ length: Math.min(6, Math.floor(w / 110)) }, (_, k, a = Math.min(6, Math.floor(w / 110))) => Math.round((k / (a - 1)) * (d.length - 1))))] : [];
  return (
    <section className="solto">
      <div className="tira"><h2>{t("Evolução de anúncios", "Ad history")}</h2>
        <div className="lin"><button className="bt leve peq" onClick={() => setTabela(!tabela)}>{tabela ? t("Ver gráfico", "Show chart") : t("Ver tabela", "Show table")}</button><div className="segm">{[7, 30, 9999].map((f) => <button key={f} aria-pressed={faixa === f} onClick={() => setFaixa(f)}>{f === 9999 ? t("Tudo", "All") : `${f}d`}</button>)}</div></div></div>
      <div ref={r}>
        {d.length < 2 ? <p className="t2" style={{ padding: "50px 0", textAlign: "center" }}>{t("O gráfico aparece a partir da segunda coleta.", "The chart appears after the second reading.")}</p> : tabela ? (
          <div className="rola" style={{ maxHeight: H, overflow: "auto" }}><table className="tab"><thead><tr><th>{t("Dia", "Day")}</th><th className="d">{t("Anúncios", "Ads")}</th></tr></thead><tbody>{[...d].reverse().map((p) => <tr key={p.dia}><td>{dataCurta(p.dia, lang)}</td><td className="d n">{num(p.ads, lang)}</td></tr>)}</tbody></table></div>
        ) : (
          <div className="mapa">
            <svg width={w} height={H} role="img" aria-label={t(`De ${d[0].ads} para ${d.at(-1)!.ads} anúncios`, `From ${d[0].ads} to ${d.at(-1)!.ads} ads`)} onPointerLeave={() => setI(null)}
              onPointerMove={(e) => { const px = e.clientX - e.currentTarget.getBoundingClientRect().left; let m = 0; d.forEach((_, k) => { if (Math.abs(x(k) - px) < Math.abs(x(m) - px)) m = k; }); setI(m); }}>
              {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={w - R} y1={y(max * f)} y2={y(max * f)} stroke="var(--linha)" /><text x={L - 8} y={y(max * f) + 4} textAnchor="end" fontSize="12" fill="var(--tinta3)">{num(max * f, lang)}</text></g>)}
              {marcas.map((k, a) => <text key={k} x={x(k)} y={H - 6} fontSize="12" fill="var(--tinta3)" textAnchor={a === 0 ? "start" : a === marcas.length - 1 ? "end" : "middle"}>{dataCurta(d[k].dia, lang)}</text>)}
              <path d={`M${linha}L${x(d.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="var(--g1)" opacity=".06" /><path d={`M${linha}`} fill="none" stroke="var(--g1)" strokeWidth="2" strokeLinejoin="round" />
              {i !== null && d[i] && <><line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="var(--linha2)" /><circle cx={x(i)} cy={y(d[i].ads)} r="5" fill="var(--g1)" stroke="var(--mesa)" strokeWidth="2" /></>}
            </svg>
            {i !== null && d[i] && <div className="dica" style={{ left: Math.min(x(i) + 12, w - 130), top: 8 }}><b className="n">{num(d[i].ads, lang)}</b> {t("anúncios", "ads")}<br /><span className="t2">{dataCurta(d[i].dia, lang)}</span></div>}
          </div>)}
      </div>
    </section>
  );
}
export function Meses({ dados, ativo, ano }: { dados: { white: number; black: number }[]; ativo: number; ano: number }) {
  const { t, lang } = useT(); const nav = useRouter(); const [r, w] = useLargura(800); const [h, setH] = useState<number | null>(null);
  const H = 210, B = 28, T = 24; const max = Math.max(4, ...dados.map((d) => d.white + d.black)); const p = w / 12, lb = Math.min(46, p * 0.62);
  const nome = (m: number) => new Date(Date.UTC(ano, m, 15)).toLocaleDateString(lang === "en" ? "en-US" : "pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "");
  return (
    <div className="mapa" ref={r}><svg width={w} height={H} role="group" aria-label={t("Ofertas que entraram em cada mês", "Offers added each month")}>
      <line x1="0" x2={w} y1={H - B} y2={H - B} stroke="var(--linha2)" />
      {dados.map((d, m) => { const tot = d.white + d.black; const alt = (v: number) => (v / max) * (H - B - T); const cx = p * m + (p - lb) / 2; const hw = alt(d.white), hb = alt(d.black); return (
        <a key={m} href={`/safras?ano=${ano}&mes=${m + 1}`} aria-label={`${nome(m)}: ${tot}`} onClick={(e) => { e.preventDefault(); nav.push(`/safras?ano=${ano}&mes=${m + 1}`, { scroll: false }); }} onPointerEnter={() => setH(m)} onPointerLeave={() => setH(null)}>
          <rect x={p * m} y="0" width={p} height={H} fill={h === m ? "#ffffff07" : "transparent"} />
          {hw > 0 && <rect x={cx} y={H - B - hw} width={lb} height={hw} rx={hb ? 0 : 2} fill="#ededed" />}{hb > 0 && <rect x={cx} y={H - B - hw - hb - (hw ? 2 : 0)} width={lb} height={hb} rx="2" fill="#7a7a7a" />}
          {tot > 0 && <text x={p * m + p / 2} y={H - B - hw - hb - 9} fontSize="13" fontWeight="600" fill="var(--tinta)" textAnchor="middle">{tot}</text>}
          <text x={p * m + p / 2} y={H - 8} fontSize="12.5" fontWeight={m === ativo ? 700 : 400} fill={m === ativo ? "var(--pedra)" : "var(--tinta3)"} textAnchor="middle">{nome(m)}</text></a>); })}
    </svg>{h !== null && <div className="dica" style={{ left: Math.min(p * h + p / 2 + 10, w - 130), top: 0 }}>White: <b className="n">{dados[h].white}</b><br />Black: <b className="n">{dados[h].black}</b></div>}
    <div className="lin pp t2" style={{ gap: 16, marginTop: 8 }}><span className="lin" style={{ gap: 6 }}><i style={{ width: 11, height: 11, borderRadius: 3, background: "#ededed" }} />White</span><span className="lin" style={{ gap: 6 }}><i style={{ width: 11, height: 11, borderRadius: 3, background: "#7a7a7a" }} />Black</span></div></div>
  );
}
