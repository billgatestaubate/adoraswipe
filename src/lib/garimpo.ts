/** Leitura e classificação dos anúncios da Biblioteca da Meta. Só funções puras, sem banco nem rede. */
export type Midia = { tipo: "video" | "imagem"; url: string; capa: string };
export type Anuncio = {
  id: string; pagina: string; nome: string; copias: number; inicio: string; texto: string; titulo: string; link: string; curtidas: number;
  midia: Midia | null; midias: Midia[];
};
const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function achar(o: any, f: (o: any) => boolean, c: any[] = []): any[] {
  if (o && typeof o === "object") { if (f(o)) c.push(o); else for (const v of Object.values(o)) achar(v, f, c); }
  return c;
}
/** Textos com variável de catálogo ({{product.name}}) não servem para nada fora do Facebook. */
const limpo = (s: unknown) => (typeof s === "string" && !s.includes("{{") ? s.trim() : "");

function converter(a: any): Anuncio | null {
  const s = a.snapshot; const pagina = String(a.page_id ?? s.page_id ?? "");
  if (!/^\d+$/.test(pagina) || a.is_active === false) return null;
  const cartoes: any[] = s.cards ?? []; const c = cartoes[0] ?? {};
  // Carrossel tem uma mídia por cartão. Vídeo vem primeiro, porque é o que mais ensina.
  const midias: Midia[] = [...(s.videos ?? []), ...(s.images ?? []), ...cartoes].flatMap((x): Midia[] => x.video_sd_url || x.video_hd_url ? [{ tipo: "video", url: x.video_sd_url || x.video_hd_url, capa: x.video_preview_image_url || "" }] : x.resized_image_url || x.original_image_url ? [{ tipo: "imagem", url: x.resized_image_url || x.original_image_url, capa: "" }] : []).sort((x, y) => Number(y.tipo === "video") - Number(x.tipo === "video"));
  return {
    id: String(a.ad_archive_id), pagina, nome: limpo(a.page_name ?? s.page_name), copias: Math.max(1, Number(a.collation_count) || 1),
    inicio: a.start_date ? new Date(a.start_date * 1000).toISOString().slice(0, 10) : "",
    texto: limpo(s.body?.text) || limpo(c.body), titulo: limpo(s.title) || limpo(c.title), link: s.link_url || c.link_url || "", curtidas: Number(s.page_like_count) || 0,
    midia: midias[0] ?? null, midias,
  };
}
/** Recebe os blocos JSON da página e das respostas de rolagem. `total` fica nulo quando a Meta não mandou resultado. */
export function lerBlocos(blocos: string[]) {
  const mapa = new Map<string, Anuncio>(); let total: number | null = null, captcha = false;
  for (const b of blocos) {
    if (b.includes('"xfb_ad_library_is_captcha_required":true')) captcha = true;
    if (!b.includes("search_results_connection")) continue;
    for (const linha of [b, ...b.split("\n")]) {
      let j: any; try { j = JSON.parse(linha); } catch { continue; }
      for (const r of achar(j, (o) => o.search_results_connection)) {
        const n = r.search_results_connection.count; if (total === null && typeof n === "number") total = n;
        for (const x of achar(r.search_results_connection, (o) => o.ad_archive_id && o.snapshot)) { const a = converter(x); if (a && !mapa.has(a.id)) mapa.set(a.id, a); }
      }
      break;
    }
  }
  return { total, captcha, anuncios: [...mapa.values()] };
}

