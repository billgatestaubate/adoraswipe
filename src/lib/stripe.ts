import { createHmac, timingSafeEqual } from "node:crypto";
import { roda, um } from "./db";
import { MARCA, MESES, PRECOS, nomePlano, siteUrl, type Ciclo, type Plano } from "./marca";

export const stripeLigado = () => !!process.env.STRIPE_SECRET_KEY;
export const pagamentoDemo = () => !stripeLigado() && process.env.DEMO_PAGAMENTO === "1";

async function api(caminho: string, corpo: Record<string, string>) {
  const r = await fetch(`https://api.stripe.com/v1/${caminho}`, {
    method: "POST", headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(corpo), signal: AbortSignal.timeout(20000),
  });
  const j: any = await r.json();
  if (!r.ok) { console.error("[stripe]", j.error?.code, j.error?.message); throw new Error("stripe"); }
  return j;
}
export async function criarCheckout(u: { id: number; email: string; stripe_cliente: string | null }, plano: Exclude<Plano, "gratis">, ciclo: Ciclo) {
  const meta = { usuario: String(u.id), plano, ciclo };
  const j = await api("checkout/sessions", {
    mode: "subscription", success_url: `${siteUrl()}/conta?pago=1`, cancel_url: `${siteUrl()}/planos`,
    ...(u.stripe_cliente ? { customer: u.stripe_cliente } : { customer_email: u.email }),
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "brl", "line_items[0][price_data][unit_amount]": String(PRECOS[plano][ciclo]),
    "line_items[0][price_data][recurring][interval]": "month", "line_items[0][price_data][recurring][interval_count]": String(MESES[ciclo]),
    "line_items[0][price_data][product_data][name]": `${MARCA.nome} ${nomePlano(plano)} (${ciclo})`,
    ...Object.fromEntries(Object.entries(meta).flatMap(([k, v]) => [[`metadata[${k}]`, v], [`subscription_data[metadata][${k}]`, v]])),
  });
  return j.url as string;
}
export const criarPortal = async (cliente: string) => (await api("billing_portal/sessions", { customer: cliente, return_url: `${siteUrl()}/conta` })).url as string;
export const cancelarAssinatura = async (id: string) => {
  const r = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` }, signal: AbortSignal.timeout(20000) });
  if (!r.ok && r.status !== 404) throw new Error("stripe");
};

export function assinaturaValida(corpo: string, cabecalho: string | null, segredo: string, agora = Date.now()) {
  if (!cabecalho) return false;
  const partes = cabecalho.split(",").map((x) => x.split("=") as [string, string]);
  const t = partes.find(([k]) => k === "t")?.[1];
  if (!t || Math.abs(agora / 1000 - Number(t)) > 300) return false;
  const esperado = Buffer.from(createHmac("sha256", segredo).update(`${t}.${corpo}`).digest("hex"));
  return partes.some(([k, v]) => k === "v1" && v.length === esperado.length && timingSafeEqual(Buffer.from(v), esperado));
}
export function ativar(usuario: number, plano: Plano, ciclo: Ciclo, extra: { cliente?: string; assinatura?: string } = {}) {
  const ate = new Date(); ate.setMonth(ate.getMonth() + MESES[ciclo]); ate.setDate(ate.getDate() + 3); // 3 dias de folga para a renovação cair
  roda("UPDATE usuarios SET plano=?, ciclo=?, plano_ate=?, stripe_cliente=coalesce(?,stripe_cliente), stripe_assinatura=coalesce(?,stripe_assinatura) WHERE id=?", plano, ciclo, ate.toISOString(), extra.cliente ?? null, extra.assinatura ?? null, usuario);
}
/** Trata um evento já verificado. O id do evento impede processar o mesmo aviso duas vezes. */
export function tratarEvento(ev: any) {
  if (um("SELECT 1 x FROM pagamentos WHERE id=?", ev.id)) return;
  const o = ev.data.object;
  let usuario: number | null = null;
  if (ev.type === "checkout.session.completed" && o.payment_status !== "unpaid" && o.metadata?.usuario) {
    const { plano, ciclo } = o.metadata;
    if (!(plano in PRECOS) || !(ciclo in MESES)) return;
    usuario = Number(o.metadata.usuario);
    if (!um("SELECT 1 x FROM usuarios WHERE id=?", usuario)) return;
    ativar(usuario, plano, ciclo, { cliente: o.customer, assinatura: o.subscription });
  } else if (ev.type === "invoice.paid" && o.customer) {
    const u = um("SELECT id FROM usuarios WHERE stripe_cliente=?", o.customer);
    const fim = Math.max(0, ...(o.lines?.data ?? []).map((l: any) => l.period?.end ?? 0));
    if (!u || !fim) return;
    usuario = u.id;
    roda("UPDATE usuarios SET plano_ate=max(coalesce(plano_ate,''),?) WHERE id=?", new Date((fim + 3 * 86400) * 1000).toISOString(), u.id);
  } else if (ev.type === "customer.subscription.deleted") {
    const u = um("SELECT id FROM usuarios WHERE stripe_assinatura=?", o.id);
    if (!u) return;
    usuario = u.id;
    roda("UPDATE usuarios SET plano='gratis', ciclo=NULL, plano_ate=NULL, stripe_assinatura=NULL WHERE id=?", u.id);
  } else return;
  roda("INSERT INTO pagamentos(id,usuario_id,tipo,valor) VALUES(?,?,?,?)", ev.id, usuario, ev.type, o.amount_total ?? o.amount_paid ?? 0);
}
