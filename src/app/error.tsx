"use client";
import { useT } from "@/components/Idioma";
export default function Erro({ reset }: { reset: () => void }) { const { t } = useT(); return <div className="porta"><div><h1>{t("Algo quebrou deste lado", "Something broke on our side")}</h1><p className="t2">{t("Seus dados estão salvos. Tente carregar de novo.", "Your data is safe. Try loading again.")}</p><button className="bt forte" onClick={reset}>{t("Carregar de novo", "Reload")}</button></div></div>; }
