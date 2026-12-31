"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PaperPlaneRightIcon, PlusIcon, StopIcon, TrashIcon, WarningCircleIcon } from "@phosphor-icons/react/dist/ssr";
import { excluirConversa } from "@/lib/acoes";
import { useAcao, useT } from "./Idioma";
import { Copiar } from "./Botoes";

/** Markdown mínimo, montado como elementos React: nenhum HTML vindo da IA é executado. */
function inline(s: string): ReactNode[] { return s.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g).map((p, i) => p.startsWith("**") && p.length > 4 ? <strong key={i}>{p.slice(2, -2)}</strong> : p.startsWith("`") && p.length > 2 ? <code key={i}>{p.slice(1, -1)}</code> : /^\*[^*]+\*$/.test(p) ? <em key={i}>{p.slice(1, -1)}</em> : p); }
export function Markdown({ texto }: { texto: string }) {
  const out: ReactNode[] = []; const ls = texto.split("\n");
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i]; if (!l.trim() || /^-{3,}$/.test(l.trim())) continue;
    const h = /^#{1,6}\s+(.*)/.exec(l); if (h) { out.push(<h3 key={i}>{inline(h[1])}</h3>); continue; }
    const tipo = /^\s*[-*•]\s+/.test(l) ? "ul" : /^\s*\d+[.)]\s+/.test(l) ? "ol" : /^>\s?/.test(l) ? "q" : "";
    if (tipo) {
      const re = tipo === "ul" ? /^\s*[-*•]\s+/ : tipo === "ol" ? /^\s*\d+[.)]\s+/ : /^>\s?/; const its: string[] = []; const k = i; const ini = parseInt(l.trim()) || 1;
      while (i < ls.length && re.test(ls[i])) { let x = ls[i].replace(re, ""); while (tipo !== "q" && ls[i + 1]?.startsWith("  ") && !re.test(ls[i + 1])) x += "\n" + ls[++i].trim(); its.push(x); i++; } i--;
      out.push(tipo === "q" ? <blockquote key={k}>{its.map((x, a) => <p key={a}>{inline(x)}</p>)}</blockquote> : tipo === "ul" ? <ul key={k}>{its.map((x, a) => <li key={a} style={{ whiteSpace: "pre-line" }}>{inline(x)}</li>)}</ul> : <ol key={k} start={ini}>{its.map((x, a) => <li key={a} style={{ whiteSpace: "pre-line" }}>{inline(x)}</li>)}</ol>); continue;
    }
    out.push(<p key={i}>{inline(l)}</p>);
  }
  return <div className="md">{out}</div>;
}
type Msg = { papel: string; texto: string };
export function Assistente({ conversas, atual, inicial, oferta, ofertas, acoes, creditos, total, ligada, pergunta = "" }: { conversas: { id: number; titulo: string }[]; atual: number | null; inicial: Msg[]; oferta: { id: number; nome: string; slug: string } | null; ofertas: { id: number; nome: string }[]; acoes: { id: string; rotulo: string }[]; creditos: number; total: number; ligada: boolean; pergunta?: string }) {
  const { t } = useT(); const r = useRouter(); const [ms, setMs] = useState(inicial); const [x, setX] = useState(pergunta); const [indo, setIndo] = useState(false); const [cr, setCr] = useState(creditos); const [erro, setErro] = useState(""); const conv = useRef(atual); const fim = useRef<HTMLDivElement>(null); const ab = useRef<AbortController | null>(null); const { rodar } = useAcao();
  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [ms]);
  useEffect(() => () => ab.current?.abort(), []);
  async function mandar(corpo: { texto?: string; acao?: string }, mostra: string) {
    if (indo) return; setIndo(true); setErro(""); const antes = ms; setMs([...ms, { papel: "pessoa", texto: mostra }, { papel: "assistente", texto: "" }]); let acc = "", ok = false; ab.current = new AbortController();
    try {
      const re = await fetch("/api/ia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...corpo, conversa: conv.current, oferta: oferta?.id }), signal: ab.current.signal });
      if (!re.ok || !re.body) throw new Error((await re.json().catch(() => ({}))).erro || t("A resposta não chegou.", "The answer didn't arrive."));
      const le = re.body.getReader(), d = new TextDecoder(); let b = "", novo = 0;
      for (;;) { const { done, value } = await le.read(); if (done) break; b += d.decode(value, { stream: true }); const ls = b.split("\n"); b = ls.pop()!;
        for (const l of ls) { if (!l) continue; const e = JSON.parse(l); if (e.inicio) novo = e.inicio; if (e.t) { acc += e.t; const v = acc; setMs((m) => [...m.slice(0, -1), { papel: "assistente", texto: v }]); } if (typeof e.creditos === "number") setCr(e.creditos); if (e.erro) throw new Error(e.erro); if (e.fim) ok = true; } }
      if (!ok) throw new Error(t("A resposta parou no meio.", "The answer stopped midway."));
      if (!conv.current) { conv.current = novo; history.replaceState(null, "", `/assistente?c=${novo}`); r.refresh(); }
    } catch (e) { setMs(antes); if (corpo.texto) setX(corpo.texto); setErro((e as Error).name === "AbortError" ? t("Resposta interrompida. Os créditos foram devolvidos.", "Answer stopped. Credits were returned.") : (e as Error).message); r.refresh(); }
    finally { setIndo(false); }
  }
  useEffect(() => setCr(creditos), [creditos]);
  const enviar = () => { const v = x.trim(); if (!v || indo) return; setX(""); mandar({ texto: v }, v); };
  return <div className="assist">
    <aside><Link className="bt" href="/assistente"><PlusIcon size={17} />{t("Nova conversa", "New chat")}</Link><div className="hist cresce">{conversas.map((c) => <div key={c.id} className={c.id === atual ? "on" : ""}><Link className="corta" href={`/assistente?c=${c.id}`}>{c.titulo}</Link><button className="bt leve quad peq" aria-label={t("Apagar conversa", "Delete chat")} onClick={() => { if (confirm(t("Apagar esta conversa?", "Delete this chat?"))) rodar(() => excluirConversa(c.id), () => { if (c.id === atual) r.push("/assistente"); }); }}><TrashIcon size={15} /></button></div>)}{!conversas.length && <p className="p t3" style={{ padding: 8 }}>{t("Suas conversas ficam aqui.", "Your chats show up here.")}</p>}</div><div className="p t2"><b className="n num-g" style={{ fontSize: 20, color: "var(--tinta)" }}>{cr}</b> {t(`de ${total} créditos`, `of ${total} credits`)}<div className="pp t3" style={{ marginTop: 3 }}>{t("Pergunta gasta 1, ação rápida gasta 3. Renova no dia 1º.", "Questions cost 1, quick actions 3. Renews on the 1st.")}</div></div></aside>
    <div className="conv"><div className="msgs"><div>
      {!ligada && <div className="nota alerta"><WarningCircleIcon size={19} /><span>{t("A Adora IA está pronta, mas desligada: falta a chave ANTHROPIC_API_KEY no servidor.", "Adora AI is ready but off: the server is missing ANTHROPIC_API_KEY.")}</span></div>}
      {!ms.length && <div className="pilha g" style={{ paddingTop: "5vh" }}><div><h1>{oferta ? t(`Vamos trabalhar em ${oferta.nome}`, `Let's work on ${oferta.nome}`) : t("O que você quer criar?", "What do you want to create?")}</h1><p className="t2" style={{ marginTop: 8 }}>{oferta ? t("A Adora IA leu a copy, o funil, os criativos e os números desta oferta.", "Adora AI has read this offer's copy, funnel, creatives and numbers.") : t("Pergunte livremente ou escolha uma oferta para analisar.", "Ask anything, or pick an offer to analyze.")}</p></div>
        {oferta ? <div className="lin quebra">{acoes.map((a) => <button key={a.id} className="bt" disabled={indo} onClick={() => mandar({ acao: a.id }, a.rotulo)}>{a.rotulo}</button>)}</div> : <label className="campo" style={{ maxWidth: 420 }}>{t("Oferta", "Offer")}<select className="ent" defaultValue="" onChange={(e) => e.target.value && r.push(`/assistente?oferta=${e.target.value}`)}><option value="">{t("Sem oferta", "No offer")}</option>{ofertas.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>}{!oferta && <div className="pilha" style={{ justifyItems: "start", gap: 8 }}>{[t("Me ajude a escolher um nicho para começar com pouco orçamento", "Help me pick a niche to start on a small budget"), t("Escreva 5 ganchos para um curso de marmita", "Write 5 hooks for a meal-prep course"), t("O que torna um mecanismo único difícil de copiar?", "What makes a unique mechanism hard to copy?")].map((p) => <button key={p} className="bt" style={{ whiteSpace: "normal", textAlign: "left", height: "auto", paddingBlock: 10 }} disabled={indo} onClick={() => mandar({ texto: p }, p)}>{p}</button>)}</div>}</div>}
      {ms.length > 0 && oferta && <p className="p t2">{t("Sobre", "About")} <Link className="link" href={`/ofertas/${oferta.slug}`}>{oferta.nome}</Link></p>}
      {ms.map((m, i) => m.papel === "pessoa" ? <div key={i} className="msg pessoa">{m.texto}</div> : <div key={i} className="msg">{m.texto ? <><Markdown texto={m.texto} />{!(indo && i === ms.length - 1) && <div style={{ marginTop: 10 }}><Copiar texto={m.texto} rotulo={t("Copiar", "Copy")} /></div>}</> : <p className="t2">{t("Lendo e pensando", "Reading and thinking")}…</p>}</div>)}
      {erro && <p className="erro" role="alert">{erro}</p>}<div ref={fim} /></div></div>
      <form onSubmit={(e) => { e.preventDefault(); enviar(); }}><div>{ms.length > 0 && oferta && <div className="lin" style={{ overflowX: "auto", marginBottom: 9, scrollbarWidth: "none" }}>{acoes.map((a) => <button type="button" key={a.id} className="bt peq" disabled={indo} onClick={() => mandar({ acao: a.id }, a.rotulo)}>{a.rotulo}</button>)}</div>}
        <div className="escreve"><textarea rows={1} value={x} onChange={(e) => setX(e.target.value)} aria-label={t("Sua pergunta", "Your question")} placeholder={t("Pergunte sobre gancho, mecanismo, funil ou preço", "Ask about hooks, mechanism, funnel or price")} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />{indo ? <button type="button" className="bt quad" onClick={() => ab.current?.abort()} aria-label={t("Parar", "Stop")}><StopIcon size={18} weight="fill" /></button> : <button className="bt forte quad" disabled={!x.trim()} aria-label={t("Enviar", "Send")}><PaperPlaneRightIcon size={18} weight="fill" /></button>}</div><p className="pp t3" style={{ marginTop: 7 }}>{t("A IA erra. Confira fatos e regras de anúncio antes de publicar.", "AI makes mistakes. Check facts and ad policies before publishing.")}</p></div></form></div></div>;
}
