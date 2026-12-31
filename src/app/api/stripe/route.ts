import { transacao } from "@/lib/db";
import { assinaturaValida, tratarEvento } from "@/lib/stripe";
export async function POST(req: Request) {
  const segredo = process.env.STRIPE_WEBHOOK_SECRET;
  if (!segredo) return new Response("webhook sem segredo configurado", { status: 503 });
  const corpo = await req.text();
  if (!assinaturaValida(corpo, req.headers.get("stripe-signature"), segredo)) return new Response("assinatura inválida", { status: 400 });
  transacao(() => tratarEvento(JSON.parse(corpo)));
  return Response.json({ recebido: true });
}
