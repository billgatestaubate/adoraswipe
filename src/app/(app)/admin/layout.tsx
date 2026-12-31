import Link from "next/link"; import { exigirAdmin } from "@/lib/auth"; import { um } from "@/lib/db"; import { NavAdmin } from "@/components/Admin";
export const metadata = { title: "Administração" };
export default async function L({ children }: { children: React.ReactNode }) { await exigirAdmin(); return <><div className="tira" style={{ marginBottom: 22 }}><NavAdmin relatos={um("SELECT count(*) n FROM relatos WHERE resolvido=0").n} /><Link className="bt forte peq" href="/admin/ofertas/nova">Nova oferta</Link></div>{children}</>; }
