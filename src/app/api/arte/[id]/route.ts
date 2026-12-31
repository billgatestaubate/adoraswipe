import { pago, usuarioAtual } from "@/lib/auth";
import { um } from "@/lib/db";
import { arte } from "@/lib/arte";
/** A capa (primeiro criativo) aparece para todos. Os outros criativos de ofertas fechadas exigem plano pago. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = um("SELECT c.titulo, c.tipo, c.semente, c.url, c.capa AS foto, o.publica, c.id=(SELECT min(id) FROM criativos x WHERE x.oferta_id=c.oferta_id) capa FROM criativos c JOIN ofertas o ON o.id=c.oferta_id WHERE c.id=?", Number((await params).id) || 0);
  if (!c) return new Response("", { status: 404 });
  const livre = !!c.publica || !!c.capa;
  if (!livre && !pago(await usuarioAtual())) return new Response("", { status: 404 });
  const limpa = new URL(req.url).searchParams.has("limpa");
  const foto = c.tipo === "imagem" ? c.url : c.foto;
  if (foto) return new Response(null, { status: 302, headers: { Location: foto, "Cache-Control": "private, max-age=300" } });
  return new Response(arte(c.semente, c.titulo, c.tipo, limpa), { headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": `${livre ? "public" : "private"}, max-age=3600`, "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } });
}
