import { usuarioAtual } from "@/lib/auth";
import { todos, um } from "@/lib/db";
/** Cópia dos dados pessoais (LGPD, art. 18). */
export async function GET() {
  const u = await usuarioAtual();
  if (!u) return new Response("", { status: 401 });
  const q = (s: string) => todos(s, u.id);
  const dados = {
    conta: um("SELECT email,nome,plano,ciclo,plano_ate,nichos,avisos_email,criado FROM usuarios WHERE id=?", u.id),
    quadro: q("SELECT o.nome, q.coluna, q.notas, q.criado FROM quadro q JOIN ofertas o ON o.id=q.oferta_id WHERE q.usuario_id=?"),
    vigia: q("SELECT o.nome, v.limiar, v.criado FROM vigia v JOIN ofertas o ON o.id=v.oferta_id WHERE v.usuario_id=?"),
    anunciantes: q("SELECT anunciante, criado FROM vigia_anunciantes WHERE usuario_id=?"),
    buscas: q("SELECT nome, params, criado FROM buscas WHERE usuario_id=?"), capturas: q("SELECT titulo,url,texto,criado FROM capturas WHERE usuario_id=?"),
    favoritos: q("SELECT tipo, ref, criado FROM favoritos WHERE usuario_id=?"), relatos: q("SELECT motivo, texto, criado FROM relatos WHERE usuario_id=?"),
    conversas: q("SELECT c.titulo, m.papel, m.texto, m.criado FROM conversas c JOIN mensagens m ON m.conversa_id=c.id WHERE c.usuario_id=? ORDER BY m.id"),
    pagamentos: q("SELECT tipo, valor, criado FROM pagamentos WHERE usuario_id=?"),
  };
  return new Response(JSON.stringify(dados, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="meus-dados.json"' } });
}
