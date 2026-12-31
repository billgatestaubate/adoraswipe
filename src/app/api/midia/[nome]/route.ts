import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pastaDados } from "@/lib/db";
const TIPOS: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", mp4: "video/mp4", webm: "video/webm" };

export async function GET(req: Request, { params }: { params: Promise<{ nome: string }> }) {
  const { nome } = await params;
  const tipo = /^[a-f0-9]{32}\.(\w+)$/.exec(nome)?.[1];
  if (!tipo || !TIPOS[tipo]) return new Response("", { status: 404 });
  const arq = path.join(pastaDados(), "uploads", nome);
  const info = await stat(arq).catch(() => null);
  if (!info) return new Response("", { status: 404 });
  const h: Record<string, string> = { "Content-Type": TIPOS[tipo], "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m && (m[1] || m[2])) {
    const ini = m[1] ? Number(m[1]) : Math.max(0, info.size - Number(m[2]));
    const fim = m[1] && m[2] ? Math.min(Number(m[2]), info.size - 1) : info.size - 1;
    if (ini > fim) return new Response("", { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    return new Response(Readable.toWeb(createReadStream(arq, { start: ini, end: fim })) as ReadableStream, { status: 206, headers: { ...h, "Content-Range": `bytes ${ini}-${fim}/${info.size}`, "Content-Length": String(fim - ini + 1) } });
  }
  return new Response(Readable.toWeb(createReadStream(arq)) as ReadableStream, { headers: { ...h, "Content-Length": String(info.size) } });
}
