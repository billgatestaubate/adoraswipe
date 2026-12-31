"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AppWindowIcon, BellIcon, BinocularsIcon, CalendarDotsIcon, ChatCircleTextIcon, DeviceMobileIcon, FlowArrowIcon, KanbanIcon, BookmarksSimpleIcon, CardsIcon, CaretLeftIcon, CaretRightIcon, FlameIcon, GearSixIcon, ImagesIcon, ListIcon, LockSimpleIcon, MagnifyingGlassIcon, PaletteIcon, PlayIcon, PuzzlePieceIcon, ShieldCheckIcon, SignInIcon, SignOutIcon, SquaresFourIcon, TagIcon, TrendUpIcon, HouseIcon } from "@phosphor-icons/react/dist/ssr";
import { sair, trocarIdioma } from "@/lib/acoes";
import { rot, num } from "@/lib/rotulos";
import { Capa } from "./Pecas"; import { Logo, Marca } from "./Logo";
import { Dialogo } from "./Dialogo";
import { FormEntrar, Planos } from "./Conta";
import { useT } from "./Idioma"; import { BoasVindas, SeletorTema } from "./Temas";

type Item = { h: string; pt: string; en: string; I: typeof PlayIcon};
const GRUPOS: { pt: string; en: string; itens: Item[] }[] = [
  { pt: "", en: "", itens: [{ h: "/hoje", pt: "Início", en: "Home", I: HouseIcon }, { h: "/tendencias", pt: "Em alta", en: "Trending", I: TrendUpIcon }, { h: "/feed", pt: "Assistir", en: "Watch", I: PlayIcon }] },
  { pt: "Explorar", en: "Explore", itens: [
    { h: "/ofertas?ticket=low", pt: "Low ticket", en: "Low ticket", I: TagIcon }, { h: "/ofertas", pt: "Ofertas", en: "Offers", I: SquaresFourIcon }, { h: "/ofertas?classe=white", pt: "White", en: "White", I: ShieldCheckIcon }, { h: "/ofertas?classe=black", pt: "Black", en: "Black", I: FlameIcon },
    { h: "/criativos", pt: "Anúncios", en: "Ads", I: ImagesIcon }, { h: "/funis", pt: "Funis", en: "Funnels", I: FlowArrowIcon }, { h: "/apps", pt: "Aplicativos", en: "Apps", I: DeviceMobileIcon }, { h: "/saas", pt: "SaaS", en: "SaaS", I: AppWindowIcon }, { h: "/safras", pt: "Calendário", en: "Calendar", I: CalendarDotsIcon }] },
  { pt: "Meu trabalho", en: "My work", itens: [{ h: "/peneira", pt: "Triagem", en: "Triage", I: CardsIcon }, { h: "/quadro", pt: "Bancada", en: "Workbench", I: KanbanIcon }, { h: "/assistente", pt: "Adora IA", en: "Adora AI", I: ChatCircleTextIcon }, { h: "/vigia", pt: "Monitor", en: "Monitor", I: BinocularsIcon }, { h: "/buscas", pt: "Minhas buscas", en: "My searches", I: BookmarksSimpleIcon }, { h: "/capturas", pt: "Recortes", en: "Clips", I: PuzzlePieceIcon }] },
];
const TODOS: Item[] = GRUPOS.flatMap((g) => g.itens);
const BARRA = ["/hoje", "/ofertas?ticket=low", "/feed", "/criativos", "/peneira"];