// Destinos que não são página de oferta: redes sociais, conversa, lojas de aplicativo e grandes marcas de varejo.
const FORA = /(^|\.)(facebook|fb|instagram|whatsapp|messenger|threads|youtube|tiktok|google|apple|linkedin|t|wa|telegram|appsflyer|onelink|amazon|mercadolivre|mercadolibre|shopee|magazineluiza|magalu|americanas|casasbahia|shein|temu|aliexpress|netflix|spotify|ifood|uber|walmart|target)\.(com|me|be|gl|co|net)(\.\w{2})?$/;
export function dominioDe(link: string) {
  try { const u = new URL(link); const h = u.hostname.replace(/^www\./, "").toLowerCase(); return /^https?:$/.test(u.protocol) && !link.includes("{{") && h.includes(".") && !FORA.test(h) ? h : ""; } catch { return ""; }
}
// Marcas e instituições conhecidas: anunciam muito, mas não são oferta para estudar.
const MARCAS = /(^|\.)(alibaba|shopify|havan|grupoboticario|boticario|unicef|loovi|openenglish|nyfa|hbomax|max|audible|gandhi|zenvia|aiwa|brasilparalelo|natura|avon|renner|riachuelo|cea|marisa|centauro|netshoes|nike|adidas|olympikus|dafiti|kabum|pontofrio|extra|carrefour|paodeacucar|assai|leroymerlin|madeiramadeira|mobly|petz|petlove|cobasi|drogasil|drogaraia|paguemenos|nubank|itau|bradesco|santander|bancodobrasil|bb|caixa|inter|c6bank|picpay|mercadopago|pagbank|serasa|vivo|claro|tim|oi|sky|globoplay|globo|disneyplus|primevideo|deezer|rappi|99app|airbnb|booking|decolar|cvc|latam|latamairlines|voeazul|voegol|duolingo|babbel|udemy|coursera|alura|estacio|anhanguera|unopar|unip|uninter|kroton|pitagoras|wizard|cna|ccaa|wiseup|samsung|motorola|xiaomi|lg|dell|lenovo|microsoft|canva|wix|hostinger|godaddy|hotmart|kiwify|eduzz|coca-?cola|nestle|unilever|loreal|loreal-paris|sephora|oboticario|quintoandar|zapimoveis|olx|webmotors|localiza|etsy|ebay|costco|homedepot|lowes|hobbylobby|michaels|scholastic|wwf|greenpeace|msf|cruzvermelha|worldvision|visaomundial|actionaid)\.(com|org|net|edu|tv|io|me|ai)(\.\w{2})?$/;
/** Marca grande ou órgão público. Página com milhões de curtidas também conta, a não ser que venda por checkout de infoproduto. */
export function marcaGrande(dominio: string, curtidas = 0, checkout = "") {
  return MARCAS.test(dominio) || /\.(gov|mil|jus|leg)(\.\w{2})?$/.test(dominio) || (curtidas >= 3e6 && (!checkout || checkout === "Shopify"));
}
export function semParametros(link: string) { try { const u = new URL(link); return u.origin + u.pathname; } catch { return ""; } }

