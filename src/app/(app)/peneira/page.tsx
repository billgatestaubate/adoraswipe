import { exigirLogin, pago } from "@/lib/auth"; import { tr } from "@/lib/i18n"; import { escolher } from "@/lib/ofertas"; import { Peneira } from "@/components/Peneira";
export const metadata = { title: "Triagem" };
export default async function P() { const u = await exigirLogin("/peneira"); const { t } = await tr();
  const itens = escolher("WHERE ads>0 AND (publica=1 OR ?) AND id NOT IN (SELECT oferta_id FROM quadro WHERE usuario_id=?) AND id NOT IN (SELECT oferta_id FROM puladas WHERE usuario_id=?) ORDER BY low DESC, teor DESC LIMIT 40", u, pago(u) ? 1 : 0, u.id, u.id);
  return <><div className="cab" style={{ justifyContent: "center", textAlign: "center" }}><div><h1>{t("Triagem", "Triage")}</h1><p>{t("Uma oferta por vez. Direita guarda, esquerda pula.", "One offer at a time. Right keeps it, left skips.")}</p></div></div><Peneira itens={itens} /></>; }
