/** Temas do site. Cada um declara poucas cores; os tons do meio (cartões, linhas, texto fraco) são calculados. */
export type Tema = { id: string; nome: string; en: string; fundo: string; tinta: string; pedra: string; sobre: string; sel: string; destaque: string; claro?: boolean; mono?: boolean; reto?: boolean };
export const TEMAS: Tema[] = [
  { id: "grafite", nome: "Grafite", en: "Graphite", fundo: "#1b1b1b", tinta: "#f2f2f2", pedra: "#f5f5f5", sobre: "#161616", sel: "#333333", destaque: "#35b3c4" },
  { id: "preto", nome: "Preto total", en: "Pitch black", fundo: "#000000", tinta: "#f4f4f4", pedra: "#ffffff", sobre: "#000000", sel: "#262626", destaque: "#ffffff" },
  { id: "terminal", nome: "Terminal", en: "Terminal", fundo: "#050a06", tinta: "#8df7a4", pedra: "#33ff66", sobre: "#02140a", sel: "#0e3a1b", destaque: "#33ff66", mono: true, reto: true },
  { id: "codigo", nome: "Linhas de código", en: "Lines of code", fundo: "#1e1e1e", tinta: "#d8d8d8", pedra: "#4fc1ff", sobre: "#04202e", sel: "#264f78", destaque: "#dcdcaa", mono: true, reto: true },
  { id: "ambar", nome: "Monitor antigo", en: "Amber monitor", fundo: "#0f0a02", tinta: "#ffc561", pedra: "#ffb000", sobre: "#1c1100", sel: "#4a3200", destaque: "#ffb000", mono: true, reto: true },
  { id: "hacker", nome: "Chuva digital", en: "Digital rain", fundo: "#000500", tinta: "#d3ffdc", pedra: "#00e676", sobre: "#00170b", sel: "#064a26", destaque: "#00e676", mono: true },
  { id: "dracula", nome: "Drácula", en: "Dracula", fundo: "#282a36", tinta: "#f8f8f2", pedra: "#bd93f9", sobre: "#1d1530", sel: "#44475a", destaque: "#ff79c6" },
  { id: "gelo", nome: "Gelo", en: "Ice", fundo: "#2e3440", tinta: "#eceff4", pedra: "#88c0d0", sobre: "#13242b", sel: "#434c5e", destaque: "#a3be8c" },
  { id: "madrugada", nome: "Madrugada", en: "Midnight", fundo: "#0d1424", tinta: "#e8eefc", pedra: "#6ea8ff", sobre: "#061330", sel: "#1d3563", destaque: "#6ea8ff" },
  { id: "adora", nome: "Adora", en: "Adora", fundo: "#0b2a31", tinta: "#fdf3e1", pedra: "#fde6c0", sobre: "#2a1608", sel: "#0f5966", destaque: "#f0a94e" },
  { id: "neon", nome: "Neon", en: "Neon", fundo: "#170f2b", tinta: "#f6ecff", pedra: "#ff5fd2", sobre: "#30041f", sel: "#4a2280", destaque: "#2de2e6" },
  { id: "floresta", nome: "Floresta", en: "Forest", fundo: "#121c17", tinta: "#e9f2ec", pedra: "#8fd3a5", sobre: "#0a2214", sel: "#25503a", destaque: "#8fd3a5" },
  { id: "vinho", nome: "Vinho", en: "Wine", fundo: "#220f16", tinta: "#fbebef", pedra: "#ff8fa6", sobre: "#38050f", sel: "#64213a", destaque: "#ff8fa6" },
  { id: "claro", nome: "Claro", en: "Light", fundo: "#ffffff", tinta: "#1b1b1b", pedra: "#1b1b1b", sobre: "#ffffff", sel: "#e4e4e4", destaque: "#0b7285", claro: true },
  { id: "jornal", nome: "Jornal", en: "Newspaper", fundo: "#f1f1ec", tinta: "#20211f", pedra: "#a3221c", sobre: "#ffffff", sel: "#d9dad2", destaque: "#a3221c", claro: true, reto: true },
];
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Mistura `n` (0 a 1) de b em a. */
export const mistura = (a: string, b: string, n: number) => "#" + rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * n).toString(16).padStart(2, "0")).join("");
const luz = (h: string) => { const [r, g, b] = rgb(h).map((x) => { const c = x / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const cores = (t: Tema): Record<string, string> => {
  const f = (n: number) => mistura(t.fundo, t.tinta, n);
  return {
    menu: t.claro ? f(0.03) : mistura(t.fundo, "#000000", 0.2), fundo: t.fundo, mesa: f(0.035), alto: f(0.07), toque: f(0.12), linha: f(0.11), linha2: f(0.24),
    tinta: t.tinta, tinta2: mistura(t.tinta, t.fundo, 0.25), tinta3: mistura(t.tinta, t.fundo, t.claro ? 0.31 : 0.36),
    pedra: t.pedra, "pedra-forte": mistura(t.pedra, t.claro ? "#000000" : "#ffffff", 0.2), "pedra-fundo": t.sel, "sobre-pedra": t.sobre, destaque: t.destaque,
    sobe: t.claro ? "#156a37" : "#73c08f", cai: t.claro ? "#b3261e" : "#f0897f",
  };
};
const bloco = (t: Tema) => `color-scheme:${t.claro ? "light" : "dark"};${Object.entries(cores(t)).map(([k, v]) => `--${k}:${v}`).join(";")}${t.mono ? ';--fonte:"Cascadia Code","Cascadia Mono",Consolas,ui-monospace,Menlo,monospace' : ""}${t.reto ? ";--r1:0px;--r2:0px;--r3:0px" : ""}`;
export const cssTemas = TEMAS.map((t) => `:root[data-tema="${t.id}"]{${bloco(t)}}`).join("\n");
export const temaDe = (id?: string) => TEMAS.find((t) => t.id === id) ?? TEMAS[0];
export const corValida = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : "");
/** Variáveis da cor escolhida pela pessoa. O texto do botão vira preto ou branco, o que der mais leitura. */
export const varsDaCor = (c: string) => ({ "--pedra": c, "--pedra-forte": mistura(c, "#ffffff", 0.18), "--destaque": c, "--sobre-pedra": contraste(c, "#111111") > contraste(c, "#ffffff") ? "#111111" : "#ffffff" });
export const COOKIE_TEMA = "adora_tema", COOKIE_COR = "adora_cor";