/** Nicho por palavras do anúncio, sem acento. O nicho do termo buscado pesa, mas um texto claramente de outro assunto ganha. */
const NICHOS: [string, RegExp][] = [
  ["Espiritualidade", /\b(biblic\w*|biblia|crista[os]?|cristao|catequ\w+|ministerio infantil|culto|ebd|evangeli\w+|salmos?|oracao|oracoes|jesus|deus|igreja|fe em|prayers?|bible|psalms?|oracion\w*|tarot|taro|umbanda|orixas?|anjos?)\b/g],
  ["Educacional", /\b(alfabetiza\w*|pedagog\w+|professor(a|es|as)?|escola(r|res)?|alunos?|caligrafia|leitura|apostilas?|atividades|bncc|psicopedagog\w+|autis\w+|tdah|dislexia|coordenacao motora|concursos?|enem|homeschool\w*|worksheets?|teachers?|reading|maestr[ao]s?)\b/g],
  ["Emagrecimento", /\b(emagre\w+|perder peso|dieta|barriga|gordura|proteic\w+|proteinas?|jejum|low carb|weight loss|lose weight|belly|keto|bajar de peso|adelgazar)\b/g],
  ["Renda extra", /\b(renda extra|ganhar dinheiro|trabalh(ar|e) (em|de) casa|vender|lucr\w+|fatur\w+|side hustle|extra income|make money|ingresos extra|ganar dinero)\b/g],
  ["Finanças", /\b(investi\w+|dividas?|orcamento|planilha financeira|bolsa de valores|trader|cripto\w*|budget\w*|debts?|credit score)\b/g],
  ["Culinária", /\b(receitas?|bolos?|confeit\w+|doces?|massas?|paes|pao|marmitas?|recipes?|baking|recetas?|reposteria|pasteler\w+)\b/g],
  ["Relacionamento", /\b(relacionamentos?|casamento|conquist\w+|ex namorad\w+|reconquist\w+|casal|casais|marriage|relationships?|your ex|pareja|matrimonio)\b/g],
  ["Beleza", /\b(unhas?|maquiagem|cabelos?|cilios|sobrancelhas?|skincare|pele|estetica|manicure|makeup|hair|belleza|unas)\b/g],
  ["Idiomas", /\b(ingles|espanhol|frances|fluen(cia|te)|idiomas?|learn (english|spanish)|vocabular\w+)\b/g],
  ["Pet", /\b(caes|cao|cachorr\w+|gatos?|filhotes?|adestra\w+|pets?|dogs?|pupp(y|ies)|cats?|perros?)\b/g],
  ["Dores", /\b(dor(es)? (n[ao]s?|de|cronic\w+|lombar)|joelhos?|coluna|artrose|artrite|ciatico|back pain|knees?|joints?|dolor)\b/g],
  ["Ansiedade", /\b(ansiedade|ansios\w+|panico|anxiety|anxious|ansiedad)\b/g],
  ["Sono", /\b(insonia|dormir melhor|sono|insomnia|sleep)\b/g],
  ["Hobby", /\b(croche|trico|amigurumis?|violao|guitarra|teclado|desenh(o|ar)|pintura|bordado|costura|marcenaria|artesanato|crochet|guitar|woodworking|sewing|watercolor|tejido)\b/g],
  ["Negócios", /\b(empreended\w+|empresas?|gestao|trafego pago|marketing|clientes|small business|leads|negocios?)\b/g],
];
export const NOMES_NICHOS = NICHOS.map(([n]) => n);
export function classificarNicho(texto: string, doTermo = "") {
  const t = semAcento(texto); let melhor = doTermo || "Outros", nota = 0;
  for (const [n, re] of NICHOS) {
    // Conta palavras diferentes: repetir a mesma dez vezes não prova assunto.
    const p = new Set(t.match(re) ?? []).size + (n === doTermo ? 2 : 0);
    if (p > nota) { melhor = n; nota = p; }
  }
  return melhor;
}
export function idiomaDe(texto: string, padrao: string) {
  const t = semAcento(texto); const n = (re: RegExp) => t.match(re)?.length ?? 0;
  const p = { PT: n(/\b(voce|nao|para|com|uma|seu|sua|mais|e o|em)\b/g), EN: n(/\b(the|and|you|your|with|for|is|this|to)\b/g), ES: n(/\b(el|los|las|con|una|tu|para|y|es|mas|del)\b/g) };
  const [a, b] = Object.entries(p).sort((x, y) => y[1] - x[1]);
  return a[1] > b[1] ? a[0] : padrao;
}
/** Preço da oferta. Prefere o valor depois de "por", ignora o riscado ("de R$ 197") e o valor de parcela. */
export function precoDe(texto: string) {
  const achados = [...texto.matchAll(/(\bpor|\bs[oó]|apenas|only|just|solo)?[\s:]*(\d+\s*x\s*(?:de)?\s*|\bde\s*)?(R\$|US\$|\$)\s?(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)(?!\d)(?!\s*(?:mil\b|milh|bi\b|k\b))/gi)]
    .filter((m) => !m[2]).map((m) => ({ forte: !!m[1], moeda: m[3], valor: m[4].replace(/[.,]00$/, "") })).filter((x) => !/^0+([.,]0+)?$/.test(x.valor));
  const x = achados.find((a) => a.forte) ?? achados[0];
  return x ? `${x.moeda === "$" ? "US$" : x.moeda} ${x.valor}` : "";
}
/** Número do preço, aceitando "1.297", "27,90" e "9.90". */
export function valorDe(preco: string) {
  const n = /\d[\d.,]*/.exec(preco)?.[0]; if (!n) return 0;
  const [, i, c] = /^(.*?)(?:[.,](\d{2}))?$/.exec(n)!; return Number(i.replace(/[.,]/g, "")) + Number(c ?? 0) / 100;
}
/** Até quanto conta como low ticket. */
export const TETO_LOW = { "R$": 97.99, "US$": 37.99 };
const INFO = /^(Hotmart|Kiwify|Eduzz|Monetizze|Braip|PerfectPay|Cakto|Ticto|Kirvano|Greenn|Lastlink|ClickBank|Digistore24)$/;
const DIGITAL = /\b(pdfs?|e-?books?|apostilas?|imprimir|imprim\w+|imprima|arquivos?|digita(l|is)|download|baix(e|ar)|acesso (imediato|vitalicio)|receba (no|por) (e-?mail|whatsapp)|cursos?|aulas?|planilhas?|planners?|moldes?|templates?|editave(l|is)|canva|metodo|guia|mapas mentais|atividades|receitas|modelos (prontos|de)|artes (prontas|para|digitais)|pack|devocional|printables?|worksheets?|instant access|course|patterns?)\b/;
const NAO_DIGITAL = /\b(graduacao|mensalidades?|por mes|\/mes|imove(l|is)|apartamentos?|consorcio|frete|entregamos|enviamos para todo|envio para todo|livro fisico|capa dura|adesivos|filamentos?|livros, biblias|loja fisica|entrega (rapida|em)|free shipping|ships|tamanhos? (p|pp|unico))\b/;
/** Produto digital barato: preço conhecido dentro do teto e sinal de que é entregue pela internet. */
export function lowTicket(o: { preco: string; tipo: string; checkout: string; texto: string }) {
  const v = valorDe(o.preco), teto = o.preco.startsWith("US$") ? TETO_LOW["US$"] : TETO_LOW["R$"];
  if (v < 1 || v > teto || o.tipo === "Físico" || o.tipo === "Nutracêutico") return false;
  if (INFO.test(o.checkout)) return true;
  const t = semAcento(o.texto); return !NAO_DIGITAL.test(t) && DIGITAL.test(t);
}
const CHECKOUTS: [string, RegExp][] = [["Hotmart", /hotmart\.com/], ["Kiwify", /kiwify\.com/], ["Eduzz", /eduzz\.com|sun\.eduzz/], ["Monetizze", /monetizze\.com/], ["Braip", /braip\.com/], ["PerfectPay", /perfectpay\.com/], ["Cakto", /cakto\.com/], ["Ticto", /ticto\.(app|com)/], ["Kirvano", /kirvano\.com/], ["Greenn", /greenn\.com/], ["Lastlink", /lastlink\.com/], ["Yampi", /yampi\.com/], ["ClickBank", /clickbank\.net/], ["Digistore24", /digistore24\.com/], ["ThriveCart", /thrivecart\.com/], ["Stripe", /(buy|checkout)\.stripe\.com/], ["Shopify", /cdn\.shopify\.com|myshopify\.com/]];
export const checkoutDe = (s: string) => CHECKOUTS.find(([, re]) => re.test(s.toLowerCase()))?.[0] ?? "";
export function funilDe(link: string, html: string) {
  const l = link.toLowerCase(), h = html.toLowerCase();
  if (/quiz|inlead\.|xquiz|typebot/.test(l) || /inlead\.(digital|cloud)|typebot\.io|xquiz/.test(h)) return "Quiz";
  if (/advertorial|\/adv\b|noticia/.test(l)) return "Advertorial";
  if (/vsl/.test(l) || /converteai\.net|vturb|smartplayer|pandavideo|wistia/.test(h)) return "VSL";
  if (/webinar|masterclass|aula-gratuita/.test(l)) return "Webinar";
  if (/cdn\.shopify\.com/.test(h)) return "Página de produto";
  return "Página de vendas";
}
export function tipoDe(texto: string, html: string) {
  const t = semAcento(texto);
  if (/\b(pdf|e-?books?|apostilas?|curso|aulas?|imprimir|download|acesso imediato|kit digital|printables?|course|planilhas?|metodo)\b/.test(t)) return "Infoproduto";
  if (/\b(capsulas?|suplementos?|gotas|gummies|capsules|supplement|drops)\b/.test(t)) return "Nutracêutico";
  if (/\b(frete gratis|entrega (gratis|em)|free shipping|envio gratis)\b/.test(t) || /cdn\.shopify\.com/.test(html)) return "Físico";
  if (/\b(baixe o app|aplicativo|download the app)\b/.test(t)) return "Aplicativo";
  return "Infoproduto";
}
const LOCAL = /\b(matriculas? (abertas?|20\d\d)|rematriculas?|agende (sua|uma|a sua) (visita|consulta|avaliacao)|venha (nos )?conhecer|nossas? (unidades?|escola|clinica|loja fisica)|ensino medio|vestibular|concurso de bolsas|visite (a|nossa))\b/;
const PRODUTO = /\b(pdf|e-?books?|apostilas?|kits?|combos?|cursos?|metodos?|baixe|baixar|imprimir|imprimivel|planners?|planilhas?|moldes|receitas|compre|comprar|garanta|garantia|desconto|frete gratis|acesso (imediato|vitalicio)|bonus|download|printables?|course|guide|buy|order now|free shipping|discount|instant access|recetas|compra|descuento|envio gratis|acceso inmediato)\b/g;
/** Separa oferta de anúncio institucional: precisa de preço, checkout, funil de venda ou duas palavras de produto. Negócio local só passa com checkout. */
export function pareceOferta(texto: string, x: { preco: string; checkout: string; funil: string }) {
  if (x.checkout) return true;
  const t = semAcento(texto); if (LOCAL.test(t)) return false;
  return !!x.preco || x.funil !== "Página de vendas" || new Set(t.match(PRODUTO) ?? []).size >= 2;
}
/** O texto fala mesmo do termo buscado? Compara o começo de cada palavra, para aceitar plural e flexão. */
export function falaDe(texto: string, termo: string) {
  const t = semAcento(texto), p = semAcento(termo).split(/[^a-z0-9]+/).filter((x) => x.length > 3);
  return p.length > 0 && p.every((x) => t.includes(x.slice(0, 5)));
}
/** Domínio mais usado pelo anunciante, contando as cópias de cada anúncio. */
export function principal(anuncios: Anuncio[]) {
  const n = new Map<string, number>(); for (const a of anuncios) { const d = dominioDe(a.link); if (d) n.set(d, (n.get(d) ?? 0) + a.copias); }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}