export function Casca({ usuario, alertas, marca, demo, children }: { usuario: { nome: string; novo: boolean; admin: boolean; plano: string; pro: boolean } | null; alertas: number; marca: string; demo: boolean; children: ReactNode }) {
  const p = usePathname(); const sp = useSearchParams(); const { t, lang } = useT(); const r = useRouter(); const classe = sp.get("classe"), low = sp.get("ticket") === "low";
  const [min, setMin] = useState(false); const [ab, setAb] = useState(false); const [paleta, setPaleta] = useState(false); const [janela, setJanela] = useState<"" | "entrar" | "planos" | "tema">(""); const [tecla, setTecla] = useState("Ctrl K");
  const ativo = (h: string) => { const [c, q] = h.split("?"); if (c === "/ofertas") return p === "/ofertas" ? (q === "ticket=low" ? low : !low && (q ? q === `classe=${classe}` : !classe)) : !q && p.startsWith("/ofertas/"); return p === c || p.startsWith(c + "/"); };
  useEffect(() => { document.body.classList.add("com-barra"); setMin(localStorage.getItem("menu") === "min"); if (/Mac|iPhone|iPad/.test(navigator.userAgent)) setTecla("⌘ K"); return () => document.body.classList.remove("com-barra"); }, []);
  useEffect(() => { setAb(false); setPaleta(false); setJanela(""); }, [p, sp]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPaleta(true); } if (e.key === "Escape") setAb(false); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  const link = (i: Item) => <Link key={i.h} href={i.h} title={min ? t(i.pt, i.en) : undefined} aria-label={min ? t(i.pt, i.en) : undefined} aria-current={ativo(i.h) ? "page" : undefined}><i.I size={19} weight={ativo(i.h) ? "fill" : "regular"} /><span className="rot">{t(i.pt, i.en)}</span></Link>;
  return (
    <div className={`casca ${min ? "min" : ""} ${ab ? "aberto" : ""}`}>
      <div className="veu" onClick={() => setAb(false)} />
      <aside className="lateral">
        <div className="cabeca"><Link href="/hoje" className="logo" aria-label={marca}><Logo altura={48} /><Marca size={42} /></Link></div>
        <button className="recolhe" onClick={() => { const n = !min; setMin(n); localStorage.setItem("menu", n ? "min" : ""); }} aria-label={min ? t("Abrir menu", "Expand menu") : t("Recolher menu", "Collapse menu")}>{min ? <CaretRightIcon size={13} /> : <CaretLeftIcon size={13} />}</button>
        <nav aria-label={t("Menu principal", "Main menu")}>{GRUPOS.map((g) => [g.pt && <h2 key={g.pt}>{t(g.pt, g.en)}</h2>, ...g.itens.map((i) => link(i))])}</nav>
        <div className="pe">{usuario ? <>
          {usuario.admin && <Link href="/admin" title={t("Administração", "Admin")}><GearSixIcon size={19} /><span className="rot">{t("Administração", "Admin")}</span></Link>}
          <Link href="/conta" title={usuario.nome}><span className="avatar" style={{ width: 26, height: 26, fontSize: 12, flex: "none" }}>{usuario.nome[0]?.toUpperCase()}</span><span className="rot corta">{usuario.nome}</span></Link>
          <button onClick={async () => { await sair(); r.push("/entrar"); r.refresh(); }} title={t("Sair", "Sign out")}><SignOutIcon size={19} /><span className="rot">{t("Sair", "Sign out")}</span></button></>
          : <button onClick={() => { setAb(false); setJanela("entrar"); }}><SignInIcon size={19} /><span className="rot">{t("Entrar", "Sign in")}</span></button>}</div>
      </aside>
      <div className="corpo">
        <header className="barra">
          <button className="bt quad leve hamb" onClick={() => setAb(true)} aria-label={t("Abrir menu", "Open menu")}><ListIcon size={22} /></button>
          <Link href="/hoje" className="logo hamb" aria-label={marca}><Logo altura={40} /></Link>
          <div id="na-barra" className="cresce some-m" style={{ minWidth: 0 }} />
          <button className="procura" onClick={() => setPaleta(true)} aria-label={t("Buscar oferta, nicho ou domínio", "Search offer, niche or domain")}><MagnifyingGlassIcon size={17} /><span className="cresce corta">{t("Buscar oferta, nicho ou domínio", "Search offer, niche or domain")}</span><kbd>{tecla}</kbd></button>
          <button className="bt quad" onClick={() => setJanela("tema")} aria-label={t("Mudar tema", "Change theme")} title={t("Mudar tema", "Change theme")}><PaletteIcon size={18} /></button>
          <button className="bt quad some-m" onClick={() => trocarIdioma(lang === "pt" ? "en" : "pt")} aria-label={lang === "pt" ? "Switch to English" : "Mudar para português"}>{lang.toUpperCase()}</button>
          {usuario ? <><Link href="/alertas" className="sino bt quad" aria-label={t(`Alertas: ${alertas} novos`, `Alerts: ${alertas} new`)}><BellIcon size={18} />{alertas > 0 && <b className="n">{alertas > 99 ? "99+" : alertas}</b>}</Link><Link href="/planos" className="bt ligado some-m">{usuario.plano}</Link></>
            : <><button className="bt some-m" onClick={() => setJanela("entrar")}>{t("Entrar", "Sign in")}</button><button className="bt forte" onClick={() => setJanela("planos")}>{t("Assinar", "Subscribe")}</button></>}
        </header>
        <main>{children}</main>
        <footer className="rodape"><span>{marca}</span><Link href="/planos">{t("Planos", "Plans")}</Link><Link href="/termos">{t("Termos", "Terms")}</Link><Link href="/privacidade">{t("Privacidade", "Privacy")}</Link><button className="link" onClick={() => trocarIdioma(lang === "pt" ? "en" : "pt")}>{lang === "pt" ? "English" : "Português"}</button></footer>
      </div>
      <nav className="barra-m" aria-label={t("Atalhos", "Shortcuts")}>{BARRA.map((h) => { const i = TODOS.find((x) => x.h === h)!; const a = ativo(h); return <Link key={h} href={h} aria-current={a ? "page" : undefined}><i.I size={21} weight={a ? "fill" : "regular"} />{t(i.pt, i.en)}</Link>; })}</nav>
      {usuario?.novo && <BoasVindas />}
      {paleta && <Paleta fechar={() => setPaleta(false)} />}
      <Dialogo aberto={janela === "entrar"} fechar={() => setJanela("")} titulo={t("Entre na sua conta", "Sign in to your account")}><FormEntrar volta={p + (sp.size ? `?${sp}` : "")} feito={() => setJanela("")} /></Dialogo>
      <Dialogo larga aberto={janela === "tema"} fechar={() => setJanela("")} titulo={t("Deixe do seu jeito", "Make it yours")}><SeletorTema /></Dialogo>
      <Dialogo larga aberto={janela === "planos"} fechar={() => setJanela("")} titulo={t("Escolha seu plano", "Choose your plan")}><Planos atual="" logado={!!usuario} demo={demo} /></Dialogo>
    </div>
  );
}

