"use client";
import { useEffect, useRef, useState } from "react"; import { useRouter } from "next/navigation";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr";
import { COOKIE_COR, COOKIE_TEMA, TEMAS, cores, corValida, temaDe, varsDaCor } from "@/lib/temas";
import { concluirBoasVindas } from "@/lib/acoes"; import { Logo } from "./Logo"; import { useAcao, useT } from "./Idioma";
const guardar = (k: string, v: string) => { document.cookie = `${k}=${encodeURIComponent(v)}; path=/; max-age=${v ? 31536000 : 0}; samesite=lax`; };
const CORES = ["#35b3c4", "#6ea8ff", "#b58cff", "#ff6fae", "#ff7a59", "#ffb000", "#7ed957", "#fde6c0"];
/** Troca o tema na hora e guarda a escolha neste navegador. */
export function SeletorTema() {
  const { t, lang } = useT(); const [id, setId] = useState(""); const [cor, setCor] = useState("");
  useEffect(() => { const h = document.documentElement; setId(temaDe(h.dataset.tema).id); setCor(corValida(h.style.getPropertyValue("--pedra").trim())); }, []);
  const pinta = (c: string) => { const h = document.documentElement; for (const [k, v] of Object.entries(varsDaCor(c || "#000000"))) c ? h.style.setProperty(k, v) : h.style.removeProperty(k); setCor(c); guardar(COOKIE_COR, c); };
  const muda = (x: string) => { document.documentElement.dataset.tema = x; setId(x); guardar(COOKIE_TEMA, x); pinta(""); };
  return <div className="pilha g"><div className="temas" role="group" aria-label={t("Tema", "Theme")}>{TEMAS.map((x) => { const c = cores(x); const nome = lang === "en" ? x.en : x.nome; return <button key={x.id} type="button" aria-pressed={id === x.id} aria-label={nome} title={nome} onClick={() => muda(x.id)}>
      <span className="amostra" style={{ background: c.fundo, borderColor: c.linha2, borderRadius: x.reto ? 0 : 6, fontFamily: x.mono ? "Consolas, monospace" : undefined }} aria-hidden="true"><i style={{ background: c.menu }}><b style={{ background: c["pedra-fundo"] }} /><b style={{ background: c.linha2 }} /><b style={{ background: c.linha2 }} /></i><em><span style={{ color: c.tinta }}>{x.mono ? ">_ Aa" : "Aa"}</span><span className="lin" style={{ gap: 4 }}><b style={{ background: c.pedra }} /><b style={{ background: c.destaque }} /></span></em></span>
      <span className="lin entre p"><span className="corta">{nome}</span>{id === x.id && <CheckIcon size={14} weight="bold" />}</span></button>; })}</div>
    <div className="pilha"><h3>{t("Cor dos botões", "Button color")}</h3><div className="lin quebra">{CORES.map((c) => <button key={c} type="button" className="bola" style={{ background: c }} aria-label={c} aria-pressed={cor === c} onClick={() => pinta(c)} />)}<label className="lin p"><input type="color" value={cor || "#35b3c4"} onChange={(e) => pinta(e.target.value)} />{t("Outra cor", "Other color")}</label>{cor && <button type="button" className="bt peq leve" onClick={() => pinta("")}>{t("Usar a do tema", "Use the theme's")}</button>}</div></div></div>;
}
/** Primeiro acesso: como a pessoa quer ser chamada e qual tema prefere. Só some depois de concluir. */
export function BoasVindas() {
  const { t } = useT(); const r = useRouter(); const d = useRef<HTMLDialogElement>(null); const { rodar, ocupado } = useAcao(); const [passo, setPasso] = useState(1); const [nome, setNome] = useState("");
  useEffect(() => { d.current?.showModal(); }, []);
  return <dialog ref={d} className={passo === 2 ? "boas larga" : "boas"} aria-label={t("Boas-vindas", "Welcome")} onCancel={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === "Escape") e.preventDefault(); }}>
    {passo === 1 ? <form className="pilha g" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) setPasso(2); }}><Logo altura={104} /><label className="campo"><h2>{t("Como você quer ser chamado?", "What should we call you?")}</h2><input className="ent" autoFocus required maxLength={40} autoComplete="nickname" placeholder={t("Seu nome ou apelido", "Your name or nickname")} value={nome} onChange={(e) => setNome(e.target.value)} /></label><button className="bt forte grande">{t("Continuar", "Continue")}</button></form>
      : <div className="pilha g"><div className="boas-t"><Logo altura={64} /><h2>{t(`${nome.trim()}, escolha seu tema`, `${nome.trim()}, pick your theme`)}</h2><p className="t2" style={{ marginTop: 6 }}>{t("Clique para ver como fica. Dá para trocar depois na paleta do topo.", "Click to preview. You can change it later from the palette at the top.")}</p></div><SeletorTema /><div className="lin entre"><button type="button" className="bt" onClick={() => setPasso(1)}>{t("Voltar", "Back")}</button><button type="button" className="bt forte grande" disabled={ocupado} onClick={() => rodar(() => concluirBoasVindas(nome), () => r.refresh())}>{t("Começar", "Get started")}</button></div></div>}
  </dialog>;
}
