"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BinocularsIcon, CheckIcon, FlagIcon, HeartIcon, LinkSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import { favoritar, relatar, salvarOferta, vigiar, vigiarAnunciante } from "@/lib/acoes";
import { Dialogo } from "./Dialogo";
import { useAcao, useAviso, useT } from "./Idioma";

export function Salvar({ id, salva, icone, forte, onMuda }: { id: number; salva: boolean; icone?: boolean; forte?: boolean; onMuda?: (v: boolean) => void }) {
  const [on, setOn] = useState(salva); const { rodar, ocupado } = useAcao(); const { t } = useT(); const avisar = useAviso();
  const rotulo = on ? t("Guardada", "Saved") : t("Guardar", "Save");
  return <button type="button" className={`bt ${icone ? "quad peq leve" : ""} ${on ? "ligado" : forte ? "forte" : ""}`} disabled={ocupado} aria-pressed={on} aria-label={icone ? rotulo : undefined} title={icone ? rotulo : undefined}
    onClick={(e) => { e.stopPropagation(); e.preventDefault(); const v = !on; setOn(v); rodar(() => salvarOferta(id, v), () => { avisar(v ? t("Guardada na coluna Salvas da Bancada", "Saved to the workbench's Saved column") : t("Tirada das guardadas", "Removed from saved")); onMuda?.(v); }, () => setOn(!v)); }}><HeartIcon size={18} weight={on ? "fill" : "regular"} />{!icone && rotulo}</button>;
}
export function Favorito({ tipo, id, ligado }: { tipo: "criativo" | "produto"; id: string; ligado: boolean }) {
  const [on, setOn] = useState(ligado); const { rodar, ocupado } = useAcao(); const { t } = useT();
  return <button type="button" className={`bt quad peq leve ${on ? "ligado" : ""}`} disabled={ocupado} aria-pressed={on} aria-label={on ? t("Tirar dos favoritos", "Remove from favorites") : t("Favoritar", "Favorite")} onClick={(e) => { e.stopPropagation(); setOn(!on); rodar(() => favoritar(tipo, id, !on), undefined, () => setOn(on)); }}><HeartIcon size={18} weight={on ? "fill" : "regular"} /></button>;
}
export function Copiar({ texto, rotulo, link }: { texto?: string; rotulo: string; link?: boolean }) {
  const avisar = useAviso(); const { t } = useT();
  return <button type="button" className="bt peq" onClick={async () => { try { await navigator.clipboard.writeText(texto ?? location.href.split("?")[0]); avisar(t("Copiado", "Copied")); } catch { avisar(t("O navegador bloqueou a cópia.", "The browser blocked copying.")); } }}>{link && <LinkSimpleIcon size={16} />}{rotulo}</button>;
}
export function Relatar({ id }: { id: number }) {
  const [ab, setAb] = useState(false); const [m, setM] = useState("numeros"); const [x, setX] = useState(""); const { rodar, ocupado } = useAcao(); const { t } = useT(); const avisar = useAviso();
  return <><button type="button" className="bt leve peq" onClick={() => setAb(true)}><FlagIcon size={16} />{t("Relatar problema", "Report a problem")}</button>
    <Dialogo aberto={ab} fechar={() => setAb(false)} titulo={t("O que está errado nesta oferta?", "What's wrong with this offer?")}>
      <form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(() => relatar(id, m, x), () => { setAb(false); setX(""); avisar(t("Relato enviado. Obrigado.", "Report sent. Thank you.")); }); }}>
        <label className="campo">{t("Tipo", "Type")}<select className="ent" value={m} onChange={(e) => setM(e.target.value)}><option value="numeros">{t("Números errados", "Wrong numbers")}</option><option value="classificacao">{t("Nicho ou classificação errada", "Wrong niche or class")}</option><option value="link">{t("Link quebrado", "Broken link")}</option><option value="remocao">{t("Sou o dono e peço a remoção", "I own this and request removal")}</option><option value="outro">{t("Outro", "Other")}</option></select></label>
        <label className="campo">{t("Detalhes", "Details")}<textarea className="ent" rows={4} value={x} onChange={(e) => setX(e.target.value)} /></label>
        <button className="bt forte" disabled={ocupado}>{t("Enviar relato", "Send report")}</button></form>
    </Dialogo></>;
}
export function Vigiar({ id, limiar, peq }: { id: number; limiar: number | null; peq?: boolean }) {
  const [v, setV] = useState(limiar); const [ab, setAb] = useState(false); const [n, setN] = useState(limiar ?? 20); const { rodar, ocupado } = useAcao(); const { t } = useT(); const avisar = useAviso(); const r = useRouter();
  const grava = (x: number | null) => rodar(() => vigiar(id, x), () => { setV(x); setAb(false); avisar(x === null ? t("Você não recebe mais avisos desta oferta", "You won't get alerts for this offer") : t(`Avisamos quando mudar ${x}% ou mais`, `We'll alert you on changes of ${x}% or more`)); r.refresh(); });
  return <><button type="button" className={`bt ${peq ? "peq" : ""} ${v !== null ? "ligado" : ""}`} onClick={() => setAb(true)}><BinocularsIcon size={18} />{v !== null ? t("Monitorando", "Tracking") : t("Monitorar", "Watch")}</button>
    <Dialogo aberto={ab} fechar={() => setAb(false)} titulo={t("Avisar quando os anúncios mudarem", "Alert me when ads change")}>
      <label className="campo">{t(`Mudança mínima: ${n}% para cima ou para baixo`, `Minimum change: ${n}% up or down`)}<input type="range" min="5" max="100" step="5" value={n} onChange={(e) => setN(Number(e.target.value))} style={{ accentColor: "var(--pedra)" }} /><small>{t("A comparação começa no volume de hoje e reinicia a cada aviso.", "We compare against today's volume and reset after each alert.")}</small></label>
      <div className="lin"><button className="bt forte" disabled={ocupado} onClick={() => grava(n)}>{v !== null ? t("Salvar mudança", "Save change") : t("Monitorar", "Watch")}</button>{v !== null && <button className="bt perigo" disabled={ocupado} onClick={() => grava(null)}>{t("Parar de monitorar", "Stop tracking")}</button>}</div>
    </Dialogo></>;
}
export function VigiarAnunciante({ nome, ligado }: { nome: string; ligado: boolean }) {
  const [on, setOn] = useState(ligado); const { rodar, ocupado } = useAcao(); const { t } = useT(); const r = useRouter();
  return <button type="button" disabled={ocupado} className={`bt peq ${on ? "ligado" : ""}`} aria-pressed={on} onClick={() => rodar(() => vigiarAnunciante(nome, !on), () => { setOn(!on); r.refresh(); })}>{on ? <CheckIcon size={15} /> : <BinocularsIcon size={15} />}{on ? t("Seguindo anunciante", "Following advertiser") : t("Seguir anunciante", "Follow advertiser")}</button>;
}
