"use server";
import { VISITANTE } from "./auth";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { roda, um } from "./db";
import * as A from "./auth";
import { guardado, NUVEM } from "./nuvem";
import { enviar } from "./email";
import { tr } from "./i18n";
import { MESES, PRECOS, type Ciclo, type Plano } from "./marca";
import { CHAVES, limparFiltros, podeAbrir } from "./ofertas";
import { ativar, cancelarAssinatura, criarCheckout, criarPortal, pagamentoDemo, stripeLigado } from "./stripe";

export type Res<X = {}> = ({ ok: true } & X) | { ok: false; erro: string };
const falha = async (pt: string, en: string) => ({ ok: false as const, erro: (await tr()).t(pt, en) });
const S = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const N = (v: unknown) => { const n = Number(v); return Number.isSafeInteger(n) ? n : 0; };
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const semLogin = () => falha("Entre na sua conta para fazer isso.", "Sign in to do this.");
const semPlano = () => falha("Isso faz parte dos planos pagos.", "This is part of the paid plans.");

/* ---------- conta ---------- */
export async function criarConta(d: { nome: string; email: string; senha: string }): Promise<Res> {
  if (NUVEM) { await A.entrarComoVisitante(); return { ok: true }; }
  const nome = S(d.nome, 80), email = S(d.email).toLowerCase(), senha = String(d.senha ?? "").slice(0, 200);
  if (!nome) return falha("Diga seu nome.", "Enter your name.");
  if (!emailOk(email)) return falha("Confira o e-mail digitado.", "Check the email address.");
  if (senha.length < 8) return falha("A senha precisa ter pelo menos 8 caracteres.", "The password needs at least 8 characters.");
  if (!A.dentroDoLimite(`criar:${await A.ip()}`, 10, 60)) return falha("Muitas contas criadas daqui. Tente em uma hora.", "Too many sign-ups from here. Try again in an hour.");
  if (um("SELECT 1 x FROM usuarios WHERE email=?", email)) return falha("Já existe uma conta com este e-mail. Entre ou recupere a senha.", "An account with this email already exists. Sign in or reset your password.");
  const hash = await A.gerarSenha(senha);
  const dono = (process.env.ADMIN_EMAIL || "").toLowerCase();
  const primeiro = um("SELECT count(*) n FROM usuarios WHERE email<>?", VISITANTE).n === 0 && (!dono || dono === email);
  let id: number;
  try { id = roda("INSERT INTO usuarios(email,nome,senha,papel) VALUES(?,?,?,?)", email, nome, hash, primeiro ? "admin" : "membro").id; }
  catch { return falha("Já existe uma conta com este e-mail.", "An account with this email already exists."); }
  await A.abrirSessao(id);
  return { ok: true };
}
export async function entrar(d: { email: string; senha: string }): Promise<Res> {
  if (await A.acessoLivre()) { await A.entrarComoVisitante(); return { ok: true }; }
  const email = S(d.email).toLowerCase();
  if (!A.dentroDoLimite(`entrar:${email}`, 8, 15) || !A.dentroDoLimite(`entrar-ip:${await A.ip()}`, 40, 15)) return falha("Muitas tentativas. Espere 15 minutos ou use o link por e-mail.", "Too many attempts. Wait 15 minutes or use the email link.");
  const u = um("SELECT id, senha FROM usuarios WHERE email=?", email);
  if (!(await A.conferirSenha(String(d.senha ?? "").slice(0, 200), u?.senha ?? null))) return falha("E-mail ou senha não conferem.", "Email or password don't match.");
  roda("DELETE FROM tentativas WHERE chave=?", `entrar:${email}`);
  await A.abrirSessao(u.id);
  return { ok: true };
}
export async function concluirBoasVindas(nome: string): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!S(nome, 40)) return falha("Diga como quer ser chamado.", "Tell us what to call you.");
  roda("UPDATE usuarios SET nome=?, bemvindo=1 WHERE id=?", S(nome, 40), u.id); revalidatePath("/", "layout"); return guardado(u.id);
}
export async function sair() { await A.fecharSessao(); return { ok: true as const }; }
export async function pedirLink(emailBruto: string, tipo: "entrar" | "senha"): Promise<Res> {
  const email = S(emailBruto).toLowerCase();
  const { t } = await tr();
  if (!emailOk(email)) return falha("Confira o e-mail digitado.", "Check the email address.");
  if (!A.dentroDoLimite(`link:${email}`, 4, 30) || !A.dentroDoLimite(`link-ip:${await A.ip()}`, 20, 30)) return falha("Muitos pedidos. Tente de novo em meia hora.", "Too many requests. Try again in half an hour.");
  const u = um("SELECT id FROM usuarios WHERE email=?", email);
  if (u) {
    if (tipo === "entrar") await enviar(email, t("Seu link para entrar", "Your sign-in link"), t("Use o link abaixo para entrar. Ele vale por 20 minutos e funciona uma vez.", "Use the link below to sign in. It lasts 20 minutes and works once."), { rotulo: t("Entrar", "Sign in"), url: A.criarLink(u.id, "entrar") });
    else await enviar(email, t("Troque sua senha", "Reset your password"), t("Use o link abaixo para criar uma senha nova. Ele vale por uma hora. Se não foi você, ignore este e-mail.", "Use the link below to set a new password. It lasts one hour. If this wasn't you, ignore this email."), { rotulo: t("Criar senha nova", "Set new password"), url: A.criarLink(u.id, "senha") });
  }
  return { ok: true };
}
export async function entrarComLink(token: string): Promise<Res> {
  const id = A.usarLink(S(token), "entrar");
  if (!id) return falha("Este link venceu ou já foi usado. Peça outro.", "This link expired or was already used. Request a new one.");
  await A.abrirSessao(id);
  return { ok: true };
}
export async function definirSenha(token: string, senha: string): Promise<Res> {
  if (String(senha).length < 8) return falha("A senha precisa ter pelo menos 8 caracteres.", "The password needs at least 8 characters.");
  const id = A.usarLink(S(token), "senha");
  if (!id) return falha("Este link venceu ou já foi usado. Peça outro.", "This link expired or was already used. Request a new one.");
  roda("UPDATE usuarios SET senha=? WHERE id=?", await A.gerarSenha(String(senha).slice(0, 200)), id);
  roda("DELETE FROM sessoes WHERE usuario_id=?", id);
  await A.abrirSessao(id);
  return { ok: true };
}
export async function salvarPerfil(d: { nome: string; nichos: string[]; avisos: boolean }): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  const nome = S(d.nome, 80); if (!nome) return falha("Diga seu nome.", "Enter your name.");
  roda("UPDATE usuarios SET nome=?, nichos=?, avisos_email=? WHERE id=?", nome, JSON.stringify((Array.isArray(d.nichos) ? d.nichos : []).map((n) => S(n, 60)).slice(0, 40)), d.avisos ? 1 : 0, u.id);
  revalidatePath("/", "layout");
  return guardado(u.id);
}
export async function trocarSenha(atual: string, nova: string): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!A.dentroDoLimite(`senha:${u.id}`, 8, 15)) return falha("Muitas tentativas. Espere 15 minutos.", "Too many attempts. Wait 15 minutes.");
  if (!(await A.conferirSenha(String(atual), um("SELECT senha FROM usuarios WHERE id=?", u.id).senha))) return falha("A senha atual não confere.", "The current password doesn't match.");
  if (String(nova).length < 8) return falha("A senha nova precisa ter pelo menos 8 caracteres.", "The new password needs at least 8 characters.");
  roda("UPDATE usuarios SET senha=? WHERE id=?", await A.gerarSenha(String(nova).slice(0, 200)), u.id);
  roda("DELETE FROM sessoes WHERE usuario_id=?", u.id);
  await A.abrirSessao(u.id);
  return { ok: true };
}
export async function excluirConta(confirmacao: string): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (S(confirmacao).toLowerCase() !== u.email) return falha("Digite seu e-mail exatamente como está na conta.", "Type your email exactly as it appears on the account.");
  if (u.papel === "admin" && um("SELECT count(*) n FROM usuarios WHERE papel='admin'").n === 1) return falha("Você é o único administrador. Promova outra pessoa antes de sair.", "You are the only admin. Promote someone else first.");
  const sub = um("SELECT stripe_assinatura s FROM usuarios WHERE id=?", u.id).s;
  if (sub && stripeLigado()) { try { await cancelarAssinatura(sub); } catch { return falha("Não consegui cancelar sua assinatura no pagamento, então a conta foi mantida. Tente de novo.", "We couldn't cancel your subscription with the payment provider, so the account was kept. Try again."); } }
  await A.fecharSessao();
  roda("DELETE FROM usuarios WHERE id=?", u.id);
  return { ok: true };
}
export async function trocarIdioma(l: "pt" | "en") {
  (await cookies()).set("garimpo_lang", l === "en" ? "en" : "pt", { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  revalidatePath("/", "layout");
}

/* ---------- planos ---------- */
export async function assinar(plano: Exclude<Plano, "gratis">, ciclo: Ciclo): Promise<Res<{ url: string }>> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!Object.hasOwn(PRECOS, plano) || !Object.hasOwn(MESES, ciclo)) return falha("Plano inválido.", "Invalid plan.");
  if (stripeLigado()) {
    try {
      // Quem já tem assinatura troca de plano no portal, para não pagar duas vezes.
      const sub = um("SELECT stripe_assinatura s FROM usuarios WHERE id=?", u.id).s;
      return { ok: true, url: sub && u.stripe_cliente ? await criarPortal(u.stripe_cliente) : await criarCheckout(u, plano, ciclo) };
    } catch { return falha("O pagamento não respondeu. Nada foi cobrado; tente de novo.", "The payment provider didn't respond. Nothing was charged; try again."); }
  }
  if (!pagamentoDemo()) return falha("O pagamento ainda não foi configurado neste site.", "Payments aren't set up on this site yet.");
  ativar(u.id, plano, ciclo);
  revalidatePath("/", "layout");
  return { ok: true, url: "/conta?pago=demo" };
}
export async function abrirPortal(): Promise<Res<{ url: string }>> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!stripeLigado() || !u.stripe_cliente) return falha("Não há assinatura com cobrança nesta conta.", "There is no billed subscription on this account.");
  try { return { ok: true, url: await criarPortal(u.stripe_cliente) }; } catch { return falha("O pagamento não respondeu. Tente de novo.", "The payment provider didn't respond. Try again."); }
}

