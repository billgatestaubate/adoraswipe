import test from "node:test";
import assert from "node:assert/strict";
import * as G from "../src/lib/garimpo.ts";

const an = (id: string, x: object = {}, s: object = {}) => ({ ad_archive_id: id, page_id: "77", page_name: "Kit Kids", collation_count: null, is_active: true, start_date: 1780038000, ...x, snapshot: { body: { text: "Atividades" }, title: "Kit", link_url: "https://kit.com/x?utm=1", images: [], videos: [], cards: [], ...s } });
const bloco = (ads: object[], count: number) => JSON.stringify({ data: { ad_library_main: { search_results_connection: { count, edges: [{ node: { collated_results: ads } }] } } } });

test("lê total e anúncios sem repetir entre blocos", () => {
  const r = G.lerBlocos([bloco([an("1"), an("2", { is_active: false })], 16), "lixo search_results_connection", bloco([an("1"), an("3")], 99)]);
  assert.equal(r.total, 16); assert.deepEqual(r.anuncios.map((a) => a.id), ["1", "3"]); assert.equal(r.anuncios[0].inicio, "2026-05-29"); assert.equal(r.anuncios[0].copias, 1);
});
test("sem resultado, o total é nulo e não zero", () => { assert.equal(G.lerBlocos(["{}"]).total, null); assert.equal(G.lerBlocos([bloco([], 0)]).total, 0); });
test("percebe pedido de captcha", () => assert.equal(G.lerBlocos(['{"xfb_ad_library_is_captcha_required":true}']).captcha, true));
test("carrossel usa o primeiro cartão e ignora variável de catálogo", () => {
  const [a] = G.lerBlocos([bloco([an("1", {}, { body: { text: "{{product.brand}}" }, title: null, link_url: null, cards: [{ body: "Texto", title: "T", link_url: "https://a.com", resized_image_url: "https://x.fbcdn.net/i.jpg" }] })], 1)]).anuncios;
  assert.equal(a.texto, "Texto"); assert.equal(a.link, "https://a.com"); assert.equal(a.midia?.tipo, "imagem");
});
test("rede social e marketplace não contam como página de oferta", () => {
  for (const u of ["https://www.instagram.com/x", "https://api.whatsapp.com/send", "https://wa.me/55", "https://www.amazon.com.br/x", "https://t.me/a", "javascript:alert(1)", "http://{{x}}.com"]) assert.equal(G.dominioDe(u), "", u);
  assert.equal(G.dominioDe("https://www.budget.com/a"), "budget.com"); assert.equal(G.dominioDe("https://kit.meu.com.br/a"), "kit.meu.com.br");
});
test("nicho: termo pesa, mas o texto claro ganha", () => {
  assert.equal(G.classificarNicho("Apostila com atividades bíblicas para o ministério infantil, culto e EBD. Jesus!"), "Espiritualidade");
  assert.equal(G.classificarNicho("Kit de alfabetização para professores"), "Educacional");
  assert.equal(G.classificarNicho("Receitas de bolos, doces e confeitaria para vender", "Educacional"), "Culinária");
  assert.equal(G.classificarNicho("compre agora", "Pet"), "Pet"); assert.equal(G.classificarNicho("compre agora"), "Outros");
});
test("preço ignora parcela e valor riscado", () => {
  assert.equal(G.precoDe("De R$ 197 por apenas R$ 27,90 hoje"), "R$ 27,90"); assert.equal(G.precoDe("12x de R$ 9,70 ou R$ 97,00 à vista"), "R$ 97");
  assert.equal(G.precoDe("Only $17 today"), "US$ 17"); assert.equal(G.precoDe("sem preço"), "");
});
test("checkout, funil e idioma", () => {
  assert.equal(G.checkoutDe('href="https://pay.kiwify.com.br/x"'), "Kiwify"); assert.equal(G.funilDe("https://a.com/quiz-1", ""), "Quiz"); assert.equal(G.funilDe("https://a.com", "scripts.converteai.net"), "VSL"); assert.equal(G.funilDe("https://a.com", ""), "Página de vendas");
  assert.equal(G.idiomaDe("Get the best plans for your home and you will love this", "PT"), "EN"); assert.equal(G.idiomaDe("", "PT"), "PT");
});
test("escola e negócio local não entram como oferta", () => {
  const n = { preco: "", checkout: "", funil: "Página de vendas" };
  assert.equal(G.pareceOferta("Matrículas abertas! Curso e kit do aluno, garanta sua vaga", n), false);
  assert.equal(G.pareceOferta("Há 32 anos fazendo parte da vida de milhares de famílias", n), false);
  assert.equal(G.pareceOferta("Baixe agora a apostila em PDF", n), true); assert.equal(G.pareceOferta("Uma história", { ...n, checkout: "Kiwify" }), true);
});
test("etiqueta só vale quando o anúncio fala do termo", () => {
  assert.equal(G.falaDe("Coordenação com letras pontilhadas, coleção cursiva", "letra cursiva"), true); assert.equal(G.falaDe("Planner interativo e terapêutico", "letra cursiva"), false);
  assert.equal(G.falaDe("Atividade para imprimir", "atividades para imprimir"), true);
});
test("marca grande e órgão público ficam de fora", () => {
  for (const d of ["m.alibaba.com", "havan.com.br", "revendedores.grupoboticario.com.br", "help.unicef.org", "se.gov.br", "program.nyfa.edu"]) assert.equal(G.marcaGrande(d), true, d);
  for (const d of ["maesquetreinam.com.br", "atividadescursiva.com", "extraordinario.com.br", "maxima.com"]) assert.equal(G.marcaGrande(d), false, d);
  assert.equal(G.marcaGrande("x.com.br", 5e6), true); assert.equal(G.marcaGrande("x.com.br", 5e6, "Hotmart"), false);
});
test("lê variantes, duração e players da VSL", () => {
  const m = "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1,RESOLUTION=1280x720\na.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=1,RESOLUTION=272x480\nb.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=1,RESOLUTION=842x480\nc.m3u8";
  assert.equal(G.melhorVariante(m, "https://x.com/v/main.m3u8"), "https://x.com/v/c.m3u8"); assert.equal(G.duracaoHLS("#EXTINF:6.5,\na\n#EXTINF:3.5,"), 10);
  assert.equal(G.embutido("https://www.youtube.com/embed/abcdefghijk?autoplay=1"), "https://www.youtube-nocookie.com/embed/abcdefghijk"); assert.equal(G.embutido("https://player.vimeo.com/video/123?h=ab1&x=2"), "https://player.vimeo.com/video/123?h=ab1"); assert.equal(G.embutido("https://mal.com/embed/abcdefghijk"), "");
});
test("low ticket: digital, barato e com preço certo", () => {
  assert.equal(G.precoDe("entrada de só R$ 37 mil"), ""); assert.equal(G.valorDe("R$ 1.297"), 1297); assert.equal(G.valorDe("R$ 27,90"), 27.9); assert.equal(G.valorDe("US$ 9.90"), 9.9); assert.equal(G.valorDe("US$ 4,000"), 4000); assert.equal(G.valorDe("R$ 10"), 10); assert.equal(G.valorDe(""), 0);
  const o = { preco: "R$ 27", tipo: "Infoproduto", checkout: "", texto: "Apostila em PDF" };
  assert.equal(G.lowTicket(o), true); assert.equal(G.lowTicket({ ...o, preco: "" }), false); assert.equal(G.lowTicket({ ...o, preco: "R$ 197" }), false); assert.equal(G.lowTicket({ ...o, preco: "US$ 47" }), false);
  assert.equal(G.lowTicket({ ...o, tipo: "Físico" }), false); assert.equal(G.lowTicket({ ...o, texto: "Etiquetas para a escola" }), false); assert.equal(G.lowTicket({ ...o, texto: "Graduação a distância, aulas online" }), false); assert.equal(G.lowTicket({ ...o, texto: "Oi", checkout: "Kiwify" }), true);
});
test("fila de criativos: carrossel inteiro, vídeo na frente e sem repetir arquivo", () => {
  const img = (n: string) => ({ resized_image_url: `https://x.fbcdn.net/${n}.jpg?oh=${Math.random()}` });
  const { anuncios } = G.lerBlocos([bloco([an("1", {}, { cards: [img("a"), img("b"), { video_sd_url: "https://x.fbcdn.net/v.mp4" }] }), an("2", {}, { images: [img("a")] }), an("3", {}, { body: { text: "Outro texto" }, images: [img("c")] })], 3)]);
  assert.deepEqual(G.filaDeCriativos(anuncios, "Kit").map((x) => x.midia.url.replace(/.*\/|\?.*/g, "")), ["v.mp4", "c.jpg", "a.jpg", "b.jpg"]);
});
