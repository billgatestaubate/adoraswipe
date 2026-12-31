import type { DatabaseSync } from "node:sqlite";
import { calcular, somaDias, type Coleta } from "./metricas";

/** Dados de demonstração: marcas, domínios (.example) e números são inventados. Apague em Admin > Dados. */
type Forma = "sobe" | "firme" | "cai" | "nova" | "onda";
type L = [nome: string, anunciante: string, mercado: "BR" | "GL", idioma: "PT" | "EN" | "ES", nicho: string, classe: "white" | "black", tipo: string, funil: string,
  trafego: string, checkout: string, preco: string, forma: Forma, ads: number, dias: number, gancho: string, mecanismo: string, publico: string];

const LISTA: L[] = [
  ["Planilha do Mês Tranquilo", "Casa em Ordem", "BR", "PT", "Finanças", "white", "Infoproduto", "Página de vendas", "Meta", "Kiwify", "R$ 37", "sobe", 412, 48, "O salário cai dia 5. Dia 12 você já não sabe para onde foi.", "um fechamento de 10 minutos por semana", "famílias que ganham até 3 salários"],
  ["Crochê que Vende na Feira", "Ateliê Dona Nina", "BR", "PT", "Renda extra", "white", "Infoproduto", "VSL", "Meta", "Hotmart", "R$ 47", "sobe", 268, 63, "Três peças que saem da banca antes do meio-dia.", "a tabela de preço por hora de linha", "artesãs que cobram barato demais"],
  ["Pão de Casca Alta", "Forno de Bairro", "BR", "PT", "Culinária", "white", "Infoproduto", "Página de vendas", "Meta", "Hotmart", "R$ 67", "firme", 534, 121, "Seu pão murcha porque o vapor sai cedo demais.", "a panela fechada nos primeiros 20 minutos", "quem já tentou fermentação natural e desistiu"],
  ["Inglês de Balcão", "Fala Fácil Cursos", "BR", "PT", "Idiomas", "white", "Assinatura", "Quiz", "TikTok", "Eduzz", "R$ 29/mês", "sobe", 731, 39, "Você não precisa de gramática para atender um gringo.", "40 frases de atendimento repetidas em situação real", "garçons, recepcionistas e motoristas"],
  ["Cão Calmo no Portão", "Escola Quatro Patas", "BR", "PT", "Pet", "white", "Infoproduto", "VSL", "Meta", "Hotmart", "R$ 57", "firme", 389, 97, "Ele não late por raiva. Late porque acha que o trabalho é dele.", "o exercício do tapete antes da campainha", "donos de cães que latem para visita"],
  ["Violão em 12 Músicas", "Corda Solta", "BR", "PT", "Hobby", "white", "Infoproduto", "VSL", "YouTube", "Kiwify", "R$ 79", "cai", 143, 204, "Com quatro acordes você toca metade do churrasco.", "a troca de acorde sem tirar o dedo-guia", "adultos que largaram o violão"],
  ["Protocolo Joelho Leve", "Movimento Diário", "BR", "PT", "Dores", "black", "Nutracêutico", "VSL", "Meta", "Monetizze", "R$ 197", "sobe", 1184, 27, "Subir escada voltou a ser só subir escada.", "a rigidez matinal como sinal de falta de lubrificação", "pessoas acima de 55 anos"],
  ["Chá das Nove", "Folha Serena", "BR", "PT", "Emagrecimento", "black", "Nutracêutico", "Advertorial", "Taboola", "Braip", "R$ 147", "onda", 962, 74, "O horário do chá importa mais do que o chá.", "a janela da noite em que a fome engana", "mulheres de 40 a 60 anos"],
  ["Oração das Três Portas", "Luz da Manhã", "BR", "PT", "Espiritualidade", "black", "Infoproduto", "VSL", "Meta", "PerfectPay", "R$ 27", "sobe", 1507, 33, "Reze antes de abrir a porta de casa, não depois.", "uma oração curta para cada saída do dia", "público religioso que busca rotina de fé"],
  ["Mapa do Amor Tranquilo", "Constelar", "BR", "PT", "Relacionamento", "black", "Infoproduto", "Quiz", "TikTok", "Kiwify", "R$ 19", "sobe", 873, 18, "Seu signo não explica o sumiço dele. O horário das mensagens explica.", "o padrão de resposta em 7 dias", "mulheres solteiras de 25 a 40 anos"],
  ["Edital Descomplicado", "Banca Aberta", "BR", "PT", "Educacional", "white", "Assinatura", "Página de vendas", "Google", "Hotmart", "R$ 39/mês", "firme", 296, 158, "Leia o edital de trás para frente.", "o estudo por peso de questão", "concurseiros que trabalham o dia todo"],
  ["Lanche Pronto Escola", "Cozinha da Lu", "BR", "PT", "Culinária", "white", "Infoproduto", "Página de vendas", "Meta", "Kiwify", "R$ 24", "nova", 58, 9, "Cinco lancheiras feitas no domingo, sem lancheira triste na sexta.", "a base única de massa que vira cinco lanches", "mães e pais de crianças de 4 a 10 anos"],
  ["Unha Blindada", "Studio Vermelho", "BR", "PT", "Beleza", "white", "Infoproduto", "VSL", "Meta", "Hotmart", "R$ 97", "sobe", 447, 52, "A esmaltação descasca no preparo, não no esmalte.", "a limpeza em três tempos da lâmina", "manicures iniciantes"],
  ["Horta de Varanda", "Verde Perto", "BR", "PT", "Hobby", "white", "Infoproduto", "Página de vendas", "Pinterest", "Eduzz", "R$ 34", "firme", 121, 183, "Manjericão morre de carinho: você rega demais.", "o teste do dedo antes da água", "moradores de apartamento"],
  ["Barba Cheia 90", "Navalha & Cia", "BR", "PT", "Beleza", "black", "Nutracêutico", "VSL", "Meta", "Braip", "R$ 167", "cai", 214, 112, "A falha na barba tem endereço.", "a circulação da região da mandíbula", "homens de 20 a 35 anos"],
  ["Memória de Elefante", "Vida Lúcida", "BR", "PT", "Cérebro", "black", "Nutracêutico", "VSL", "YouTube", "Monetizze", "R$ 189", "sobe", 1329, 41, "Entrou no quarto e esqueceu o porquê? Repare no que comeu de manhã.", "o café da manhã como combustível da atenção", "pessoas acima de 50 anos"],
  ["Mesa Posta Profissional", "Casa de Receber", "BR", "PT", "Renda extra", "white", "Infoproduto", "Lançamento", "Instagram", "Hotmart", "R$ 297", "onda", 88, 66, "Ninguém paga por prato. Pagam para não pensar na mesa.", "o orçamento em três pacotes", "decoradoras de festa pequena"],
  ["Sono de Pedra", "Noite Boa", "BR", "PT", "Sono", "black", "Nutracêutico", "Advertorial", "Taboola", "Monetizze", "R$ 157", "firme", 642, 88, "Acordar às 3h toda noite não é coincidência.", "a queda de temperatura do corpo na madrugada", "adultos com sono picado"],
  ["Excel do Escritório", "Célula Certa", "BR", "PT", "Educacional", "white", "Infoproduto", "Webinar", "LinkedIn", "Hotmart", "R$ 127", "firme", 233, 240, "Oito fórmulas resolvem 90% do que seu chefe pede.", "o relatório que se atualiza sozinho", "assistentes administrativos"],
  ["Marmita que Fatura", "Quentinha Lucrativa", "BR", "PT", "Renda extra", "black", "Infoproduto", "VSL", "Meta", "PerfectPay", "R$ 47", "sobe", 815, 22, "Vinte marmitas por dia pagam o aluguel. A conta está no vídeo.", "o cardápio de três proteínas e um só fogão", "desempregados que cozinham bem"],
  ["Pele de Vidro em Casa", "Derma Simples", "BR", "PT", "Beleza", "white", "Físico", "Página de produto", "TikTok", "Shopify", "R$ 119", "nova", 176, 11, "Pare de esfregar. Comece a pressionar.", "o tônico em camadas finas", "mulheres de 25 a 45 anos"],
  ["Capivara Luminária", "Trem Fofo", "BR", "PT", "Casa", "white", "Físico", "Página de produto", "Meta", "Shopify", "R$ 89", "sobe", 358, 16, "A luminária que dorme antes do seu filho.", "o timer que apaga aos poucos", "pais de crianças pequenas"],
  ["Freela de Legenda", "Texto Curto", "BR", "PT", "Renda extra", "black", "Infoproduto", "Quiz", "Meta", "Kiwify", "R$ 37", "cai", 102, 71, "Tem loja pagando por uma frase. Literalmente uma.", "o banco de 200 aberturas", "jovens que buscam trabalho remoto"],
  ["Coluna em Dia", "Postura Viva", "BR", "PT", "Dores", "white", "Aplicativo", "Quiz", "Google", "Stripe", "R$ 24/mês", "firme", 467, 134, "Sua cadeira não é o problema. As seis horas seguidas são.", "pausas de 90 segundos guiadas pelo celular", "quem trabalha sentado"],

  ["The Quiet Mind Deck", "Lowtide Studio", "GL", "EN", "Ansiedade", "white", "Físico", "Página de produto", "Meta", "Shopify", "US$ 29", "sobe", 1892, 58, "Your brain has 40 tabs open. Close one.", "one card, one breath, one minute", "office workers with racing thoughts"],
  ["Steady Knees Method", "Harbor Motion", "GL", "EN", "Dores", "black", "Nutracêutico", "VSL", "Meta", "ClickBank", "US$ 69", "sobe", 3240, 44, "The stairs were never the problem.", "morning stiffness as a hydration signal", "adults over 60"],
  ["Backyard Pizza Oven Plans", "Ember & Brick", "GL", "EN", "Hobby", "white", "Infoproduto", "Página de vendas", "Pinterest", "ClickBank", "US$ 27", "firme", 417, 212, "Build it in a weekend. Argue about toppings for years.", "a dry-stack base that needs no mortar", "homeowners who like projects"],
  ["Sleep Before Eleven", "Nightjar Labs", "GL", "EN", "Sono", "white", "Aplicativo", "Quiz", "TikTok", "Stripe", "US$ 9/mo", "sobe", 2675, 36, "You are not a night owl. You are over-lit.", "a dimming routine that starts at dinner", "late scrollers aged 25 to 40"],
  ["Soulmate Hour Sketch", "Velvet Oracle", "GL", "EN", "Relacionamento", "black", "Serviço", "Quiz", "Meta", "Digistore24", "US$ 19", "onda", 2210, 92, "Describe your last dream. We'll draw a face.", "a birth-hour reading turned into a drawing", "women over 35 curious about astrology"],
  ["Lean Plate System", "Field Table", "GL", "EN", "Emagrecimento", "white", "Assinatura", "Quiz", "Meta", "Stripe", "US$ 14/mo", "firme", 1630, 176, "Same dinner. Different order.", "eating vegetables first at every meal", "busy parents"],
  ["Night Trim Drops", "Alder & Rye", "GL", "EN", "Emagrecimento", "black", "Nutracêutico", "Advertorial", "Taboola", "Digistore24", "US$ 59", "sobe", 4120, 25, "The 9 p.m. habit thin people don't talk about.", "late hunger as a thirst signal", "women over 45"],
  ["Puppy Week One", "Good Sit", "GL", "EN", "Pet", "white", "Infoproduto", "VSL", "YouTube", "ThriveCart", "US$ 37", "sobe", 688, 47, "Your puppy isn't stubborn. You changed the word again.", "one cue, one hand, seven days", "first-time dog owners"],
  ["Pocket Spanish", "Lengua Loop", "GL", "EN", "Idiomas", "white", "Aplicativo", "Quiz", "TikTok", "App Store", "US$ 11/mo", "firme", 2984, 263, "You already know 1,000 Spanish words. Let us prove it.", "cognates first, grammar later", "travelers from the US and UK"],
  ["The Sunday Reset Planner", "Paper Harbor", "GL", "EN", "Produtividade", "white", "Físico", "Página de produto", "Pinterest", "Shopify", "US$ 34", "cai", 512, 141, "Monday starts on Sunday at 4 p.m.", "a one-page weekly closing ritual", "women who manage a household"],
  ["Clear Ears Protocol", "Stillwave", "GL", "EN", "Audição", "black", "Nutracêutico", "VSL", "Meta", "ClickBank", "US$ 79", "firme", 1455, 109, "The ringing gets louder when the room gets quiet.", "the nerve-calming evening routine", "men over 55"],
  ["Prayer Before Sunrise", "Dawn Chapel", "GL", "EN", "Espiritualidade", "black", "Infoproduto", "VSL", "Meta", "ClickBank", "US$ 27", "sobe", 1978, 31, "Nine words, before your feet touch the floor.", "an old morning psalm read aloud", "Christian audience over 50"],
  ["Mini Barista Kit", "Second Crack", "GL", "EN", "Casa", "white", "Físico", "Página de produto", "Meta", "Shopify", "US$ 89", "nova", 143, 8, "Your kitchen, minus the six-dollar habit.", "a hand press that needs no power", "home coffee drinkers"],
  ["Trades Invoice App", "Plumbline", "GL", "EN", "Negócios", "white", "SaaS", "Teste grátis", "Google", "Stripe", "US$ 19/mo", "sobe", 834, 84, "Send the invoice before you start the van.", "voice notes that become invoices", "self-employed tradespeople"],
  ["Hair After Forty", "Copper Root", "GL", "EN", "Beleza", "black", "Nutracêutico", "Advertorial", "Outbrain", "Digistore24", "US$ 49", "cai", 921, 128, "Check your pillow before you check the mirror.", "scalp tension as the missing step", "women over 40"],
  ["Watercolor in Ten Lines", "Slow Brush", "GL", "EN", "Hobby", "white", "Infoproduto", "Webinar", "Meta", "ThriveCart", "US$ 47", "firme", 356, 190, "If you can sign your name, you can paint a fern.", "ten strokes repeated in different sizes", "retirees looking for a quiet hobby"],
  ["AI Desk for Realtors", "Keyturn", "GL", "EN", "Negócios", "white", "SaaS", "Webinar", "LinkedIn", "Stripe", "US$ 49/mo", "nova", 97, 13, "Your listing description is costing you showings.", "listing copy written from the photos", "independent real estate agents"],
  ["Método Vientre Sereno", "Salud de Casa", "GL", "ES", "Digestão", "black", "Nutracêutico", "VSL", "Meta", "Hotmart", "US$ 39", "sobe", 1266, 29, "La hinchazón no empieza en la cena.", "el orden de los alimentos del mediodía", "mujeres de 35 a 60 años"],
  ["Repostería para Vender", "Dulce Oficio", "GL", "ES", "Renda extra", "white", "Infoproduto", "VSL", "Meta", "Hotmart", "US$ 17", "sobe", 904, 55, "Tu pastel es bueno. Tu precio es malo.", "la hoja de costos por porción", "reposteras que venden desde casa"],
  ["Guitarra sin Partitura", "Seis Cuerdas", "GL", "ES", "Hobby", "white", "Infoproduto", "Página de vendas", "YouTube", "Hotmart", "US$ 25", "firme", 318, 167, "Tres posiciones, cuarenta canciones.", "acordes móviles con el mismo dibujo", "adultos principiantes"],
  ["Inglés para Entrevistas", "Puente Laboral", "GL", "ES", "Idiomas", "white", "Assinatura", "Quiz", "TikTok", "Hotmart", "US$ 12/mes", "sobe", 577, 34, "La primera pregunta siempre es la misma.", "doce respuestas ensayadas en voz alta", "profesionales de América Latina"],
  ["Dormir sin Pantalla", "Luna Baja", "GL", "ES", "Sono", "white", "Aplicativo", "Quiz", "Meta", "App Store", "US$ 7/mes", "cai", 189, 95, "Tu almohada no tiene la culpa. Tu lámpara sí.", "la luz cálida después de la cena", "adultos jóvenes en la ciudad"],
  ["Ritual de las Siete Velas", "Casa Clara", "GL", "ES", "Espiritualidade", "black", "Infoproduto", "VSL", "Meta", "Hotmart", "US$ 15", "onda", 1093, 60, "Enciende la primera un lunes.", "una intención distinta para cada noche", "público esotérico femenino"],
  ["Calm Cat Collar", "Whisker Works", "GL", "EN", "Pet", "white", "Físico", "Página de produto", "TikTok", "Shopify", "US$ 24", "nova", 264, 12, "She isn't angry. She's on patrol.", "a familiar-scent strip inside the collar", "owners of anxious indoor cats"],
];