/* ---------- ofertas ---------- */
const oferta = (id: unknown) => um("SELECT id, slug, nome, ads, publica, anunciante FROM ofertas WHERE id=?", N(id));

export async function salvarOferta(id: number, salvar: boolean): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  const o = oferta(id); if (!o) return falha("Oferta não encontrada.", "Offer not found.");
  if (!salvar) { roda("DELETE FROM quadro WHERE usuario_id=? AND oferta_id=?", u.id, o.id); return guardado(u.id); }
  if (!podeAbrir(o, u)) return semPlano();
  const topo = um("SELECT coalesce(min(ordem),0)-1 o FROM quadro WHERE usuario_id=? AND coluna='salvas'", u.id).o;
  roda("INSERT OR IGNORE INTO quadro(usuario_id,oferta_id,ordem) VALUES(?,?,?)", u.id, o.id, topo);
  return guardado(u.id);
}
export async function pular(id: number, desfazer = false): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!oferta(id)) return falha("Oferta não encontrada.", "Offer not found.");
  if (desfazer) roda("DELETE FROM puladas WHERE usuario_id=? AND oferta_id=?", u.id, N(id)); else roda("INSERT OR IGNORE INTO puladas VALUES(?,?)", u.id, N(id));
  return guardado(u.id);
}
export async function limparPuladas(): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  roda("DELETE FROM puladas WHERE usuario_id=?", u.id); revalidatePath("/peneira"); return guardado(u.id);
}
export async function relatar(id: number, motivo: string, texto: string): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!oferta(id)) return falha("Oferta não encontrada.", "Offer not found.");
  if (!A.dentroDoLimite(`relato:${u.id}`, 20, 60)) return falha("Muitos relatos seguidos. Tente mais tarde.", "Too many reports in a row. Try later.");
  roda("INSERT INTO relatos(usuario_id,oferta_id,motivo,texto) VALUES(?,?,?,?)", u.id, N(id), S(motivo, 60) || "outro", S(texto, 2000));
  return { ok: true };
}

