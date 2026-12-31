"use client";
import { useEffect, useState } from "react"; import { XIcon } from "@phosphor-icons/react/dist/ssr"; import { Dialogo } from "./Dialogo"; import { useT } from "./Idioma";
export function FaixaExtensao() {
  const { t } = useT(); const [ver, setVer] = useState(false); const [ab, setAb] = useState(false);
  useEffect(() => setVer(localStorage.getItem("faixa-ext") !== "nao"), []);
  if (!ver) return null;
  return <section className="faixa"><p className="cresce">{t("Achou um anúncio bom fora daqui? A extensão do Chrome guarda ele nos seus recortes.", "Found a good ad elsewhere? The Chrome extension saves it to your clips.")}</p><button className="link" onClick={() => setAb(true)}>{t("Instalar no Chrome", "Install in Chrome")}</button>
    <button className="bt leve quad peq" aria-label={t("Dispensar", "Dismiss")} onClick={() => { localStorage.setItem("faixa-ext", "nao"); setVer(false); }}><XIcon size={16} /></button>
    <Dialogo aberto={ab} fechar={() => setAb(false)} titulo={t("Instalar a extensão", "Install the extension")}><ol className="pilha" style={{ paddingLeft: 20 }}><li>{t("Baixe o arquivo e extraia a pasta.", "Download the file and unzip the folder.")}</li><li>{t("No Chrome, abra chrome://extensions e ligue o Modo do desenvolvedor.", "In Chrome, open chrome://extensions and turn on Developer mode.")}</li><li>{t("Clique em Carregar sem compactação e escolha a pasta extraída.", "Click Load unpacked and pick the unzipped folder.")}</li><li>{t("Abra a extensão e coloque o endereço deste site.", "Open the extension and enter this site's address.")}</li></ol><a className="bt forte" href="/extensao.zip" download>{t("Baixar extensão", "Download extension")}</a></Dialogo></section>;
}
