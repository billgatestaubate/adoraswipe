"use client";
import { useEffect, useRef, useState } from "react";
import { XIcon } from "@phosphor-icons/react/dist/ssr";
import { FormEntrar } from "./Conta"; import { useT } from "./Idioma"; import { Logo } from "./Logo"; import { num } from "@/lib/rotulos";
export type Peca = { slug: string; nome: string; preco: string; ads: number; foto: string };
const COLUNAS = 8;
/** Tela de entrada: mural com anúncios da biblioteca. A luz segue o mouse, e clicar num anúncio escolhe para onde ir depois de entrar. */
export function Porta({ volta, livre, pecas, total }: { volta?: string; livre: boolean; pecas: Peca[]; total: number }) {
  const { t, lang } = useT(); const raiz = useRef<HTMLDivElement>(null); const [alvo, setAlvo] = useState<Peca | null>(null); const [indo, setIndo] = useState(false);
  useEffect(() => {
    const el = raiz.current; if (!el) return;
    const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let x = innerWidth * 0.2, y = innerHeight * 0.35, tx = x, ty = y, mouse = false, id = 0;
    const pinta = () => { el.style.setProperty("--x", `${x}px`); el.style.setProperty("--y", `${y}px`); el.style.setProperty("--gx", (x / innerWidth - 0.5).toFixed(3)); el.style.setProperty("--gy", (y / innerHeight - 0.5).toFixed(3)); };
    const move = (e: PointerEvent) => { mouse = e.pointerType === "mouse"; tx = e.clientX; ty = e.clientY; if (parado) { x = tx; y = ty; pinta(); } };
    // Sem mouse, a luz passeia sozinha pelo mural.
    const passo = (ms: number) => { if (!mouse) { tx = innerWidth * (0.5 + 0.42 * Math.cos(ms / 3800)); ty = innerHeight * (0.5 + 0.4 * Math.sin(ms / 2700)); } const k = mouse ? 0.14 : 0.04; x += (tx - x) * k; y += (ty - y) * k; pinta(); id = requestAnimationFrame(passo); };
    pinta(); addEventListener("pointermove", move); if (!parado) id = requestAnimationFrame(passo);
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(id); };
  }, []);
  const colunas = Array.from({ length: COLUNAS }, (_, i) => pecas.filter((_, j) => j % COLUNAS === i)).filter((c) => c.length);
  return <div className={`entrada${indo ? " indo" : ""}`} ref={raiz}>
    <div className="mural" aria-hidden="true">{colunas.map((c, i) => <div className="mural-c" key={i}><div style={{ animationDuration: `${70 + (i * 17) % 40}s`, animationDirection: i % 2 ? "reverse" : "normal" }}>
      {[0, 1, 2].flatMap((v) => c.map((p) => <button key={`${v}${p.slug}`} type="button" tabIndex={-1} className={alvo?.slug === p.slug ? "sel" : undefined} onClick={() => setAlvo(alvo?.slug === p.slug ? null : p)}>
        <img src={p.foto} alt="" loading="lazy" decoding="async" draggable={false} /><span><b className="corta">{p.nome}</b><i>{p.preco}</i><i>{num(p.ads, lang)} {t("anúncios", "ads")}</i></span></button>))}</div></div>)}</div>
    <div className="mural-veu" />
    <main className="entrada-m"><div className="entrada-logo"><Logo altura={124} /></div>
      <div className="entrada-f"><div className="entrada-t"><h1>{t("Entre e veja o que está vendendo", "Sign in and see what's selling")}</h1><p className="t2">{t(`${num(total, lang)} ofertas na biblioteca. Clique num anúncio do fundo para ir direto nele.`, `${num(total, lang)} offers in the library. Click an ad in the background to go straight to it.`)}</p></div>
        {alvo && <div className="entrada-alvo" key={alvo.slug} role="status"><img src={alvo.foto} alt="" /><div><b className="corta">{alvo.nome}</b><span className="p t2">{alvo.preco}, {num(alvo.ads, lang)} {t("anúncios", "ads")}</span></div><button type="button" aria-label={t("Tirar escolha", "Clear choice")} onClick={() => setAlvo(null)}><XIcon size={16} /></button></div>}
        <FormEntrar volta={alvo ? `/ofertas/${alvo.slug}` : volta} livre={livre} feito={() => setIndo(true)} rotulo={alvo ? t("Entrar e ver esta oferta", "Sign in and see this offer") : undefined} /></div></main>
  </div>;
}