/* ---------- buscas, favoritos e recortes ---------- */
export async function salvarBusca(nome: string, params: Record<string, string>): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!A.pago(u)) return semPlano();
  const f = limparFiltros(params) as Record<string, string>;
  const so = Object.fromEntries(CHAVES.filter((k) => f[k]).map((k) => [k, f[k]]));
  if (!S(nome, 80)) return falha("Dê um nome para a busca.", "Name this search.");
  if (um("SELECT count(*) n FROM buscas WHERE usuario_id=?", u.id).n >= 50) return falha("Limite de 50 buscas salvas.", "Limit of 50 saved searches.");
  roda("INSERT INTO buscas(usuario_id,nome,params,vista_ate) VALUES(?,?,?,(SELECT coalesce(max(id),0) FROM ofertas))", u.id, S(nome, 80), JSON.stringify(so));
  return guardado(u.id);
}
export async function mudarBusca(id: number, acao: "excluir" | "ligar" | "desligar"): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (acao === "excluir") roda("DELETE FROM buscas WHERE id=? AND usuario_id=?", N(id), u.id); else roda("UPDATE buscas SET alerta=? WHERE id=? AND usuario_id=?", acao === "ligar" ? 1 : 0, N(id), u.id);
  revalidatePath("/buscas"); return guardado(u.id);
}
export async function favoritar(tipo: string, ref: string, ligar: boolean): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!["criativo", "produto"].includes(tipo)) return falha("Item inválido.", "Invalid item.");
  if (ligar) roda("INSERT OR IGNORE INTO favoritos(usuario_id,tipo,ref) VALUES(?,?,?)", u.id, tipo, S(ref, 80)); else roda("DELETE FROM favoritos WHERE usuario_id=? AND tipo=? AND ref=?", u.id, tipo, S(ref, 80));
  return guardado(u.id);
}
export async function capturar(d: { titulo: string; url: string; texto: string }): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  let url: URL; try { url = new URL(S(d.url, 2000)); if (!/^https?:$/.test(url.protocol)) throw 0; } catch { return falha("Cole um endereço completo, começando com https://", "Paste a full address starting with https://"); }
  if (um("SELECT count(*) n FROM capturas WHERE usuario_id=?", u.id).n >= 1000) return falha("Limite de 1.000 capturas.", "Limit of 1,000 clips.");
  roda("INSERT INTO capturas(usuario_id,titulo,url,texto) VALUES(?,?,?,?)", u.id, S(d.titulo, 200) || url.hostname, url.href, S(d.texto, 8000));
  revalidatePath("/capturas"); return guardado(u.id);
}
export async function excluirCaptura(id: number): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  roda("DELETE FROM capturas WHERE id=? AND usuario_id=?", N(id), u.id); revalidatePath("/capturas"); return guardado(u.id);
}
export async function lerAlertas(): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  roda("UPDATE alertas SET lido=1 WHERE usuario_id=?", u.id); revalidatePath("/", "layout"); return { ok: true };
}

