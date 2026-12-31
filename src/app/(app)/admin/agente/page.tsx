import Link from "next/link"; import { exigirAdmin } from "@/lib/auth"; import { todos } from "@/lib/db"; import { NOMES_NICHOS } from "@/lib/garimpo"; import { agenteRodando, configAgente, estadoAgente, semearTermos } from "@/lib/minerador"; import { opcoes } from "@/lib/ofertas"; import { num } from "@/lib/rotulos";
import { ControleAgente, TermosAgente, type LinhaTermo } from "@/components/Agente";
const quando = (d: string) => new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
export default async function P() {
  await exigirAdmin(); semearTermos(); const c = configAgente(), e = estadoAgente(), rodando = agenteRodando(); const pausa = e.pausaAte && e.pausaAte > new Date().toISOString() ? e.pausaAte : null;
  const nichos = todos("SELECT nicho, count(*) n FROM ofertas WHERE origem='agente' GROUP BY nicho ORDER BY n DESC, nicho"); const total = nichos.reduce((s, x) => s + x.n, 0);
  const novas = todos("SELECT id, nome, dominio, nicho, ads, preco FROM ofertas WHERE origem='agente' ORDER BY id DESC LIMIT 12");
  return <div className="hoje" style={{ alignItems: "start" }}><div className="pilha g"><section className="bloco pilha"><div className="lin entre"><h1>Agente de ofertas</h1><span className={`st ${rodando || (c.ligado && !pausa) ? "escalando" : "estavel"}`}>{rodando ? "Rodando" : pausa ? "Em pausa" : c.ligado ? "Ligado" : "Desligado"}</span></div>
      <p className="t2">Procura os termos na Biblioteca de Anúncios da Meta, confere quantos anúncios cada página tem no ar e coloca a oferta no nicho certo. Também atualiza todo dia os números das que já entraram. Funciona enquanto o servidor está no ar.</p>
      {rodando && e.fase && <p className="p"><b>{e.fase}</b></p>}
      {pausa && <div className="nota alerta"><span>{e.erro} O agente volta a tentar em {quando(pausa)}.</span></div>}
      {!pausa && e.erro && <div className="nota alerta"><span>A última rodada parou: {e.erro}</span></div>}
      {e.fim && <p className="p t2">Última rodada em {quando(e.fim)}: {e.novas} novas, {e.atualizadas} atualizadas, {e.descartadas} descartadas e {e.vsls ?? 0} VSLs e {e.criativos ?? 0} criativos a mais em {e.termos} termos.</p>}
      <ControleAgente c={c} rodando={rodando} /></section>
      <TermosAgente itens={todos<LinhaTermo>("SELECT id,termo,pais,nicho,etiqueta,ativo,ultima,resultados,novas FROM agente_termos ORDER BY nicho='', nicho, etiqueta, termo")} nichos={[...new Set([...NOMES_NICHOS, ...opcoes().nicho])].sort()} /></div>
    <div className="pilha g"><section className="bloco pilha"><h2>{num(total, "pt")} {total === 1 ? "oferta encontrada" : "ofertas encontradas"}</h2>{nichos.length ? <table className="tab"><tbody>{nichos.map((x) => <tr key={x.nicho}><td><Link href={`/ofertas?nicho=${encodeURIComponent(x.nicho)}`}>{x.nicho}</Link></td><td className="d n">{x.n}</td></tr>)}</tbody></table> : <p className="t2">As ofertas aparecem aqui depois da primeira rodada.</p>}</section>
      {novas.length > 0 && <section className="bloco pilha"><h2>Últimas adicionadas</h2><table className="tab"><tbody>{novas.map((o) => <tr key={o.id}><td><Link className="forte" href={`/admin/ofertas/${o.id}`}>{o.nome}</Link><div className="p t3">{o.nicho}, {o.dominio}{o.preco && `, ${o.preco}`}</div></td><td className="d n">{num(o.ads, "pt")}</td></tr>)}</tbody></table></section>}</div></div>;
}
