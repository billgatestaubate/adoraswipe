/** Artes de demonstração: cenas originais com cara de foto de produto, em formatos comuns de anúncio. Nada de terceiros. */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
function linhas(t: string, max: number, lim = 8) {
  const out: string[] = []; let l = "";
  for (const p of t.split(/\s+/)) { if ((l + " " + p).trim().length > max && l) { out.push(l); l = p; } else l = (l + " " + p).trim(); }
  if (l) out.push(l);
  if (out.length > lim) { out.length = lim; out[lim - 1] = out[lim - 1].slice(0, -1) + "…"; }
  return out;
}
const texto = (ls: string[], x: number, y: number, tam: number, cor: string, fam: string, peso = 700, anc = "start", alt = 1.12) =>
  ls.map((l, i) => `<text x="${x}" y="${y + i * tam * alt}" font-family="${fam}" font-size="${tam}" font-weight="${peso}" fill="${cor}" text-anchor="${anc}">${esc(l)}</text>`).join("");
/** Maior corpo que cabe na largura e na altura. */
const cabe = (ls: string[], max: number, alt: number, larg = 624) => Math.min(max, alt / ls.length, larg / (Math.max(...ls.map((l) => l.length), 1) * 0.56));
const SERIFA = "Georgia,'Times New Roman',serif", LIMPA = "'Segoe UI','Helvetica Neue',Arial,sans-serif";
// parede, mesa, objeto, detalhe
const TONS = [["#8d8a84", "#6f6b65", "#d9d4ca", "#3b3936"], ["#5d625f", "#474b49", "#b9b6ab", "#232625"], ["#a79b8d", "#83776a", "#40372f", "#ddd2c3"], ["#4a4c52", "#36383d", "#a3a6ad", "#1c1d20"], ["#b5b2ad", "#918d87", "#75685d", "#efece6"], ["#6e6259", "#544a42", "#d3c4b3", "#2b2520"], ["#7d858a", "#5f676c", "#e3e4e2", "#30363a"], ["#3b3a38", "#2b2a29", "#c9c2b6", "#121211"]];

/** Objeto apoiado em y=0, centro em x=0. "url(#v)" é o volume: claro à esquerda, sombra à direita. */
const forma = (d: string, cor: string) => `<path d="${d}" fill="${cor}"/><path d="${d}" fill="url(#v)"/>`;
function objeto(n: number, a: string, b: string) {
  const f = [
    // frasco conta-gotas
    forma("M-78 0V-190Q-78 -232 -34 -240H34Q78 -232 78 -190V0Q78 10 66 10H-66Q-78 10 -78 0Z", a) + forma("M-30 -240V-290H30V-240Z", b) + forma("M-17 -290V-352Q-17 -370 0 -370Q17 -370 17 -352V-290Z", b) + `<path d="M-52 -168H52V-52H-52Z" fill="${b}" opacity=".85"/><path d="M-34 -138H34M-34 -112H10" stroke="${a}" stroke-width="7"/>`,
    // livro em pé e livro deitado
    forma("M-170 10V-34H150V10Z", b) + `<path d="M-160 -8H150" stroke="${a}" stroke-width="3" opacity=".6"/>` + forma("M-96 -34V-330H104V-34Z", a) + `<path d="M-78 -330V-34" stroke="#000" stroke-opacity=".25" stroke-width="4"/><path d="M-46 -262H70M-46 -234H34" stroke="${b}" stroke-width="9"/>`,
    // celular apoiado
    `<g transform="rotate(5)">` + forma("M-92 10V-338Q-92 -364 -66 -364H66Q92 -364 92 -338V10Z", b) + `<path d="M-80 -2V-332Q-80 -351 -62 -351H62Q80 -351 80 -332V-2Z" fill="${a}"/><path d="M-54 -286H54V-170H-54Z" fill="${b}" opacity=".35"/><path d="M-54 -136H54M-54 -108H18M-54 -80H36" stroke="${b}" stroke-width="9" opacity=".5"/><path d="M80 -351L10 -351L80 -150Z" fill="#fff" opacity=".12"/></g>`,
    // pote baixo
    forma("M-128 -6V-122H128V-6Q128 12 108 12H-108Q-128 12 -128 -6Z", a) + forma("M-136 -122V-178Q-136 -190 -124 -190H124Q136 -190 136 -178V-122Z", b) + `<path d="M-70 -84H70V-34H-70Z" fill="${b}" opacity=".8"/>`,
    // caneca
    `<path d="M92 -150Q178 -152 172 -90Q166 -34 86 -34" fill="none" stroke="${a}" stroke-width="24"/>` + forma("M-104 -196H104V-22Q104 12 70 12H-70Q-104 12 -104 -22Z", a) + `<ellipse cy="-196" rx="104" ry="20" fill="${b}"/>`,
    // caixa
    forma("M-120 10V-260H70V10Z", a) + `<path d="M70 10V-260L132 -288V-22Z" fill="${a}"/><path d="M70 10V-260L132 -288V-22Z" fill="#000" opacity=".38"/><path d="M-120 -260L-58 -288H132L70 -260Z" fill="${a}"/><path d="M-120 -260L-58 -288H132L70 -260Z" fill="#fff" opacity=".22"/><path d="M-92 -206H40M-92 -176H0" stroke="${b}" stroke-width="10"/><path d="M-92 -70H-10V-26H-92Z" fill="${b}"/>`,
    // vela
    forma("M-84 0V-150H84V0Q84 12 70 12H-70Q-84 12 -84 0Z", a) + `<ellipse cy="-150" rx="84" ry="15" fill="${b}"/><path d="M0 -150V-176" stroke="#1a1a1a" stroke-width="4"/><path d="M0 -226Q18 -194 0 -174Q-18 -194 0 -226Z" fill="#f6ead2"/><circle cy="-198" r="96" fill="url(#l)"/><path d="M-50 -104H50V-40H-50Z" fill="${b}" opacity=".8"/>`,
  ];
  return f[n % f.length];
}
function cena(semente: number, yMesa: number, escala: number) {
  const [parede, mesa, a, b] = TONS[(semente * 5 + (semente >> 2)) % TONS.length]; const x = 330 + ((semente * 37) % 90);
  return `<rect width="720" height="900" fill="${parede}"/><rect y="${yMesa}" width="720" height="${900 - yMesa}" fill="${mesa}"/><rect y="${yMesa - 26}" width="720" height="52" fill="url(#h)"/><rect width="720" height="900" fill="url(#luz)"/>
<g transform="translate(${x} ${yMesa + 86}) scale(${escala})"><path d="M-110 4L300 -70L380 -20L110 26Z" fill="#000" opacity=".34" filter="url(#s)"/><ellipse cy="8" rx="130" ry="15" fill="#000" opacity=".5" filter="url(#s2)"/>${objeto(semente, a, b)}</g>`;
}
const defs = (parede: string) => `<defs><linearGradient id="v"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".22" stop-color="#fff" stop-opacity=".05"/><stop offset=".6" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient><linearGradient id="h" x2="0" y2="1"><stop stop-color="${parede}" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient><radialGradient id="luz" cx=".22" cy=".2" r="1.05"><stop stop-color="#fff" stop-opacity=".26"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient><radialGradient id="l"><stop stop-color="#ffeec9" stop-opacity=".5"/><stop offset="1" stop-color="#ffeec9" stop-opacity="0"/></radialGradient><filter id="s" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="17"/></filter><filter id="s2" x="-40%" y="-200%" width="180%" height="500%"><feGaussianBlur stdDeviation="7"/></filter><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="1"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .5 0"/></filter></defs>`;

