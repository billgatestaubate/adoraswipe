/** Triagem local de sinais de bloqueio na copy. É um filtro por padrões, sem IA e sem valor de parecer. */
const REGRAS: { id: string; re: RegExp; peso: number; pt: string; en: string }[] = [
  { id: "cura", peso: 3, re: /\b(cura(r|do|da)?|elimina(r)? (de vez|para sempre)|revert(e|er|a)|cures?|reverse[sd]?|heal(s|ed)? (your|the))\b/i, pt: "Promessa de cura ou reversão", en: "Cure or reversal claim" },
  { id: "ganho", peso: 3, re: /(ganhe|fature|lucre|renda de|earn|make|profit)[^.]{0,30}(r\$|us\$|\$|€)\s?\d/i, pt: "Valor de ganho prometido", en: "Specific income claim" },
  { id: "garantido", peso: 2, re: /\b(garantid[oa]s?|100%|sem risco|guaranteed|risk[- ]free)\b/i, pt: "Resultado garantido", en: "Guaranteed result" },
  { id: "prazo", peso: 2, re: /\bem (apenas |só )?\d+ (dias|horas|minutos)\b|\bin (just |only )?\d+ (days|hours|minutes)\b/i, pt: "Resultado com prazo curto", en: "Short-deadline result" },
  { id: "corpo", peso: 2, re: /(\d+\s?(kg|quilos|lbs|pounds))|antes e depois|before and after/i, pt: "Número de peso ou antes e depois", en: "Weight number or before/after" },
  { id: "pessoal", peso: 1, re: /\b(você (está|sofre|tem) (acima|com|gord|deprim|endivid)|are you (overweight|depressed|broke|in debt))/i, pt: "Atributo pessoal direto", en: "Direct personal attribute" },
  { id: "segredo", peso: 1, re: /(não querem que você|escondem|eles esconde|don'?t want you to know|they'?re hiding)/i, pt: "Teoria de segredo ou perseguição", en: "Hidden-secret framing" },
];
export function triagem(texto: string) {
  const sinais = REGRAS.filter((r) => r.re.test(texto)).map((r) => ({ id: r.id, pt: r.pt, en: r.en, trecho: texto.match(r.re)![0], peso: r.peso }));
  const soma = sinais.reduce((s, x) => s + x.peso, 0);
  return { nivel: (soma >= 4 ? "alto" : soma >= 2 ? "medio" : "baixo") as "alto" | "medio" | "baixo", sinais };
}
