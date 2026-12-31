/** Tudo que identifica o negócio fica aqui: nome, empresa, planos e preços. */
export const MARCA = {
  nome: "Adora",
  empresa: {
    // Preencha antes de publicar. Campos vazios aparecem destacados nas páginas legais.
    razaoSocial: "",
    cnpj: "",
    endereco: "",
    email: "",
    encarregado: "",
  },
  garantiaDias: 7,
};

export type Plano = "gratis" | "essencial" | "pro";
export type Ciclo = "mensal" | "semestral" | "anual";
export const MESES: Record<Ciclo, number> = { mensal: 1, semestral: 6, anual: 12 };

/** Preço TOTAL cobrado a cada ciclo, em centavos. O desconto é sempre calculado, nunca digitado. */
export const PRECOS: Record<Exclude<Plano, "gratis">, Record<Ciclo, number>> = {
  essencial: { mensal: 5900, semestral: 30000, anual: 50400 },
  pro: { mensal: 8900, semestral: 45600, anual: 75600 },
};
export const CREDITOS: Record<Plano, number> = { gratis: 0, essencial: 0, pro: 300 };
export const CUSTO = { pergunta: 1, acao: 3 };

export function economia(p: Exclude<Plano, "gratis">, c: Ciclo) {
  return Math.round((1 - PRECOS[p][c] / (PRECOS[p].mensal * MESES[c])) * 100);
}
export const nomePlano = (p: string, en = false) =>
  p === "pro" ? "Pro" : p === "essencial" ? (en ? "Essential" : "Essencial") : en ? "Free" : "Grátis";
export const siteUrl = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") || "http://localhost:3210").replace(/\/$/, "");
