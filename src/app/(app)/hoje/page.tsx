import Link from "next/link"; import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr";
import { usuarioAtual } from "@/lib/auth"; import { todos, um } from "@/lib/db"; import { tr } from "@/lib/i18n"; import { escolher, resumir, type Resumo } from "@/lib/ofertas"; import { num, rot } from "@/lib/rotulos";
import { Arte, Variacao } from "@/components/Pecas";
export const metadata = { title: "Início" };
export default async function P() {
  const u = await usuarioAtual(); const { t, lang } = await tr(); const n = um("SELECT count(*) total, sum(demo) demo, sum(low) low FROM vitrine");
  if (!n.total) return <div className="vazio"><h1>{t("Nenhuma oferta por aqui ainda", "No offers here yet")}</h1><p>{t("Cadastre a primeira oferta ou importe um CSV para começar.", "Add the first offer or import a CSV to get started.")}</p>{u?.papel === "admin" && <Link className="bt forte" href="/admin/importar">{t("Importar ofertas", "Import offers")}</Link>}</div>;
  const so = n.low >= 8 ? "low=1 AND" : ""; const vai = n.low >= 8 ? "&ticket=low" : "";
  const maiores = n.low >= 8 ? escolher("WHERE low=1 AND EXISTS(SELECT 1 FROM criativos c WHERE c.oferta_id=ofertas.id) ORDER BY ads DESC LIMIT 8", u) : [];
  const sobe = escolher(`WHERE ${so} ads>=20 AND var7>0 ORDER BY EXISTS(SELECT 1 FROM criativos c WHERE c.oferta_id=ofertas.id) DESC, var7 DESC LIMIT 4`, u);
  const novas = n.demo ? [] : escolher(`WHERE ${so} ads>=${so ? 5 : 20} AND EXISTS(SELECT 1 FROM criativos c WHERE c.oferta_id=ofertas.id) ORDER BY criado DESC, id DESC LIMIT 8`, u);
  const minhas = u ? resumir(todos("SELECT o.* FROM quadro q JOIN vitrine o ON o.id=q.oferta_id WHERE q.usuario_id=? ORDER BY q.criado DESC LIMIT 4", u.id), u) : [];
  const Fila = ({ itens }: { itens: Resumo[] }) => <div className="quatro-c">{itens.map((o) => <Link key={o.id} href={`/ofertas/${o.slug}`}><span className="capa"><Arte id={o.capa} /></span><b className="corta">{o.nome}</b><span className="p t2 lin entre"><span className="corta">{o.aberta && o.preco ? `${o.preco}, ` : ""}{rot(o.nicho, lang)}</span>{o.var7 === null ? <span className="n">{num(o.ads, lang)} {t("anúncios", "ads")}</span> : <Variacao v={o.var7} lang={lang} />}</span></Link>)}</div>;
  return <div className="inicio">
    <section><h1>{t("O que você quer vender?", "What do you want to sell?")}</h1>
      <form action="/ofertas" role="search"><MagnifyingGlassIcon size={20} /><input name="q" type="search" required maxLength={100} aria-label={t("Buscar ofertas", "Search offers")} placeholder={t("Nicho, produto ou anunciante", "Niche, product or advertiser")} /><button className="bt forte grande">{t("Buscar", "Search")}</button></form>
      <nav className="ir" aria-label={t("Atalhos", "Shortcuts")}>{[["/ofertas?ticket=low", "Low ticket"], ["/ofertas?ticket=low&faixa=10", t("Até R$ 10", "Up to R$ 10")], ["/ofertas?mercado=BR", t("Ofertas do Brasil", "Brazil offers")], ["/ofertas?mercado=GL", t("Ofertas da gringa", "Global offers")], ["/ofertas?ordem=novas", t("Mais recentes", "Newest")], ["/peneira", t("Me mostre uma por vez", "Show me one at a time")]].map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}</nav></section>
    {maiores.length > 0 && <section><div className="tira"><h2>{t("Low ticket com mais anúncios", "Low ticket with the most ads")}</h2><Link className="link p" href="/ofertas?ticket=low&ordem=ads">{t("Ver todas", "See all")}</Link></div><Fila itens={maiores} /></section>}
    {novas.length > 0 && <section><div className="tira"><h2>{t("Chegaram agora", "Just arrived")}</h2><Link className="link p" href={`/ofertas?ordem=novas${vai}`}>{t("Ver todas", "See all")}</Link></div><Fila itens={novas} /></section>}
    {minhas.length > 0 && <section><div className="tira"><h2>{t("Continue de onde parou", "Pick up where you left off")}</h2><Link className="link p" href="/ofertas?guardadas=1">{t("Ver guardadas", "See saved")}</Link></div><Fila itens={minhas} /></section>}
    {sobe.length > 0 && <section><div className="tira"><h2>{t("Crescendo esta semana", "Growing this week")}</h2><Link className="link p" href="/tendencias">{t("Ver o que está em alta", "See what's trending")}</Link></div><Fila itens={sobe} /></section>}
    {n.demo > 0 && <p className="pp t3">{t("Dados de demonstração: marcas e números inventados.", "Demo data: made-up brands and numbers.")}</p>}
  </div>;
}
