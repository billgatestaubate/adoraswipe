import { roda, todos, transacao, um } from "./db";
import { enviar } from "./email";
import { siteUrl } from "./marca";
import { contarAtivos, metaLigada } from "./meta";
import { somaDias } from "./metricas";
import { hojeISO, novasDaBusca, recalcularTudo, registrarColeta } from "./ofertas";
import type { Usuario } from "./auth";

export function alertar(usuarioId: number, link: string, pt: string, en: string) {
  roda("INSERT INTO alertas(usuario_id,link,pt,en) VALUES(?,?,?,?)", usuarioId, link, pt, en);
}
/** Avisa quem vigia o anunciante quando uma oferta nova dele entra na biblioteca. */
export function avisarAnunciante(anunciante: string, nome: string, slug: string) {
  if (!anunciante) return;
  for (const v of todos("SELECT usuario_id FROM vigia_anunciantes WHERE anunciante=?", anunciante))
    alertar(v.usuario_id, `/ofertas/${slug}`, `${anunciante} colocou uma oferta nova: ${nome}`, `${anunciante} has a new offer: ${nome}`);
}

const g = globalThis as unknown as { __diario?: Promise<Resultado> };
export type Resultado = { quando: string; demo: number; meta: number; avisos: string[]; alertas: number };
/** Coleta do dia + métricas + alertas. Pode rodar mais de uma vez por dia sem duplicar coleta. */
export function rodarDiario() { return (g.__diario ??= executar().finally(() => { g.__diario = undefined; })); }

async function executar(): Promise<Resultado> {
  const hoje = hojeISO();
  const avisos: string[] = [];
  let demo = 0, meta = 0;

  transacao(() => {
    for (const o of todos("SELECT id, tracao, coletado FROM ofertas WHERE demo=1 AND coletado<?", hoje)) {
      let ads = um("SELECT ads FROM coletas WHERE oferta_id=? ORDER BY dia DESC LIMIT 1", o.id).ads as number;
      let dia = o.coletado as string;
      for (let i = 0; dia < hoje && i < 60; i++) {
        dia = somaDias(dia, 1);
        ads = Math.max(3, Math.min(9000, Math.round(ads * (1 + Math.max(-0.05, Math.min(0.05, o.tracao / 14)) + (Math.random() - 0.5) * 0.09))));
        registrarColeta(o.id, dia, ads);
      }
      demo++;
    }
  });

  if (metaLigada()) for (const o of todos("SELECT id, nome, meta_pagina, meta_paises, ads FROM ofertas WHERE meta_pagina<>'' AND demo=0 AND origem<>'agente'")) {
    try {
      const n = await contarAtivos(o.meta_pagina, o.meta_paises || "ALL");
      // Zero pode ser falta de cobertura da API, não pausa. Não apagamos o histórico por causa disso.
      if (n === 0) { avisos.push(`${o.nome}: a API não devolveu anúncios; valor anterior mantido.`); continue; }
      registrarColeta(o.id, hoje, n); meta++;
    } catch (e) {
      avisos.push(`${o.nome}: ${(e as Error).message}`);
      if (/Meta (190|4|17|613)\b/.test((e as Error).message)) { avisos.push("Coleta da Meta interrompida: token inválido ou limite de uso."); break; }
    }
  }
  recalcularTudo();

  const antes = um("SELECT coalesce(max(id),0) n FROM alertas").n as number;
  transacao(() => {
    for (const v of todos("SELECT v.usuario_id, v.oferta_id, v.limiar, v.base, o.ads, o.nome, o.slug FROM vigia v JOIN ofertas o ON o.id=v.oferta_id")) {
      const d = v.base ? ((v.ads - v.base) / v.base) * 100 : 0;
      if (Math.abs(d) < v.limiar) continue;
      const p = Math.abs(Math.round(d));
      alertar(v.usuario_id, `/ofertas/${v.slug}`, `${v.nome} ${d > 0 ? "subiu" : "caiu"} ${p}%: ${v.base} → ${v.ads} anúncios`, `${v.nome} is ${d > 0 ? "up" : "down"} ${p}%: ${v.base} → ${v.ads} ads`);
      roda("UPDATE vigia SET base=? WHERE usuario_id=? AND oferta_id=?", v.ads, v.usuario_id, v.oferta_id);
    }
    const teto = um("SELECT coalesce(max(id),0) n FROM ofertas").n as number;
    for (const b of todos("SELECT b.*, u.plano, u.papel FROM buscas b JOIN usuarios u ON u.id=b.usuario_id WHERE b.alerta=1")) {
      const n = novasDaBusca(JSON.parse(b.params), { plano: b.plano, papel: b.papel } as Usuario, b.vista_ate);
      if (n) alertar(b.usuario_id, `/ofertas?${new URLSearchParams({ ...JSON.parse(b.params), ordem: "novas" })}`, `${n} ${n === 1 ? "oferta nova" : "ofertas novas"} na busca "${b.nome}"`, `${n} new ${n === 1 ? "offer" : "offers"} in "${b.nome}"`);
      roda("UPDATE buscas SET vista_ate=? WHERE id=?", teto, b.id);
    }
  });
  const novos = todos("SELECT a.*, u.email, u.avisos_email FROM alertas a JOIN usuarios u ON u.id=a.usuario_id WHERE a.id>?", antes);
  const porEmail = new Map<string, string[]>();
  for (const a of novos) if (a.avisos_email) porEmail.set(a.email, [...(porEmail.get(a.email) ?? []), a.pt]);
  for (const [email, linhas] of porEmail) await enviar(email, `${linhas.length} ${linhas.length === 1 ? "novidade" : "novidades"} nas ofertas que você acompanha`, linhas.map((l) => `• ${l}`).join("\n"), { rotulo: "Ver tudo", url: `${siteUrl()}/alertas` });

  const res: Resultado = { quando: new Date().toISOString(), demo, meta, avisos: avisos.slice(0, 30), alertas: novos.length };
  roda("INSERT INTO config VALUES('diario',?) ON CONFLICT DO UPDATE SET valor=excluded.valor", JSON.stringify(res));
  return res;
}
