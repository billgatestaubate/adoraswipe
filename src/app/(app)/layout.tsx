import { redirect } from "next/navigation"; import { acessoLivre, ehPro, usuarioAtual } from "@/lib/auth"; import { um } from "@/lib/db"; import { MARCA, nomePlano } from "@/lib/marca"; import { tr } from "@/lib/i18n"; import { pagamentoDemo } from "@/lib/stripe"; import { Casca } from "@/components/Topo";
export default async function L({ children }: { children: React.ReactNode }) {
  const u = await usuarioAtual(); if (!u && (await acessoLivre())) redirect("/entrar"); const { en } = await tr();
  return <Casca marca={MARCA.nome} demo={pagamentoDemo()} usuario={u && { nome: u.nome, novo: !u.bemvindo, admin: u.papel === "admin", pro: ehPro(u), plano: nomePlano(u.papel === "admin" ? "pro" : u.plano, en) }} alertas={u ? um("SELECT count(*) n FROM alertas WHERE usuario_id=? AND lido=0", u.id).n : 0}>{children}</Casca>;
}
