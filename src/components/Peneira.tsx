"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon, ArrowUpIcon, ArrowUUpLeftIcon, FunnelIcon } from "@phosphor-icons/react/dist/ssr";
import type { Resumo } from "@/lib/ofertas";
import { limparPuladas, pular, salvarOferta } from "@/lib/acoes";
import { num, rot } from "@/lib/rotulos";
import { Arte, Classe, Situacao, Teor, Variacao } from "./Pecas";
import { useAcao, useT } from "./Idioma";
import { useRouter } from "next/navigation";

export function Peneira({ itens }: { itens: Resumo[] }) {
  const { t, lang } = useT(); const [i, setI] = useState(0); const [dx, setDx] = useState(0); const ini = useRef<number | null>(null); const [saindo, setSaindo] = useState(0); const { rodar } = useAcao(); const r = useRouter();
  const [guardadas, setG] = useState(0); const [feitos, setF] = useState<{ id: number; salvou: boolean }[]>([]); const o = itens[i];
  const decidir = (salvou: boolean) => {
    if (!o || saindo) return; setSaindo(salvou ? 1 : -1);
    rodar(() => (salvou ? salvarOferta(o.id, true) : pular(o.id)), undefined, () => {});
    setTimeout(() => { setF((f) => [...f, { id: o.id, salvou }]); if (salvou) setG((g) => g + 1); setI((x) => x + 1); setDx(0); setSaindo(0); }, 170);
  };
  const voltar = () => { const u = feitos.at(-1); if (!u) return; rodar(() => (u.salvou ? salvarOferta(u.id, false) : pular(u.id, true))); if (u.salvou) setG((g) => g - 1); setF((f) => f.slice(0, -1)); setI((x) => x - 1); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (document.querySelector("dialog[open]")) return; if (e.key === "ArrowRight") decidir(true); if (e.key === "ArrowLeft") decidir(false); if (e.key === "ArrowUp" && o) { e.preventDefault(); r.push(`/ofertas/${o.slug}`); } if (e.key === "z") voltar(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); });
  if (!o) return <div className="vazio"><FunnelIcon size={32} /><h2>{feitos.length ? t(`Você passou por ${feitos.length} ofertas e guardou ${guardadas}`, `You went through ${feitos.length} offers and kept ${guardadas}`) : t("Nada novo para ver", "Nothing new to see")}</h2><p>{t("As guardadas estão na coluna Salvas da Bancada.", "Kept offers are in the workbench's Saved column.")}</p><div className="lin quebra"><Link className="bt forte" href="/quadro">{t("Ir para a Bancada", "Go to the workbench")}</Link><button className="bt" onClick={() => rodar(() => limparPuladas(), () => { setI(0); setF([]); setG(0); r.refresh(); })}>{t("Rever as puladas", "Review skipped")}</button></div></div>;
  const x = saindo ? saindo * 600 : dx;
  return <div className="pen">
    <div key={o.id} className="pen-carta" style={{ transform: `translateX(${x}px) rotate(${x / 28}deg)`, opacity: saindo ? 0 : 1, transition: ini.current === null ? "transform .18s ease-out, opacity .18s" : "none" }}
      onPointerDown={(e) => { if ((e.target as HTMLElement).closest("a")) return; ini.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (ini.current !== null) setDx(e.clientX - ini.current); }}
      onPointerUp={() => { ini.current = null; if (Math.abs(dx) > 110) decidir(dx > 0); else setDx(0); }} onPointerCancel={() => { ini.current = null; setDx(0); }}>
      <span className="pen-voto" style={{ left: 18, background: "var(--pedra)", color: "var(--sobre-pedra)", opacity: Math.max(0, dx / 110) }}>{t("Guardar", "Keep")}</span><span className="pen-voto" style={{ right: 18, background: "var(--cai)", color: "#2c0a05", opacity: Math.max(0, -dx / 110) }}>{t("Pular", "Skip")}</span>
      <div className="capa">{o.capa ? <img src={`/api/arte/${o.capa}?v=3`} alt="" draggable={false} style={{ objectFit: "contain" }} /> : <Arte id={null} />}</div>
      <div className="c"><div className="lin entre"><Situacao status={o.status} lang={lang} /><Teor teor={o.teor} partes={o.partes} lang={lang} /></div><div><h2>{o.nome}</h2><p className="p t2">{o.anunciante}, {rot(o.nicho, lang)}, {o.idioma}</p></div><p className="t2 p">{o.descricao}</p><div className="lin quebra"><Classe classe={o.classe} /><span className="n p"><b>{num(o.ads, lang)}</b> {t("anúncios", "ads")} <Variacao v={o.var7} lang={lang} /></span><span className="p t2 n">{o.dias} {t("dias no ar", "days live")}</span></div></div></div>
    <div className="pen-bts"><button className="bt grande" onClick={() => decidir(false)}><ArrowLeftIcon size={18} />{t("Pular", "Skip")}</button><Link className="bt grande quad" style={{ width: 48 }} href={`/ofertas/${o.slug}`} aria-label={t("Ver oferta", "View offer")}><ArrowUpIcon size={18} /></Link><button className="bt grande forte" onClick={() => decidir(true)}>{t("Guardar", "Keep")}<ArrowRightIcon size={18} /></button></div>
    <div className="lin p t3"><span className="n">{t(`${itens.length - i} restantes`, `${itens.length - i} left`)}</span>{feitos.length > 0 && <button className="bt leve peq" onClick={voltar}><ArrowUUpLeftIcon size={15} />{t("Desfazer", "Undo")}</button>}</div></div>;
}
