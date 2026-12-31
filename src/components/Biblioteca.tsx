"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { CaretDownIcon, FunnelSimpleIcon, HeartIcon, LockSimpleIcon, MagnifyingGlassIcon, RowsIcon, SquaresFourIcon, XIcon } from "@phosphor-icons/react/dist/ssr";
import type { Opcoes, Resumo } from "@/lib/ofertas";
import { salvarBusca } from "@/lib/acoes";
import { IDIOMAS, STATUS, dataCurta, num, rot } from "@/lib/rotulos";
import { Arte, Capa, Classe, Situacao, Spark, Teor, Variacao } from "./Pecas";
import { Salvar } from "./Botoes";
import { Dialogo } from "./Dialogo";
import { useAcao, useAviso, useT } from "./Idioma";

/** Lê e escreve filtros na URL, então toda combinação pode ser compartilhada e volta com o botão Voltar. */
export function useFiltros() {
  const sp = useSearchParams(); const p = usePathname(); const r = useRouter(); const [indo, ini] = useTransition();
  const muda = (m: Record<string, string>) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(m)) v ? n.set(k, v) : n.delete(k); if (!("pagina" in m)) n.delete("pagina"); ini(() => r.push(`${p}?${n}`, { scroll: "pagina" in m })); };
  return { v: (k: string) => sp.get(k) ?? "", muda, indo, sp, limpar: () => ini(() => r.push(sp.get("ticket") ? `${p}?ticket=${sp.get("ticket")}` : p, { scroll: false })) };
}
export function Seletor({ rotulo, valor, opcoes, onMuda, sempre }: { rotulo: string; valor: string; opcoes: [string, string][]; onMuda: (v: string) => void; sempre?: boolean }) {
  const { t } = useT();
  return <span className={`fl ${valor && !sempre ? "on" : ""}`}><select aria-label={rotulo} value={valor} onChange={(e) => onMuda(e.target.value)}>{!sempre && <option value="">{`${rotulo}: ${t("todos", "all")}`}</option>}{opcoes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><CaretDownIcon size={13} /></span>;
}
export function CampoBusca({ dica }: { dica: string }) {
  const { v, muda } = useFiltros(); const [q, setQ] = useState(v("q")); const ult = useRef(v("q"));
  useEffect(() => { if (v("q") !== ult.current) { ult.current = v("q"); setQ(v("q")); } });
  useEffect(() => { if (q === ult.current) return; const e = setTimeout(() => { ult.current = q; muda({ q }); }, 320); return () => clearTimeout(e); }, [q]); // eslint-disable-line
  return <label className="busca-l"><span className="so-leitor">{dica}</span><MagnifyingGlassIcon size={17} /><input className="ent" type="search" value={q} placeholder={dica} onChange={(e) => setQ(e.target.value)} /></label>;
}
export function Paginas({ pagina, paginas }: { pagina: number; paginas: number }) {
  const { muda } = useFiltros(); const { t } = useT(); if (paginas < 2) return null;
  return <nav className="pags" aria-label={t("Páginas", "Pages")}><button className="bt peq" disabled={pagina <= 1} onClick={() => muda({ pagina: String(pagina - 1) })}>{t("Anterior", "Previous")}</button><span className="p t2 n">{t(`Página ${pagina} de ${paginas}`, `Page ${pagina} of ${paginas}`)}</span><button className="bt peq" disabled={pagina >= paginas} onClick={() => muda({ pagina: String(pagina + 1) })}>{t("Próxima", "Next")}</button></nav>;
}

export function Biblioteca({ itens, total, pagina, paginas, por, conta, op, pago, coleta }: { itens: Resumo[]; total: number; pagina: number; paginas: number; por: number; conta: Record<string, number>; op: Opcoes; pago: boolean; coleta: string }) {
  const { t, lang } = useT(); const { v, muda, indo, sp, limpar } = useFiltros(); const r = useRouter();
  const [mais, setMais] = useState(!!(v("dias") || v("checkout") || v("tag") || v("filtros"))); const [salvarAb, setSalvarAb] = useState(false); const tabela = v("vista") === "lista"; const cl = v("classe");
  const L = (k: keyof Opcoes) => op[k].map((x) => [x, k === "idioma" ? IDIOMAS[x]?.[lang] ?? x : rot(x, lang)] as [string, string]);
  const S = (k: string, rotulo: string, ops: [string, string][]) => <Seletor rotulo={rotulo} valor={v(k)} opcoes={ops} onMuda={(x) => muda({ [k]: x })} />;
  const ativos = ["q", "mercado", "idioma", "nicho", "tipo", "funil", "trafego", "checkout", "status", "dias", "tag", "faixa", "guardadas"].some((k) => v(k));
  return (
    <>
      <div className="cab"><div><h1>{v("ticket") === "low" ? "Low ticket" : cl === "black" ? "Black" : cl === "white" ? "White" : t("Ofertas", "Offers")}</h1><p>{v("ticket") === "low" ? t("Produtos digitais de até R$ 97 (ou US$ 37) com anúncio no ar.", "Digital products up to R$ 97 (or US$ 37) with live ads.") : cl === "white" ? t("Ofertas sem promessa de cura, ganho garantido ou antes e depois extremo. O risco de bloqueio costuma ser menor.", "Offers without cure claims, guaranteed income or extreme before/after. Ad-block risk is usually lower.") : cl === "black" ? t("Ofertas de promessa agressiva. Estude a estrutura; repetir a promessa pode bloquear sua conta e gerar processo.", "Offers with aggressive claims. Study the structure; repeating the claims can get your account blocked and bring legal trouble.") : t("Todas as ofertas monitoradas, com volume, tendência e funil.", "Every tracked offer, with volume, trend and funnel.")}</p></div>
        <div className="lin quebra"><button className="bt" onClick={() => pago ? setSalvarAb(true) : r.push("/planos")}>{t("Salvar busca", "Save search")}</button>{pago ? <a className="bt" href={`/api/exportar?${sp}`}>{t("Exportar", "Export")}</a> : <Link className="bt" href="/planos"><LockSimpleIcon size={17} />{t("Exportar", "Export")}</Link>}</div></div>
      <div className="tira"><div className="segm" role="group" aria-label={t("Classificação", "Class")}>{([["", t("Todas", "All"), conta.white + conta.black], ["white", "White", conta.white], ["black", "Black", conta.black]] as const).map(([k, l, n]) => <button key={k} aria-pressed={cl === k} onClick={() => muda({ classe: k })}>{l}<i className="n">{num(n, lang)}</i></button>)}</div>
        <div className="lin quebra"><button className={`bt peq ${v("guardadas") ? "ligado" : ""}`} aria-pressed={!!v("guardadas")} onClick={() => muda({ guardadas: v("guardadas") ? "" : "1" })}><HeartIcon size={16} weight={v("guardadas") ? "fill" : "regular"} />{t("Guardadas", "Saved")}</button><Seletor sempre rotulo={t("Ordenar por", "Sort by")} valor={v("ordem") || "teor"} onMuda={(x) => muda({ ordem: x === "teor" ? "" : x })} opcoes={[["teor", t("Maior força", "Strongest")], ["ads", t("Mais anúncios", "Most ads")], ["tracao", t("Subindo mais", "Rising fastest")], ["queda", t("Caindo mais", "Falling fastest")], ["novas", t("Mais recentes", "Newest")], ["dias", t("Mais tempo no ar", "Longest live")], ["nome", t("Nome", "Name")]]} />
          <div className="segm"><button aria-pressed={!tabela} aria-label={t("Cards", "Cards")} onClick={() => muda({ vista: "", pagina: v("pagina") })}><SquaresFourIcon size={17} /></button><button aria-pressed={tabela} aria-label={t("Tabela", "Table")} onClick={() => muda({ vista: "lista", pagina: v("pagina") })}><RowsIcon size={17} /></button></div></div></div>
      <div className="pilha" style={{ marginBottom: 20 }}><CampoBusca dica={pago ? t("Nome, anunciante, domínio ou trecho da copy", "Name, advertiser, domain or copy excerpt") : t("Nome, anunciante ou nicho", "Name, advertiser or niche")} />
        <div className="filtros">{S("faixa", t("Preço", "Price"), [["10", t("Até R$ 10", "Up to R$ 10")], ["27", "R$ 11 – 27"], ["47", "R$ 28 – 47"], ["97", "R$ 48 – 97"], ...(v("ticket") ? [] : [["98", t("Acima de R$ 97", "Over R$ 97")] as [string, string]])])}{S("tipo", t("Tipo", "Type"), L("tipo"))}{S("funil", t("Funil", "Funnel"), L("funil"))}{S("idioma", t("Idioma", "Language"), L("idioma"))}{S("trafego", t("Tráfego", "Traffic"), L("trafego"))}{S("nicho", t("Nicho", "Niche"), L("nicho"))}{S("status", "Status", Object.entries(STATUS).map(([k, x]) => [k, x[lang]]))}
          {mais && <>{S("mercado", t("Mercado", "Market"), [["BR", t("Brasil", "Brazil")], ["GL", t("Gringa", "Global")]])}{S("dias", t("Dias ativos", "Days live"), [["14", t("Até 14 dias", "Up to 14 days")], ["60", t("15 a 60 dias", "15 to 60 days")], ["61", t("Mais de 60 dias", "Over 60 days")]])}{S("checkout", "Checkout", L("checkout"))}{S("tag", "Tags", L("tag"))}</>}
          <button className="bt leve peq" onClick={() => setMais(!mais)} aria-expanded={mais}><FunnelSimpleIcon size={16} />{mais ? t("Menos filtros", "Fewer filters") : t("Mais filtros", "More filters")}</button>{ativos && <button className="bt leve peq" onClick={limpar}><XIcon size={14} />{t("Limpar", "Clear")}</button>}</div></div>
      <div className="tira"><p className="p t2"><b className="n" style={{ color: "var(--tinta)" }}>{num(total, lang)}</b> {total === 1 ? t("oferta", "offer") : t("ofertas", "offers")}, {t(`página ${pagina} de ${paginas}`, `page ${pagina} of ${paginas}`)}{indo && `, ${t("atualizando", "updating")}…`}</p><div className="lin p t2"><span>{coleta}</span><Seletor sempre rotulo={t("Por página", "Per page")} valor={String(por)} onMuda={(x) => muda({ por: x === "24" ? "" : x })} opcoes={["12", "24", "48"].map((x) => [x, t(`${x} por página`, `${x} per page`)])} /></div></div>
      {!itens.length ? <div className="vazio"><MagnifyingGlassIcon size={30} /><h2>{t("Nada com esses filtros", "Nothing matches these filters")}</h2><p>{t("Tire um filtro ou procure por outra palavra.", "Remove a filter or try another word.")}</p><button className="bt" onClick={limpar}>{t("Limpar filtros", "Clear filters")}</button></div>
        : !tabela ? <div className="fichas" style={{ opacity: indo ? 0.6 : 1 }}>{itens.map((x) => <Ficha key={`${x.id}${x.salva}`} o={x} />)}</div> : (
          <div className="rola" style={{ opacity: indo ? 0.6 : 1 }}><table className="tab"><thead><tr><th>{t("Oferta", "Offer")}</th><th>{t("Nicho", "Niche")}</th><th className="d">{t("Anúncios", "Ads")}</th><th className="d">{t("7 dias", "7 days")}</th><th>{t("Tendência", "Trend")}</th><th>{t("Força", "Strength")}</th><th>Status</th><th><span className="so-leitor">{t("Guardar", "Save")}</span></th></tr></thead><tbody>{itens.map((x) => <tr key={x.id}><td><div className="of"><Capa id={x.capa} tam={42} /><div style={{ minWidth: 0 }}><Link href={`/ofertas/${x.slug}`} prefetch={false} className="forte">{x.nome}</Link><div className="p t3">{!x.aberta && <LockSimpleIcon size={12} style={{ display: "inline", marginRight: 4 }} aria-label={t("Exige plano", "Plan required")} />}{x.anunciante}</div></div></div></td><td className="t2">{rot(x.nicho, lang)}</td><td className="d n forte">{num(x.ads, lang)}</td><td className="d forte"><Variacao v={x.var7} lang={lang} /></td><td><Spark pontos={x.spark} /></td><td><Teor teor={x.teor} partes={x.partes} lang={lang} /></td><td><Situacao status={x.status} lang={lang} /></td><td><Salvar key={String(x.salva)} id={x.id} salva={x.salva} icone /></td></tr>)}</tbody></table></div>)}
      <Paginas pagina={pagina} paginas={paginas} />
      <GuardarBusca aberto={salvarAb} fechar={() => setSalvarAb(false)} params={Object.fromEntries(sp)} />
    </>
  );
}
function GuardarBusca({ aberto, fechar, params }: { aberto: boolean; fechar: () => void; params: Record<string, string> }) {
  const { t } = useT(); const [n, setN] = useState(""); const { rodar, ocupado } = useAcao(); const avisar = useAviso();
  return <Dialogo aberto={aberto} fechar={fechar} titulo={t("Salvar esta busca", "Save this search")}><form className="pilha" onSubmit={(e) => { e.preventDefault(); rodar(() => salvarBusca(n, params), () => { fechar(); setN(""); avisar(t("Busca salva. Avisamos quando entrar oferta nova.", "Search saved. We'll alert you when new offers arrive.")); }); }}><label className="campo">{t("Nome", "Name")}<input className="ent" autoFocus value={n} onChange={(e) => setN(e.target.value)} placeholder={t("Pet no Brasil, subindo", "Rising pet offers")} /><small>{t("Guarda os filtros atuais e avisa quando uma oferta nova combinar.", "Keeps the current filters and alerts you when a new offer matches.")}</small></label><button className="bt forte" disabled={ocupado}>{t("Salvar busca", "Save search")}</button></form></Dialogo>;
}
export function PartesTeor({ o }: { o: Pick<Resumo, "partes"> }) {
  const { t } = useT();
  return <div className="partes">{([["volume", t("Volume", "Volume"), 35, "g1"], ["crescimento", t("Crescimento", "Growth"), 30, "g2"], ["constancia", t("Constância", "Consistency"), 20, "g3"], ["tempo", t("Tempo no ar", "Time live"), 15, "g4"]] as const).map(([k, l, m, g]) => <div key={k}><span className="t2">{l}</span><span className="tr"><i className={g} style={{ width: `${(o.partes[k] / m) * 100}%` }} /></span><span className="n p" style={{ textAlign: "right" }}>{o.partes[k]}<span className="t3">/{m}</span></span></div>)}</div>;
}
export function Ficha({ o }: { o: Resumo }) {
  const { t, lang } = useT();
  return <article className="ficha"><div className="capa"><Arte id={o.capa} /></div><span className="sobre-d"><Salvar id={o.id} salva={o.salva} icone /></span>
    <div className="c"><div><h3 className="duas-l"><Link href={`/ofertas/${o.slug}`} prefetch={false}>{o.nome}</Link></h3><p className="p t3 corta" style={{ marginTop: 4 }}>{!o.aberta && <LockSimpleIcon size={12} style={{ display: "inline", marginRight: 4 }} aria-label={t("Exige plano", "Plan required")} />}{rot(o.nicho, lang)}, {o.idioma}, {dataCurta(o.criado, lang)}</p></div>
      {o.aberta && o.preco && <div className="lin" style={{ gap: 7 }}><b className="n" style={{ fontSize: 17 }}>{o.preco}</b>{o.checkout && <span className="p t2 corta">{o.checkout}</span>}</div>}
      <div className="metr n"><span><b>{num(o.ads, lang)}</b> <span className="pp t2">ads</span></span><span className="p forte"><Variacao v={o.var7} lang={lang} /></span><Spark pontos={o.spark} w={62} h={24} /></div>
      <div className="lin p t2" style={{ gap: 9 }}><Classe classe={o.classe} /><span className="corta cresce">{rot(o.tipo, lang)}, {rot(o.funil, lang)}</span><Situacao status={o.status} lang={lang} /></div></div></article>;
}
