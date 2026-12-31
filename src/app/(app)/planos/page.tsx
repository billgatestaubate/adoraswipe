import { usuarioAtual } from "@/lib/auth"; import { tr } from "@/lib/i18n"; import { pagamentoDemo } from "@/lib/stripe"; import { Planos } from "@/components/Conta";
export const metadata = { title: "Planos" };
export default async function P() { const u = await usuarioAtual(); const { t } = await tr(); return <><div className="cab" style={{ justifyContent: "center" }}><div><h1>{t("Escolha seu plano", "Choose your plan")}</h1></div></div><Planos atual={u?.papel === "admin" ? "pro" : u?.plano ?? ""} logado={!!u} demo={pagamentoDemo()} /></>; }
