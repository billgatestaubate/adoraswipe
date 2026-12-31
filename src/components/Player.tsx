"use client";
import { useEffect, useRef, useState } from "react";
import { FileTextIcon, PauseIcon, PlayIcon, ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr";
import { Dialogo } from "./Dialogo";
import { Copiar, Favorito } from "./Botoes";
import { useT } from "./Idioma";
import Link from "next/link";

export type Criativo = { id: number; tipo: string; titulo: string; url: string; transcricao: string; nome?: string; slug?: string; classe?: string; nicho?: string; ads?: number; fav?: boolean; aberta?: boolean };

/** Vídeo real quando há arquivo. Sem arquivo, passa a transcrição como storyboard, fala por fala. */
export function Player({ c, auto }: { c: Criativo; auto?: boolean }) {
  const { t } = useT(); const falas = c.transcricao.split("\n").filter(Boolean);
  const [toca, setToca] = useState(!!auto); const [p, setP] = useState(0); const v = useRef<HTMLVideoElement>(null);
  const duras = falas.map((f) => 1300 + f.length * 48);
  const total = duras.reduce((a, b) => a + b, 0);
  const real = c.tipo === "video" && !!c.url;
  useEffect(() => { setToca(!!auto); if (real) { const e = v.current; if (auto) e?.play().catch(() => {}); else e?.pause(); } }, [auto, real]);
  useEffect(() => {
    if (!toca || real || !falas.length) return;
    let q = 0, antes = performance.now();
    const passo = (n: number) => { const d = n - antes; antes = n; setP((x) => { if (x + d >= total) { setToca(false); return total; } return x + d; }); q = requestAnimationFrame(passo); };
    q = requestAnimationFrame(passo); return () => cancelAnimationFrame(q);
  }, [toca, real, total, falas.length]);
  if (real) return <div className="player"><video ref={v} src={c.url} controls playsInline preload="metadata" muted={!!auto} loop={!!auto} /></div>;
  if (c.tipo !== "video" || !falas.length) return <div className="player"><img src={`/api/arte/${c.id}?v=3`} alt={c.titulo} style={{ objectFit: "contain" }} /></div>;
  let i = 0, ac = 0; while (i < falas.length - 1 && ac + duras[i] <= p) ac += duras[i++];
  const fim = p >= total;
  const alterna = () => { if (fim) setP(0); setToca(fim ? true : !toca); };
  return (
    <div className="player">
      <img src={`/api/arte/${c.id}?limpa&v=3`} alt="" /><p className="fala" aria-live="off"><span>{falas[i]}</span></p>
      <span className="et canto">{t("Storyboard", "Storyboard")}</span>
      <div className="ctl"><button type="button" onClick={alterna} aria-label={fim ? t("Repetir", "Replay") : toca ? t("Pausar", "Pause") : t("Tocar", "Play")}>{fim ? <ArrowCounterClockwiseIcon size={19} /> : toca ? <PauseIcon size={19} weight="fill" /> : <PlayIcon size={19} weight="fill" />}</button>
        <div className="trilha" aria-hidden="true">{falas.map((_, k) => <i key={k} style={{ "--p": k < i || fim ? 1 : k > i ? 0 : (p - ac) / duras[k] } as React.CSSProperties} />)}</div></div>
    </div>
  );
}

export function GradeCriativos({ itens, comOferta }: { itens: Criativo[]; comOferta?: boolean }) {
  const [a, setA] = useState<Criativo | null>(null); const { t } = useT();
  return <>
    <div className="cr-grade">{itens.map((c) => <article key={c.id} className="cr">
      <button type="button" className="q" onClick={() => setA(c)} aria-label={t(`Abrir criativo: ${c.titulo}`, `Open creative: ${c.titulo}`)}>
        {c.url && c.tipo === "video" ? <video src={c.url + "#t=0.5"} preload="metadata" muted /> : <img src={`/api/arte/${c.id}?v=3`} alt="" loading="lazy" />}
        {c.tipo === "video" && <span className="toca"><PlayIcon size={20} weight="fill" /></span>}</button>
      <div className="r"><div className="lin entre" style={{ alignItems: "flex-start" }}><span className="forte">{c.titulo}</span><Favorito tipo="criativo" id={String(c.id)} ligado={!!c.fav} /></div>{comOferta && c.slug && <Link className="t2 corta" href={`/ofertas/${c.slug}`} style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>{c.nome}</Link>}</div></article>)}</div>
    <Dialogo aberto={!!a} fechar={() => setA(null)} titulo={a?.titulo ?? ""} larga>
      {a && <div className="grade2" style={{ alignItems: "start" }}><Player key={a.id} c={a} /><div className="pilha">{a.transcricao ? <><div className="lin entre"><h3>{t("Transcrição", "Transcript")}</h3><Copiar texto={a.transcricao} rotulo={t("Copiar", "Copy")} /></div><p className="copy">{a.transcricao}</p></> : <p className="t2">{a.tipo === "imagem" ? t("Criativo de imagem, sem fala.", "Image creative, no speech.") : t("Este vídeo ainda não foi transcrito.", "This video hasn't been transcribed yet.")}</p>}
        <div className="lin quebra"><a className="bt" href={a.url || `/api/arte/${a.id}?v=3`} download={a.url.startsWith("http") ? undefined : `criativo-${a.id}${a.url ? a.url.slice(a.url.lastIndexOf(".")) : ".svg"}`} target={a.url.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{t("Baixar", "Download")}</a>{comOferta && a.slug && <Link className="bt" href={`/ofertas/${a.slug}`}>{t("Abrir oferta", "Open offer")}</Link>}</div></div></div>}
    </Dialogo></>;
}

/** Tela grande do dossiê, com miniaturas e transcrição. */
export function Visor({ itens }: { itens: Criativo[] }) {
  const { t } = useT(); const [i, setI] = useState(0); const [f, setF] = useState(""); const c = itens[i]; if (!c) return null; const nv = itens.filter((x) => x.tipo === "video").length;
  const muda = (x: string) => { setF(x); if (x && c.tipo !== x) setI(itens.findIndex((y) => y.tipo === x)); };
  return <>{nv > 0 && nv < itens.length && <div className="pils" style={{ padding: "10px 12px" }}>{([["", t("Todos", "All"), itens.length], ["video", t("Vídeos", "Videos"), nv], ["imagem", t("Imagens", "Images"), itens.length - nv]] as const).map(([v, l, n]) => <button key={v} type="button" className="pil" aria-pressed={f === v} onClick={() => muda(v)}>{l}&nbsp;<i className="n t2" style={{ fontStyle: "normal" }}>{n}</i></button>)}</div>}<Player key={c.id} c={c} />{itens.length > 1 && <div className="minis">{itens.map((x, k) => (!f || x.tipo === f) && <button key={x.id} type="button" aria-pressed={k === i} aria-label={t(`Ver criativo: ${x.titulo}`, `View creative: ${x.titulo}`)} onClick={() => setI(k)}><img src={`/api/arte/${x.id}?v=3`} alt="" loading="lazy" />{x.tipo === "video" && <span className="mini-v"><PlayIcon size={13} weight="fill" /></span>}</button>)}</div>}
    <div className="dentro"><div className="lin entre"><b>{c.titulo}</b><Favorito key={c.id} tipo="criativo" id={String(c.id)} ligado={!!c.fav} /></div>{c.transcricao ? <details open><summary className="lin entre" style={{ cursor: "pointer" }}><span className="forte p">{t("Transcrição", "Transcript")}</span><Copiar texto={c.transcricao} rotulo={t("Copiar", "Copy")} /></summary><p className="copy p t2" style={{ marginTop: 10, maxHeight: 260, overflow: "auto" }}>{c.transcricao}</p></details> : <p className="p t2">{c.tipo === "imagem" ? t("Criativo de imagem, sem fala.", "Image creative, no speech.") : t("Este vídeo ainda não foi transcrito.", "This video hasn't been transcribed yet.")}</p>}</div></>;
}
