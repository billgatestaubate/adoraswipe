import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { usuarioAtual } from "@/lib/auth";
import { pastaDados } from "@/lib/db";
import { mesmaOrigem } from "@/lib/origem";

/** Descobre o tipo pelos primeiros bytes, não pelo nome do arquivo. */
function tipo(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8) return "jpg";
  if (b.subarray(0, 4).toString("hex") === "89504e47") return "png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "webp";
  if (b.subarray(0, 4).toString() === "GIF8") return "gif";
  if (b.subarray(4, 8).toString() === "ftyp") return "mp4";
  if (b.subarray(0, 4).toString("hex") === "1a45dfa3") return "webm";
  return null;
}
export async function POST(req: Request) {
  if (!mesmaOrigem(req) || (await usuarioAtual())?.papel !== "admin") return Response.json({ erro: "Sem permissão" }, { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > 101 * 1048576) return Response.json({ erro: "Limite de 100 MB" }, { status: 413 });
  const f = (await req.formData()).get("arquivo");
  if (!(f instanceof File) || f.size > 100 * 1048576) return Response.json({ erro: "Limite de 100 MB" }, { status: 400 });
  const b = Buffer.from(await f.arrayBuffer()); const ext = tipo(b);
  if (!ext) return Response.json({ erro: "Use JPG, PNG, WebP, GIF, MP4 ou WebM" }, { status: 400 });
  const nome = `${randomBytes(16).toString("hex")}.${ext}`;
  await writeFile(path.join(pastaDados(), "uploads", nome), b);
  return Response.json({ url: `/api/midia/${nome}`, tipo: ext === "mp4" || ext === "webm" ? "video" : "imagem" });
}
