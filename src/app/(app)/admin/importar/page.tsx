import { exigirAdmin } from "@/lib/auth"; import { Importar } from "@/components/Admin"; export default async function P() { await exigirAdmin(); return <Importar />; }
