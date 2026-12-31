/** Cálculo único de variação, status e Teor. Lista, gráfico, ranking e dossiê usam sempre isto. */
export type Coleta = { dia: string; ads: number };
export type Partes = { volume: number; crescimento: number; constancia: number; tempo: number };
export type Status = "teste" | "escalando" | "estavel" | "caindo" | "pausada";
export const LIMITE = { volume: 35, crescimento: 30, constancia: 20, tempo: 15 };

const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const DIA = 86400000;
export const diasEntre = (a: string, b: string) =>
  Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / DIA);
export const somaDias = (d: string, n: number) =>
  new Date(Date.parse(d.slice(0, 10)) + n * DIA).toISOString().slice(0, 10);

/** Última coleta em ou antes de `dia`. */
function valorEm(cs: Coleta[], dia: string) {
  for (let i = cs.length - 1; i >= 0; i--) if (cs[i].dia <= dia) return cs[i].ads;
  return null;
}

export function calcular(coletas: Coleta[], noArDesde: string, hoje: string) {
  const cs = [...coletas].sort((a, b) => a.dia.localeCompare(b.dia));
  const ultima = cs.at(-1);
  const ads = ultima?.ads ?? 0;
  const ref = ultima?.dia ?? hoje;
  const antes = valorEm(cs, somaDias(ref, -7));
  const var7 = antes ? (ads - antes) / antes : null;
  // Soma 30 dos dois lados: ir de 1 para 60 anúncios não pode ganhar de ir de 1.000 para 2.000.
  const tracao = antes === null ? 0 : Math.log2((ads + 30) / (antes + 30));
  const dias = Math.max(0, diasEntre(noArDesde, hoje));
  const pico = cs.reduce((m, c) => Math.max(m, c.ads), 0);

  const rec = cs.slice(-15);
  let firmes = 0;
  for (let i = 1; i < rec.length; i++) if (rec[i].ads > 0 && rec[i].ads >= rec[i - 1].ads * 0.88) firmes++;

  const partes: Partes = ads === 0
    ? { volume: 0, crescimento: 0, constancia: 0, tempo: 0 }
    : {
        volume: Math.round(entre(Math.log10(1 + ads) / Math.log10(5001), 0, 1) * LIMITE.volume),
        crescimento: Math.round(entre((tracao + 1) / 2, 0, 1) * LIMITE.crescimento),
        constancia: Math.round((rec.length > 1 ? firmes / 14 : 0) * LIMITE.constancia),
        tempo: Math.round(entre(dias / 90, 0, 1) * LIMITE.tempo),
      };
  const teor = partes.volume + partes.crescimento + partes.constancia + partes.tempo;
  const status: Status =
    ads === 0 ? "pausada" : dias <= 14 ? "teste" : tracao >= 0.26 ? "escalando" : tracao <= -0.32 ? "caindo" : "estavel";
  // A linha pequena cobre a mesma janela da variação de 7 dias, então as duas nunca se contradizem.
  const spark = cs.filter((c) => c.dia >= somaDias(ref, -7)).map((c) => c.ads);
  return { ads, var7, tracao, dias, pico, teor, partes, status, spark, coletado: ultima?.dia ?? null };
}
