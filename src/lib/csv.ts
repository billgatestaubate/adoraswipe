/** Leitor de CSV: aceita vírgula ou ponto e vírgula, aspas e quebras de linha dentro do campo. */
export function lerCSV(txt: string): Record<string, string>[] {
  const s = txt.replace(/^\uFEFF/, "");
  const cab = s.slice(0, s.search(/\r?\n|$/));
  const sep = (cab.match(/;/g)?.length ?? 0) > (cab.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = []; let l: string[] = [], c = "", asp = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (asp) { if (ch === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else asp = false; } else c += ch; }
    else if (ch === '"') asp = true;
    else if (ch === sep) { l.push(c); c = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; l.push(c); c = ""; if (l.some((x) => x.trim())) linhas.push(l); l = []; }
    else c += ch;
  }
  l.push(c); if (l.some((x) => x.trim())) linhas.push(l);
  const [h, ...r] = linhas;
  if (!h) return [];
  const nomes = h.map((x) => x.trim().toLowerCase());
  return r.map((v) => Object.fromEntries(nomes.map((n, i) => [n, (v[i] ?? "").trim()])));
}
/** Células que começam com = + - @ viram texto, para a planilha não executar fórmula vinda de fora. */
export function escreverCSV(cab: string[], linhas: (string | number | null)[][]) {
  const cel = (v: string | number | null) => { let s = v === null ? "" : String(v); if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return "\uFEFF" + [cab, ...linhas].map((l) => l.map(cel).join(";")).join("\r\n");
}