function Paleta({ fechar }: { fechar: () => void }) {
  const d = useRef<HTMLDialogElement>(null); const r = useRouter(); const { t, lang } = useT();
  const [q, setQ] = useState(""); const [res, setRes] = useState<any[]>([]); const [i, setI] = useState(0);
  useEffect(() => { d.current?.showModal(); }, []);
  useEffect(() => {
    const a = new AbortController();
    const e = setTimeout(() => fetch(`/api/paleta?q=${encodeURIComponent(q)}`, { signal: a.signal }).then((x) => x.json()).then((x) => { setRes(x); setI(0); }).catch(() => {}), 120);
    return () => { clearTimeout(e); a.abort(); };
  }, [q]);
  const telas = TODOS.filter((x) => q && t(x.pt, x.en).toLowerCase().includes(q.toLowerCase())).slice(0, 3);
  const itens = [...telas.map((x) => ({ h: x.h, k: x.h, c: <><x.I size={18} />{t("Ir para", "Go to")} {t(x.pt, x.en)}</> })),
    ...res.map((o) => ({ h: `/ofertas/${o.slug}`, k: o.slug, c: <><Capa id={o.capa} tam={36} /><span className="cresce corta"><span className="forte">{o.nome}</span><br /><span className="t3 p">{o.anunciante}, {rot(o.nicho, lang)}</span></span><span className="n p t2">{num(o.ads, lang)} {t("anúncios", "ads")}</span>{!o.aberta && <LockSimpleIcon size={15} />}</> })),
    ...(q ? [{ h: `/ofertas?q=${encodeURIComponent(q)}`, k: "todos", c: <><MagnifyingGlassIcon size={18} />{t(`Ver tudo sobre "${q}" em Ofertas`, `See everything for "${q}" in Offers`)}</> }] : [])];
  const ir = (h: string) => { fechar(); r.push(h); };
  return (
    <dialog ref={d} className="paleta" onClose={fechar} onClick={(e) => { if (e.target === d.current) fechar(); }} aria-label={t("Buscar", "Search")}>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Nome, anunciante, nicho ou trecho da copy", "Name, advertiser, niche or copy excerpt")} role="combobox" aria-expanded="true" aria-controls="paleta-l" aria-activedescendant={`pal-${i}`}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(itens.length - 1, x + 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } if (e.key === "Enter" && itens[i]) ir(itens[i].h); }} />
      <ul id="paleta-l" role="listbox">{itens.map((x, k) => <li key={x.k} id={`pal-${k}`} role="option" aria-selected={k === i} onMouseMove={() => setI(k)}><a href={x.h} onClick={(e) => { e.preventDefault(); ir(x.h); }}>{x.c}</a></li>)}</ul>
    </dialog>
  );
}

/** Leva migalhas e abas para a barra superior. Em tela estreita elas ficam no topo do conteúdo. */
export function NaBarra({ children }: { children: ReactNode }) {
  const [alvo, setAlvo] = useState<Element | null>(null);
  useEffect(() => { const m = matchMedia("(max-width:1060px)"); const f = () => setAlvo(m.matches ? null : document.getElementById("na-barra")); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return alvo ? createPortal(children, alvo) : <div style={{ marginBottom: 16 }}>{children}</div>;
}
