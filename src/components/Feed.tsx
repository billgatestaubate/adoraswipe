"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Player, type Criativo } from "./Player";
import { Salvar } from "./Botoes";
import { Situacao, Teor, Variacao } from "./Pecas";
import { num, rot } from "@/lib/rotulos";
import type { Resumo } from "@/lib/ofertas";
import { useT } from "./Idioma";
export function Feed({ itens }: { itens: { c: Criativo; o: Resumo }[] }) {
  const [at, setAt] = useState(0); const r = useRef<HTMLDivElement>(null); const { t, lang } = useT();
  useEffect(() => { const ob = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setAt(Number((e.target as HTMLElement).dataset.i)); }), { root: r.current, threshold: 0.6 }); r.current!.querySelectorAll(".feed-i").forEach((e) => ob.observe(e)); return () => ob.disconnect(); }, [itens]);
  return <div className="feed" ref={r} tabIndex={0} aria-label={t("Feed de criativos. Role para o próximo.", "Creative feed. Scroll for the next one.")}>{itens.map(({ c, o }, i) => <section key={c.id} className="feed-i" data-i={i}>{Math.abs(i - at) < 3 ? <Player c={c} auto={i === at} /> : <div className="player" />}
    <div className="pilha g"><div className="pilha"><Situacao status={o.status} lang={lang} /><h2>{o.nome}</h2><p className="t2 p">{o.anunciante}, {rot(o.nicho, lang)}, {o.idioma}</p><p className="t2 extra">{o.descricao}</p></div><div className="lin quebra extra"><span className="n"><b className="num-g" style={{ fontSize: 22 }}>{num(o.ads, lang)}</b> {t("anúncios", "ads")} <Variacao v={o.var7} lang={lang} /></span><Teor teor={o.teor} partes={o.partes} lang={lang} /></div><div className="lin quebra"><Salvar id={o.id} salva={o.salva} /><Link className="bt" href={`/ofertas/${o.slug}`}>{t("Ver oferta", "View offer")}</Link></div></div></section>)}</div>;
}
