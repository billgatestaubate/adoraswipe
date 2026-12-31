import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { semear } from "./semente";
import { NUVEM, pastaNuvem, prepararBanco } from "./nuvem";

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS usuarios(
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, nome TEXT NOT NULL, senha TEXT, papel TEXT NOT NULL DEFAULT 'membro',
  plano TEXT NOT NULL DEFAULT 'gratis', ciclo TEXT, plano_ate TEXT, stripe_cliente TEXT, stripe_assinatura TEXT,
  nichos TEXT NOT NULL DEFAULT '[]', creditos_usados INTEGER NOT NULL DEFAULT 0, creditos_mes TEXT, avisos_email INTEGER NOT NULL DEFAULT 1,
  criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessoes(token TEXT PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, expira TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS links(token TEXT PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, tipo TEXT NOT NULL, expira TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tentativas(chave TEXT NOT NULL, quando INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS i_tent ON tentativas(chave, quando);
CREATE TABLE IF NOT EXISTS ofertas(
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, nome TEXT NOT NULL, anunciante TEXT NOT NULL DEFAULT '', dominio TEXT NOT NULL DEFAULT '',
  mercado TEXT NOT NULL DEFAULT 'BR', idioma TEXT NOT NULL DEFAULT 'PT', nicho TEXT NOT NULL DEFAULT 'Outros', classe TEXT NOT NULL DEFAULT 'white',
  tipo TEXT NOT NULL DEFAULT 'Infoproduto', funil TEXT NOT NULL DEFAULT 'VSL', trafego TEXT NOT NULL DEFAULT 'Meta', checkout TEXT NOT NULL DEFAULT '',
  preco TEXT NOT NULL DEFAULT '', tags TEXT NOT NULL DEFAULT '[]', descricao TEXT NOT NULL DEFAULT '', copy TEXT NOT NULL DEFAULT '',
  publica INTEGER NOT NULL DEFAULT 0, demo INTEGER NOT NULL DEFAULT 0, meta_pagina TEXT, meta_paises TEXT,
  no_ar_desde TEXT NOT NULL, criado TEXT NOT NULL DEFAULT (datetime('now')),
  ads INTEGER NOT NULL DEFAULT 0, var7 REAL, tracao REAL NOT NULL DEFAULT 0, dias INTEGER NOT NULL DEFAULT 0, pico INTEGER NOT NULL DEFAULT 0,
  teor INTEGER NOT NULL DEFAULT 0, partes TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'teste', spark TEXT NOT NULL DEFAULT '[]', coletado TEXT);
CREATE INDEX IF NOT EXISTS i_of_ads ON ofertas(ads);
CREATE TABLE IF NOT EXISTS coletas(oferta_id INTEGER NOT NULL REFERENCES ofertas(id) ON DELETE CASCADE, dia TEXT NOT NULL, ads INTEGER NOT NULL, PRIMARY KEY(oferta_id, dia)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS criativos(id INTEGER PRIMARY KEY, oferta_id INTEGER NOT NULL REFERENCES ofertas(id) ON DELETE CASCADE, tipo TEXT NOT NULL,
  titulo TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', transcricao TEXT NOT NULL DEFAULT '', semente INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS i_cr ON criativos(oferta_id);
CREATE TABLE IF NOT EXISTS etapas(id INTEGER PRIMARY KEY, oferta_id INTEGER NOT NULL REFERENCES ofertas(id) ON DELETE CASCADE, tipo TEXT NOT NULL,
  titulo TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', preco TEXT NOT NULL DEFAULT '', resumo TEXT NOT NULL DEFAULT '', ordem INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS quadro(usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, oferta_id INTEGER NOT NULL REFERENCES ofertas(id) ON DELETE CASCADE,
  coluna TEXT NOT NULL DEFAULT 'salvas', ordem REAL NOT NULL DEFAULT 0, notas TEXT NOT NULL DEFAULT '{}', criado TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(usuario_id, oferta_id));
CREATE TABLE IF NOT EXISTS puladas(usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, oferta_id INTEGER NOT NULL REFERENCES ofertas(id) ON DELETE CASCADE, PRIMARY KEY(usuario_id, oferta_id));
CREATE TABLE IF NOT EXISTS vigia(usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, oferta_id INTEGER NOT NULL REFERENCES ofertas(id) ON DELETE CASCADE,
  limiar INTEGER NOT NULL DEFAULT 20, base INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(usuario_id, oferta_id));
CREATE TABLE IF NOT EXISTS vigia_anunciantes(usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, anunciante TEXT NOT NULL, criado TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(usuario_id, anunciante));
CREATE TABLE IF NOT EXISTS buscas(id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, nome TEXT NOT NULL, params TEXT NOT NULL,
  alerta INTEGER NOT NULL DEFAULT 1, vista_ate INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS alertas(id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, link TEXT NOT NULL, pt TEXT NOT NULL, en TEXT NOT NULL,
  lido INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS conversas(id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, oferta_id INTEGER REFERENCES ofertas(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL, criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS mensagens(id INTEGER PRIMARY KEY, conversa_id INTEGER NOT NULL REFERENCES conversas(id) ON DELETE CASCADE, papel TEXT NOT NULL, texto TEXT NOT NULL, criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS produtos(id INTEGER PRIMARY KEY, linha TEXT NOT NULL, nome TEXT NOT NULL, autor TEXT NOT NULL DEFAULT '', site TEXT NOT NULL DEFAULT '', categoria TEXT NOT NULL DEFAULT '', pais TEXT NOT NULL DEFAULT 'BR',
  dados TEXT NOT NULL DEFAULT '{}', ordem REAL NOT NULL DEFAULT 0, anuncia INTEGER NOT NULL DEFAULT 0, demo INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS favoritos(usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, tipo TEXT NOT NULL, ref TEXT NOT NULL, criado TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(usuario_id, tipo, ref));
CREATE TABLE IF NOT EXISTS capturas(id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, titulo TEXT NOT NULL, url TEXT NOT NULL, texto TEXT NOT NULL DEFAULT '', criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS aulas(id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, quando TEXT NOT NULL, link TEXT NOT NULL DEFAULT '', gravacao TEXT NOT NULL DEFAULT '', descricao TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS relatos(id INTEGER PRIMARY KEY, usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL, oferta_id INTEGER REFERENCES ofertas(id) ON DELETE CASCADE, motivo TEXT NOT NULL, texto TEXT NOT NULL DEFAULT '', resolvido INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS emails(id INTEGER PRIMARY KEY, para TEXT NOT NULL, assunto TEXT NOT NULL, corpo TEXT NOT NULL, estado TEXT NOT NULL, criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS pagamentos(id TEXT PRIMARY KEY, usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL, tipo TEXT NOT NULL, valor INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS agente_termos(id INTEGER PRIMARY KEY, termo TEXT NOT NULL, pais TEXT NOT NULL DEFAULT 'BR', nicho TEXT NOT NULL DEFAULT '', etiqueta TEXT NOT NULL DEFAULT '', ativo INTEGER NOT NULL DEFAULT 1,
  ultima TEXT, resultados INTEGER, novas INTEGER NOT NULL DEFAULT 0, UNIQUE(termo, pais));
CREATE TABLE IF NOT EXISTS agente_paginas(pagina TEXT PRIMARY KEY, motivo TEXT NOT NULL, ads INTEGER NOT NULL DEFAULT 0, visto TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS config(chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
`;

export const pastaDados = () => path.resolve(/* turbopackIgnore: true */ process.env.DATA_DIR || (NUVEM ? pastaNuvem() : "data"));
const g = globalThis as unknown as { __garimpo?: DatabaseSync };

export function db() {
  if (g.__garimpo) return g.__garimpo;
  mkdirSync(path.join(pastaDados(), "uploads"), { recursive: true });
  if (NUVEM) prepararBanco(path.join(pastaDados(), "garimpo.db"));
  const d = new DatabaseSync(path.join(pastaDados(), "garimpo.db"));
  d.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL;");
  d.exec(ESQUEMA);
  // Bancos criados antes do agente não têm estas colunas
  if (!d.prepare("SELECT 1 FROM pragma_table_info('criativos') WHERE name='capa'").get()) d.exec("ALTER TABLE criativos ADD COLUMN capa TEXT NOT NULL DEFAULT ''");
  if (!d.prepare("SELECT 1 FROM pragma_table_info('ofertas') WHERE name='origem'").get()) d.exec("ALTER TABLE ofertas ADD COLUMN origem TEXT NOT NULL DEFAULT ''");
  const temColuna = (c: string) => !!d.prepare("SELECT 1 FROM pragma_table_info('ofertas') WHERE name=?").get(c);
  for (const [c, t] of [["oculta", "INTEGER NOT NULL DEFAULT 0"], ["vsl", "TEXT NOT NULL DEFAULT ''"], ["vsl_seg", "INTEGER NOT NULL DEFAULT 0"], ["vsl_visto", "TEXT"], ["low", "INTEGER NOT NULL DEFAULT 0"], ["valor", "REAL NOT NULL DEFAULT 0"], ["preco_visto", "TEXT"], ["criativos_visto", "TEXT"]]) if (!temColuna(c)) d.exec(`ALTER TABLE ofertas ADD COLUMN ${c} ${t}`);
  // O que o público vê: as ofertas de demonstração somem assim que existe uma oferta real
  if (!d.prepare("SELECT 1 FROM pragma_table_info('usuarios') WHERE name='bemvindo'").get()) d.exec("ALTER TABLE usuarios ADD COLUMN bemvindo INTEGER NOT NULL DEFAULT 0");
  d.exec("DROP VIEW IF EXISTS vitrine; CREATE VIEW vitrine AS SELECT * FROM ofertas WHERE oculta=0 AND (demo=0 OR NOT EXISTS(SELECT 1 FROM ofertas WHERE demo=0))");
  // Busca sem acento e sem diferença de maiúsculas
  d.function("limpa", { deterministic: true }, (s) => normal(String(s ?? "")));
  if (!d.prepare("SELECT 1 FROM config WHERE chave='semeado'").get()) {
    d.exec("BEGIN IMMEDIATE");
    try {
      semear(d);
      d.prepare("INSERT INTO config VALUES('semeado', datetime('now'))").run();
      d.exec("COMMIT");
    } catch (e) { d.exec("ROLLBACK"); throw e; }
  }
  return (g.__garimpo = d);
}
export const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type P = SQLInputValue[];
// O node:sqlite devolve objetos sem protótipo, que o React não aceita como props: por isso o spread.
export const um = <T = any>(sql: string, ...p: P) => { const r = db().prepare(sql).get(...p); return (r ? { ...r } : undefined) as T | undefined; };
export const todos = <T = any>(sql: string, ...p: P) => db().prepare(sql).all(...p).map((r) => ({ ...r })) as T[];
export const roda = (sql: string, ...p: P) => { const r = db().prepare(sql).run(...p); return { id: Number(r.lastInsertRowid), n: Number(r.changes) }; };
export function transacao<T>(f: () => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try { const r = f(); d.exec("COMMIT"); return r; } catch (e) { d.exec("ROLLBACK"); throw e; }
}
