import { createHash, timingSafeEqual } from "node:crypto";
import { rodarDiario } from "@/lib/diario";
const h = (s: string) => createHash("sha256").update(s).digest();
export async function POST(req: Request) {
  const s = process.env.CRON_SECRET;
  if (!s || !timingSafeEqual(h(req.headers.get("authorization") ?? ""), h(`Bearer ${s}`))) return new Response("não autorizado", { status: 401 });
  return Response.json(await rodarDiario());
}
export const GET = POST;