/** Fila de criativos para guardar: primeiro um de cada texto, depois os outros anúncios e por fim os cartões extras. Sem repetir arquivo. */
export function filaDeCriativos(ads: Anuncio[], nome: string) {
  const vistos = new Set<string>(), textos = new Set<string>(); const niveis: { midia: Midia; titulo: string }[][] = [[], [], []];
  for (const a of ads) a.midias.forEach((m, i) => {
    let k = m.url; try { k = new URL(m.url).pathname; } catch { return; }
    if (vistos.has(k)) return; vistos.add(k);
    niveis[i ? 2 : textos.has(a.texto) ? 1 : 0].push({ midia: m, titulo: gancho(a.texto, a.titulo || nome) }); textos.add(a.texto);
  });
  return niveis.flat();
}
/** Variante de vídeo mais próxima de 480 linhas: boa de assistir e leve de guardar. */
export function melhorVariante(m3u8: string, base: string) {
  const l = m3u8.split(/\r?\n/); const v: { url: string; dif: number }[] = [];
  l.forEach((x, i) => { const r = /^#EXT-X-STREAM-INF:.*RESOLUTION=(\d+)x(\d+)/.exec(x); if (r && l[i + 1]) v.push({ url: new URL(l[i + 1], base).href, dif: Math.abs(Math.max(+r[1], +r[2]) - 854) }); });
  return v.sort((a, b) => a.dif - b.dif)[0]?.url ?? (m3u8.includes("#EXTINF") ? base : "");
}
export const duracaoHLS = (m3u8: string) => [...m3u8.matchAll(/#EXTINF:([\d.]+)/g)].reduce((s, m) => s + Number(m[1]), 0);
/** Endereço do player do YouTube, Vimeo, Wistia ou Panda. Vazio quando não é um deles. */
export function embutido(src: string) {
  let u: URL; try { u = new URL(src); } catch { return ""; }
  const yt = /(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname) && /^\/embed\/([\w-]{11})/.exec(u.pathname)?.[1]; if (yt) return `https://www.youtube-nocookie.com/embed/${yt}`;
  const vi = u.hostname === "player.vimeo.com" && /^\/video\/(\d+)/.exec(u.pathname)?.[1]; if (vi) { const h = u.searchParams.get("h"); return `https://player.vimeo.com/video/${vi}${h && /^\w+$/.test(h) ? `?h=${h}` : ""}`; }
  const wi = u.hostname === "fast.wistia.net" && /^\/embed\/iframe\/(\w+)/.exec(u.pathname)?.[1]; if (wi) return `https://fast.wistia.net/embed/iframe/${wi}`;
  const pa = u.hostname.endsWith(".tv.pandavideo.com.br") && u.searchParams.get("v"); return pa && /^[\w-]+$/.test(pa) ? `https://${u.hostname}/embed/?v=${pa}` : "";
}
/** Primeira frase do anúncio, para dar nome ao criativo. */
export function gancho(texto: string, reserva: string) {
  const l = texto.split("\n").map((x) => x.trim()).find((x) => /\p{L}{3}/u.test(x)) || reserva;
  return l.length > 110 ? l.slice(0, 107).replace(/\s+\S*$/, "") + "…" : l;
}