function sorte(semente: number) {
  let s = semente >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const paraSlug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "oferta";

function serie(forma: Forma, alvo: number, dias: number, hoje: string, r: () => number): Coleta[] {
  const n = Math.min(60, dias);
  const base = 0.1 + r() * 0.5, curva = 1.1 + r() * 3.2, queda = 0.08 + r() * 0.5, leve = r() * 0.16 - 0.04;
  const out: Coleta[] = [];
  for (let i = n; i >= 0; i--) {
    const x = 1 - i / Math.max(n, 1); // 0 = início, 1 = hoje
    const semana = i / 7;
    const f = forma === "sobe" ? base + (1 - base) * Math.pow(x, curva)
      : forma === "firme" ? 1 - leve * (1 - x) * 5 + Math.sin(x * 9) * 0.03
      : forma === "cai" ? 1 + semana * queda
      : forma === "nova" ? base * 0.6 + (1 - base * 0.6) * x
      : 0.8 + 0.2 * Math.cos(semana * 1.7);
    out.push({ dia: somaDias(hoje, -i), ads: Math.max(1, Math.round(alvo * f * (i === 0 ? 1 : 0.975 + r() * 0.05))) });
  }
  return out;
}

const roteiro = (o: L) => {
  const [nome, , , idioma, , classe, , , , , preco, , , , gancho, mec, pub] = o;
  if (idioma === "EN") return [gancho, `This one is for ${pub}.`, "You have tried the usual advice. It works for a week, then life happens.", `What changed things was ${mec}.`, `That is the whole idea behind ${nome}.`, classe === "black" ? "Most people only hear about it when it is too late to be simple." : "It takes a few minutes, and you can start with what you already have.", `Today it is ${preco}. Tap below to see how it works.`];
  if (idioma === "ES") return [gancho, `Esto es para ${pub}.`, "Ya probaste lo de siempre. Funciona una semana y después la rutina gana.", `Lo que cambió fue ${mec}.`, `De ahí nació ${nome}.`, classe === "black" ? "Casi nadie lo cuenta porque parece demasiado simple." : "Toma pocos minutos y empiezas con lo que ya tienes.", `Hoy está en ${preco}. Toca abajo y mira cómo funciona.`];
  return [gancho, `Isso é para ${pub}.`, "Você já tentou o de sempre. Dura uma semana e a rotina ganha.", `O que mudou foi ${mec}.`, `Daí nasceu ${nome}.`, classe === "black" ? "Quase ninguém conta, porque parece simples demais." : "Leva poucos minutos e dá para começar com o que você já tem.", `Hoje sai por ${preco}. Toque abaixo e veja como funciona.`];
};
const FUNIS: Record<string, string[]> = {
  VSL: ["Anúncio", "VSL", "Checkout", "Order bump", "Upsell", "Downsell", "Obrigado"],
  Quiz: ["Anúncio", "Quiz", "Resultado", "Checkout", "Upsell", "Obrigado"],
  Advertorial: ["Anúncio", "Advertorial", "VSL", "Checkout", "Upsell", "Downsell", "Obrigado"],
  Webinar: ["Anúncio", "Cadastro", "Aula", "Checkout", "Order bump", "Obrigado"],
  "Lançamento": ["Anúncio", "Cadastro", "Aula", "Página de vendas", "Checkout", "Obrigado"],
  "Página de vendas": ["Anúncio", "Página de vendas", "Checkout", "Order bump", "Obrigado"],
  "Página de produto": ["Anúncio", "Página de produto", "Checkout", "Order bump", "Obrigado"],
  "Teste grátis": ["Anúncio", "Página de vendas", "Cadastro", "Checkout"],
};

export function semear(d: DatabaseSync) {
  const hoje = new Date().toISOString().slice(0, 10);
  const of = d.prepare(`INSERT INTO ofertas(slug,nome,anunciante,dominio,mercado,idioma,nicho,classe,tipo,funil,trafego,checkout,preco,tags,descricao,copy,publica,demo,no_ar_desde,criado,ads,var7,tracao,dias,pico,teor,partes,status,spark,coletado)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const co = d.prepare("INSERT INTO coletas VALUES(?,?,?)");
  const cr = d.prepare("INSERT INTO criativos(oferta_id,tipo,titulo,transcricao,semente,criado) VALUES(?,?,?,?,?,?)");
  const et = d.prepare("INSERT INTO etapas(oferta_id,tipo,titulo,url,preco,resumo,ordem) VALUES(?,?,?,?,?,?,?)");
  LISTA.forEach((o, i) => {
    const r = sorte(i * 7919 + 17);
    const [nome, anunciante, mercado, idioma, nicho, classe, tipo, funil, trafego, checkout, preco, forma, ads, dias, gancho, mec, pub] = o;
    const cs = serie(forma, ads, dias, hoje, r);
    const desde = somaDias(hoje, -dias);
    const m = calcular(cs, desde, hoje);
    const falas = roteiro(o);
    const dominio = `${paraSlug(anunciante)}.example`;
    const tags = [funil, trafego, ...(forma === "nova" ? ["Recente"] : []), ...(preco.includes("/") ? ["Recorrência"] : ["Pagamento único"])];
    const entrada = somaDias(hoje, -Math.min(dias, Math.round(dias * (0.35 + r() * 0.6))));
    const id = Number(of.run(paraSlug(nome), nome, anunciante, dominio, mercado, idioma, nicho, classe, tipo, funil, trafego, checkout, preco, JSON.stringify(tags),
      idioma === "EN" ? `${gancho} Built around ${mec}, for ${pub}.` : idioma === "ES" ? `${gancho} Parte de ${mec} y habla a ${pub}.` : `${gancho} A oferta parte de ${mec} e fala com ${pub}.`, falas.join("\n\n"), i % 8 === 0 ? 1 : 0, desde, entrada + " 09:00:00",
      m.ads, m.var7, m.tracao, m.dias, m.pico, m.teor, JSON.stringify(m.partes), m.status, JSON.stringify(m.spark), m.coletado).lastInsertRowid);
    for (const c of cs) co.run(id, c.dia, c.ads);
    const titulos = [gancho, falas[3], falas[5], falas[1]];
    titulos.slice(0, 3 + (i % 2)).forEach((t, k) => cr.run(id, k % 2 === 0 ? "video" : "imagem", t, k % 2 === 0 ? [t, ...falas.filter((f) => f !== t)].join("\n") : "", i * 5 + k, somaDias(entrada, k) + " 09:00:00"));
    (FUNIS[funil] ?? FUNIS["Página de vendas"]).forEach((e, k) => {
      const caminho = e === "Anúncio" ? "" : `https://${dominio}/${paraSlug(e)}`;
      const valor = /Checkout/.test(e) ? preco : /bump/i.test(e) ? "+ 30% do valor" : e === "Upsell" ? "2x o valor" : e === "Downsell" ? "metade do upsell" : "";
      const resumo = e === "Anúncio" ? gancho : e === "Quiz" ? "8 perguntas; a última pede o e-mail" : /VSL|vendas|produto|Advertorial/.test(e) ? `Abre com o problema e apresenta ${mec}` : e === "Upsell" ? "Versão completa com acompanhamento, em um clique" : e === "Downsell" ? "Mesma oferta do upsell, parcelada ou reduzida" : /bump/i.test(e) ? "Complemento marcado com uma caixa no checkout" : "";
      et.run(id, e, e === "Anúncio" ? "Anúncio principal" : `${e} · ${nome}`, caminho, valor, resumo, k);
    });
  });

  const pr = d.prepare("INSERT INTO produtos(linha,nome,autor,site,categoria,pais,dados,ordem,anuncia,demo) VALUES(?,?,?,?,?,?,?,?,?,1)");
  const apps: [string, string, string, string, number, number, number, number, number, string, number][] = [
    ["Pausa", "Lagoa Apps", "Saúde e fitness", "BR", 1, 3, 4.8, 42100, 812, "Grátis", 1], ["Contas da Casa", "Moeda Miúda", "Finanças", "BR", 1, 1, 4.7, 18300, 240, "Grátis", 1],
    ["Plantão Certo", "Jaleco Digital", "Medicina", "BR", 1, 2, 4.9, 9600, 131, "Grátis", 0], ["Bicho Sadio", "Quatro Patas Labs", "Estilo de vida", "BR", 2, 6, 4.6, 5400, 402, "Grátis", 1],
    ["Rima", "Som de Quintal", "Música", "BR", 3, 2, 4.5, 7700, 58, "R$ 9,90", 0], ["Prova Oral", "Banca Aberta", "Educação", "BR", 2, 9, 4.8, 3100, 377, "Grátis", 1],
    ["Tidewake", "Nightjar Labs", "Saúde e fitness", "GL", 1, 2, 4.8, 211000, 2840, "Grátis", 1], ["Lengua Loop", "Lengua Loop", "Educação", "GL", 1, 1, 4.7, 388000, 3110, "Grátis", 1],
    ["Plumbline", "Plumbline Inc.", "Negócios", "GL", 4, 11, 4.9, 12800, 690, "Grátis", 1], ["Frame Diary", "Small Lens", "Foto e vídeo", "GL", 2, 5, 4.6, 64200, 1204, "US$ 2.99", 0],
    ["Sousvide Club", "Field Table", "Estilo de vida", "GL", 6, 4, 4.4, 22100, 95, "Grátis", 0], ["Ledgerly", "Keyturn", "Finanças", "GL", 3, 3, 4.7, 91500, 520, "Grátis", 1],
  ];
  for (const [nome, autor, cat, pais, pos, ant, nota, av, ganho, preco, an] of apps) pr.run("app", nome, autor, "", cat, pais, JSON.stringify({ posicao: pos, anterior: ant, nota, avaliacoes: av, ganho7: ganho, preco }), av, an);
  const saas: [string, string, string, string, number, number, number, string, boolean, number][] = [
    ["Plumbline", "plumbline.example", "Faturamento", "GL", 78400, 71200, 0.18, "Stripe", false, 1], ["Keyturn", "keyturn.example", "Imobiliário", "GL", 41900, 38100, 0.31, "Stripe", false, 1],
    ["Agenda Vizinha", "agendavizinha.example", "Agendamento", "BR", 12600, 11900, 0.22, "Stripe", true, 1], ["Pedido no Zap", "pedidonozap.example", "Comércio", "BR", 23800, 21400, 0.12, "Pagar.me", false, 1],
    ["Sitemapper", "sitemapper.example", "Marketing", "GL", 6900, 6100, 0.44, "Paddle", true, 0], ["Orça Fácil", "orcafacil.example", "Vendas", "BR", 8200, 7700, -0.04, "Stripe", true, 0],
    ["Clipnote", "clipnote.example", "Produtividade", "GL", 15300, 14800, 0.07, "Lemon Squeezy", true, 0], ["Turma", "turma.example", "Educação", "BR", 19100, 18800, 0.09, "Pagar.me", false, 1],
    ["Rotabela", "rotabela.example", "Logística", "BR", 5400, 5100, 0.57, "Stripe", true, 0],
  ];
  for (const [nome, site, cat, pais, rec, mrr, cres, via, micro, an] of saas) pr.run("saas", nome, "", site, cat, pais, JSON.stringify({ receita30: rec, mrr, crescimento: cres, via, micro, verificada: false, moeda: "US$" }), rec, an);
}
