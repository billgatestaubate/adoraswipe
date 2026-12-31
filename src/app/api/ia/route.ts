import Anthropic from "@anthropic-ai/sdk";
import { creditosTotais, ehPro, usuarioAtual } from "@/lib/auth";
import { roda, todos, um } from "@/lib/db";
import { ACOES, cliente, debitar, devolver, iaLigada, requisicao, restantes } from "@/lib/ia";
import { tr } from "@/lib/i18n";
import { CUSTO } from "@/lib/marca";
import { abrir } from "@/lib/ofertas";
import { mesmaOrigem } from "@/lib/origem";
export const maxDuration = 300;

/** Responde em linhas JSON: {inicio}, {t: texto}…, {fim} ou {erro}. */
export async function POST(req: Request) {
  const { t, lang } = await tr();
  const erro = (m: string, status: number) => Response.json({ erro: m }, { status });
  if (!mesmaOrigem(req)) return erro("origem", 403);
  const u = await usuarioAtual();
  if (!u) return erro(t("Entre na sua conta.", "Sign in first."), 401);
  if (!ehPro(u)) return erro(t("A Adora IA faz parte do plano Pro.", "Adora AI is part of the Pro plan."), 403);
  if (!iaLigada()) return erro(t("A Adora IA ainda não foi ligada neste site. Falta a chave ANTHROPIC_API_KEY. Nenhum crédito foi gasto.", "Adora AI isn't switched on for this site yet: ANTHROPIC_API_KEY is missing. No credits were used."), 503);

  const b = await req.json().catch(() => ({}));
  const acao = typeof b.acao === "string" && Object.hasOwn(ACOES, b.acao) ? ACOES[b.acao] : null;
  const texto = String(b.texto ?? "").trim().slice(0, 8000);
  if (!acao && !texto) return erro(t("Escreva uma pergunta.", "Write a question."), 400);
  let conversa = b.conversa ? um("SELECT * FROM conversas WHERE id=? AND usuario_id=?", Number(b.conversa) || 0, u.id) : null;
  if (b.conversa && !conversa) return erro(t("Conversa não encontrada.", "Conversation not found."), 404);
  const ofertaId = conversa ? conversa.oferta_id : Number(b.oferta) || null;
  const linha = ofertaId ? um("SELECT * FROM ofertas WHERE id=?", ofertaId) : null;
  if (acao && !linha) return erro(t("Escolha uma oferta para usar as ações rápidas.", "Pick an offer to use quick actions."), 400);

  const custo = acao ? CUSTO.acao : CUSTO.pergunta;
  if (!debitar(u, custo)) return erro(t("Seus créditos do mês acabaram. Eles renovam no dia 1º.", "You're out of credits this month. They renew on the 1st."), 402);

  const visivel = acao ? acao[lang] : texto;
  if (!conversa) conversa = { id: roda("INSERT INTO conversas(usuario_id,oferta_id,titulo) VALUES(?,?,?)", u.id, linha?.id ?? null, (linha ? `${linha.nome}: ` : "") + visivel.slice(0, 60)).id, nova: true };
  const historico = todos("SELECT papel, texto FROM mensagens WHERE conversa_id=? ORDER BY id DESC LIMIT 40", conversa.id).reverse();
  while (historico[0]?.papel === "assistente") historico.shift();
  const pedido = acao ? `${acao.pedido}${lang === "en" ? " Answer in English." : ""}` : texto;
  historico.push({ papel: "pessoa", texto: pedido });

  const enc = new TextEncoder(); const abortar = new AbortController();
  const corpo = new ReadableStream({
    async start(c) {
      const manda = (o: unknown) => { try { c.enqueue(enc.encode(JSON.stringify(o) + "\n")); } catch { /* a pessoa fechou a página */ } };
      let saida = "";
      try {
        manda({ inicio: conversa.id });
        const s = cliente().beta.messages.stream(requisicao(historico as any, linha ? abrir(linha) : null), { signal: abortar.signal });
        s.on("text", (x) => { saida += x; manda({ t: x }); });
        const fim = await s.finalMessage();
        if (fim.stop_reason === "refusal") throw new Error("recusa");
        if (!saida.trim()) throw new Error("vazia");
        if (fim.stop_reason === "max_tokens") { const aviso = t("\n\n(A resposta foi cortada no limite de tamanho.)", "\n\n(The answer was cut at the length limit.)"); saida += aviso; manda({ t: aviso }); }
        roda("INSERT INTO mensagens(conversa_id,papel,texto) VALUES(?,'pessoa',?)", conversa.id, visivel);
        roda("INSERT INTO mensagens(conversa_id,papel,texto) VALUES(?,'assistente',?)", conversa.id, saida);
        manda({ fim: true, creditos: restantes(u.id, creditosTotais(u)) });
      } catch (e) {
        devolver(u, custo);
        if (conversa.nova) roda("DELETE FROM conversas WHERE id=?", conversa.id);
        console.error("[ia]", (e as Error).message);
        const m = e instanceof Anthropic.AuthenticationError ? t("A chave da IA foi recusada. Avise o administrador.", "The AI key was rejected. Tell the admin.")
          : e instanceof Anthropic.RateLimitError ? t("Muita gente usando agora. Tente em um minuto.", "Too many requests right now. Try in a minute.")
          : (e as Error).message === "recusa" ? t("A Adora IA não pode responder a esse pedido. Tente reformular.", "Adora AI can't answer that request. Try rephrasing.")
          : t("A resposta não chegou.", "The answer didn't arrive.");
        manda({ erro: `${m} ${t("Seus créditos foram devolvidos.", "Your credits were returned.")}`, creditos: restantes(u.id, creditosTotais(u)) });
      } finally { try { c.close(); } catch { /* já fechado */ } }
    },
    cancel() { abortar.abort(); },
  });
  return new Response(corpo, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
