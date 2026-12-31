/** Enquanto o servidor está no ar, confere de hora em hora se a coleta do dia já rodou. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Na Vercel o servidor liga e desliga a cada visita: coleta e agente rodam só no computador do dono.
  if (process.env.VERCEL === "1" || process.env.NUVEM === "1") return;
  const conferir = async () => {
    try {
      const { um } = await import("./lib/db");
      const { rodarDiario } = await import("./lib/diario");
      const c = um("SELECT valor FROM config WHERE chave='diario'");
      if (!c || JSON.parse(c.valor).quando.slice(0, 10) < new Date().toISOString().slice(0, 10)) await rodarDiario();
    } catch (e) { console.error("[diario]", (e as Error).message); }
  };
  setTimeout(conferir, 5000);
  setInterval(conferir, 3600000);
  // O agente de ofertas decide sozinho se já está na hora da próxima rodada.
  setInterval(async () => {
    try { await (await import("./lib/minerador")).conferirAgente(); } catch (e) { console.error("[agente]", (e as Error).message); }
  }, 60000);
}
