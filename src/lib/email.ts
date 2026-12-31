import { roda } from "./db";
import { MARCA, siteUrl } from "./marca";

/** Sem RESEND_API_KEY o e-mail fica guardado em Admin > E-mails, com o link clicável. */
export async function enviar(para: string, assunto: string, texto: string, link?: { rotulo: string; url: string }) {
  const chave = process.env.RESEND_API_KEY;
  const corpo = texto + (link ? `\n\n${link.rotulo}: ${link.url}` : "");
  if (!chave) { roda("INSERT INTO emails(para,assunto,corpo,estado) VALUES(?,?,?,'local')", para, assunto, corpo); return true; }
  let ok = false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ from: process.env.EMAIL_REMETENTE || `${MARCA.nome} <onboarding@resend.dev>`, to: para, subject: assunto, text: `${corpo}\n\n${MARCA.nome} · ${siteUrl()}` }),
    });
    ok = r.ok;
    if (!ok) console.error("[email] resposta", r.status);
  } catch (e) { console.error("[email] falha de rede", (e as Error).message); }
  // Não guardamos o corpo: ele pode conter link de acesso.
  roda("INSERT INTO emails(para,assunto,corpo,estado) VALUES(?,?,?,?)", para, assunto, "", ok ? "enviado" : "falhou");
  return ok;
}