/* ---------- bancada, monitor e IA ---------- */
const COLUNAS = ["salvas", "estudando", "modelando", "rodando"];
export async function moverQuadro(id: number, coluna: string, ids: number[]): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!COLUNAS.includes(coluna) || !Array.isArray(ids)) return falha("Coluna inválida.", "Invalid column.");
  roda("UPDATE quadro SET coluna=? WHERE usuario_id=? AND oferta_id=?", coluna, u.id, N(id));
  ids.slice(0, 500).forEach((x, i) => roda("UPDATE quadro SET ordem=? WHERE usuario_id=? AND oferta_id=? AND coluna=?", i, u.id, N(x), coluna));
  return guardado(u.id);
}
export async function vigiar(id: number, limiar: number | null): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (limiar === null) { roda("DELETE FROM vigia WHERE usuario_id=? AND oferta_id=?", u.id, N(id)); return guardado(u.id); }
  if (!A.ehPro(u)) return falha("O Monitor faz parte do plano Pro.", "The Monitor is part of the Pro plan.");
  const o = oferta(id); if (!o) return falha("Oferta não encontrada.", "Offer not found.");
  roda("INSERT INTO vigia(usuario_id,oferta_id,limiar,base) VALUES(?,?,?,?) ON CONFLICT DO UPDATE SET limiar=excluded.limiar", u.id, o.id, Math.min(200, Math.max(5, N(limiar))), o.ads);
  return guardado(u.id);
}
export async function vigiarAnunciante(nome: string, ligar: boolean): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  if (!ligar) { roda("DELETE FROM vigia_anunciantes WHERE usuario_id=? AND anunciante=?", u.id, S(nome)); return guardado(u.id); }
  if (!A.ehPro(u)) return falha("O Monitor faz parte do plano Pro.", "The Monitor is part of the Pro plan.");
  if (!um("SELECT 1 x FROM ofertas WHERE anunciante=?", S(nome))) return falha("Anunciante não encontrado.", "Advertiser not found.");
  roda("INSERT OR IGNORE INTO vigia_anunciantes(usuario_id,anunciante) VALUES(?,?)", u.id, S(nome));
  return guardado(u.id);
}
export async function excluirConversa(id: number): Promise<Res> {
  const u = await A.usuarioAtual(); if (!u) return semLogin();
  roda("DELETE FROM conversas WHERE id=? AND usuario_id=?", N(id), u.id); revalidatePath("/assistente"); return guardado(u.id);
}
