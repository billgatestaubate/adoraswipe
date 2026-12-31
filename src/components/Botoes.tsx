"use client";
import { useState } from "react";
import { FlagIcon, HeartIcon, LinkSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import { favoritar, relatar, salvarOferta } from "@/lib/acoes";
import { Dialogo } from "./Dialogo";
import { useAcao, useAviso, useT } from "./Idioma";

export function Salvar({ id, salva, icone, forte, onMuda }: { id: number; salva: boolean; icone?: boolean; forte?: boolean; onMuda?: (v: boolean) => void }) {
  const [on, setOn] = useState(salva); const { rodar, ocupado } = useAcao(); const { t } = useT(); const avisar = useAviso();
  const rotulo = on ? t("Guardada", "Saved") : t("Guardar", "Save");
  return <button type="button" className={`bt ${icone ? "quad peq leve" : ""} ${on ? "ligado" : forte ? "forte" : ""}`} disabled={ocupado} aria-pressed={on} aria-label={icone ? rotulo : undefined} title={icone ? rotulo : undefined}
    onClick={(e) => { e.stopPropagation(); e.preventDefault(); const v = !on; setOn(v); rodar(() => salvarOferta(id, v), () => { avisar(v ? t("Guardada. Ela fica em Ofertas, no botão Guardadas", "Saved. Find it in Offers, under Saved") : t("Tirada das guardadas", "Removed from saved")); onMuda?.(v); }, () => setOn(!v)); }}><HeartIcon size={18} weight={on ? "fill" : "regular"} />{!icone && rotulo}</button>;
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
