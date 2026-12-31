/** Valores guardados em português no banco e mostrados no idioma da tela. */
const EN: Record<string, string> = {
  "Finanças": "Finance", "Renda extra": "Side income", "Culinária": "Cooking", "Idiomas": "Languages", "Pet": "Pets", "Hobby": "Hobbies", "Dores": "Joint & pain", "Emagrecimento": "Weight loss",
  "Espiritualidade": "Spirituality", "Relacionamento": "Relationships", "Educacional": "Education", "Beleza": "Beauty", "Cérebro": "Brain", "Sono": "Sleep", "Casa": "Home", "Ansiedade": "Anxiety",
  "Produtividade": "Productivity", "Audição": "Hearing", "Negócios": "Business", "Digestão": "Digestion", "Outros": "Other", "Infoproduto": "Info product", "Assinatura": "Subscription", "Nutracêutico": "Supplement",
  "Físico": "Physical", "Aplicativo": "App", "Serviço": "Service", "Página de vendas": "Sales page", "Página de produto": "Product page", "Lançamento": "Launch", "Teste grátis": "Free trial",
  "Anúncio": "Ad", "Resultado": "Result", "Cadastro": "Sign-up", "Aula": "Class", "Obrigado": "Thank you", "Recente": "Recent", "Recorrência": "Recurring", "Pagamento único": "One-time payment",
  "Saúde e fitness": "Health & fitness", "Medicina": "Medical", "Estilo de vida": "Lifestyle", "Música": "Music", "Educação": "Education", "Foto e vídeo": "Photo & video", "Grátis": "Free",
  "Faturamento": "Invoicing", "Imobiliário": "Real estate", "Agendamento": "Scheduling", "Comércio": "Commerce", "Vendas": "Sales", "Logística": "Logistics",
};
export const rot = (v: string, lang: "pt" | "en") => (lang === "en" ? EN[v] ?? v : v);
export const STATUS = {
  teste: { pt: "Em teste", en: "Testing" }, escalando: { pt: "Escalando", en: "Scaling" }, estavel: { pt: "Estável", en: "Steady" },
  caindo: { pt: "Caindo", en: "Falling" }, pausada: { pt: "Pausada", en: "Paused" },
} as const;
export const IDIOMAS: Record<string, { pt: string; en: string }> = { PT: { pt: "Português", en: "Portuguese" }, EN: { pt: "Inglês", en: "English" }, ES: { pt: "Espanhol", en: "Spanish" }, FR: { pt: "Francês", en: "French" } };
export const num = (n: number, lang: "pt" | "en") => n.toLocaleString(lang === "en" ? "en-US" : "pt-BR");
export const pct = (v: number | null, lang: "pt" | "en") =>
  v === null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toLocaleString(lang === "en" ? "en-US" : "pt-BR", { maximumFractionDigits: Math.abs(v) < 0.1 ? 1 : 0 })}%`;
export const dataCurta = (d: string, lang: "pt" | "en") =>
  new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString(lang === "en" ? "en-US" : "pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }).replace(".", "");
export const reais = (cent: number) => (cent / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: cent % 100 ? 2 : 0 });
/** "hoje", "ontem" ou "há 3 dias", para a data da última coleta. */
export function ha(dia: string | null, lang: "pt" | "en") {
  if (!dia) return "";
  const n = Math.max(0, Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(dia.slice(0, 10))) / 86400000));
  if (lang === "en") return n === 0 ? "updated today" : n === 1 ? "updated yesterday" : `updated ${n} days ago`;
  return n === 0 ? "atualizado hoje" : n === 1 ? "atualizado ontem" : `atualizado há ${n} dias`;
}