export function arte(semente: number, titulo: string, tipo: string, semTexto = false) {
  const W = 720, H = 900; const parede = TONS[(semente * 5 + (semente >> 2)) % TONS.length][0]; let c = "";
  switch (semTexto ? 6 : (semente * 3 + (semente >> 1)) % 6) {
    // título sobre a foto
    case 0: { const ls = linhas(titulo, 17, 5); c = `${cena(semente, 690, 1.1)}<rect width="720" height="520" fill="#000" opacity=".2"/>${texto(ls, 48, 122, cabe(ls, 74, 380), "#fff", LIMPA, 700, "start", 1.12)}`; break; }
    // bloco de notas do celular
    case 1: c = `<rect width="${W}" height="${H}" fill="#fbfbf9"/><text x="48" y="92" font-family="${LIMPA}" font-size="30" fill="#8a8a86">‹ Notas</text><path d="M0 128H720" stroke="#e4e4e0" stroke-width="2"/>${texto(linhas(titulo, 23, 8), 48, 226, 47, "#1c1c1b", LIMPA, 600, "start", 1.26)}`; break;
    // resposta a comentário
    case 2: { const ls = linhas(titulo, 25, 6); const h = ls.length * 50 + 74; c = `${cena(semente, 640, 1.25)}<rect x="52" y="84" width="616" height="${h}" rx="16" fill="#fff"/><path d="M96 ${82 + h}V${118 + h}L140 ${82 + h}Z" fill="#fff"/>${texto(ls, 88, 154, 42, "#1a1a1a", LIMPA, 600, "start", 1.19)}`; break; }
    // foto em cima, texto embaixo
    case 3: { const ls = linhas(titulo, 24, 5); c = `<g transform="translate(0 -210)">${cena(semente, 640, 1)}</g><rect y="530" width="720" height="370" fill="#f3f1ec"/>${texto(ls, 48, 606, cabe(ls, 52, 270), "#1d1c1a", SERIFA, 700, "start", 1.17)}`; break; }
    // legenda de vídeo
    case 4: { const ls = linhas(titulo, 23, 5); c = `${cena(semente, 590, 1.4)}${ls.map((l, i) => `<rect x="${360 - l.length * 12.6 - 18}" y="${84 + i * 62}" width="${l.length * 25.2 + 36}" height="63" rx="8" fill="#fff"/>`).join("")}${texto(ls, 360, 130, 44, "#111", LIMPA, 700, "middle", 62 / 44)}`; break; }
    // só texto
    case 5: { const ls = linhas(titulo, 16, 7); c = `<rect width="${W}" height="${H}" fill="#191919"/>${texto(ls, 48, 150, cabe(ls, 82, 640), "#f4f4f2", LIMPA, 700, "start", 1.1)}`; break; }
    default: c = cena(semente, 590, 1.3);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(tipo)}">${defs(parede)}${c}<rect width="${W}" height="${H}" filter="url(#g)" opacity=".12"/></svg>`;
}
