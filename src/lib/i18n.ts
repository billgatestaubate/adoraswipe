import { cookies } from "next/headers";
import { cache } from "react";
export type Lang = "pt" | "en";
export type T = (pt: string, en: string) => string;
export const idioma = cache(async (): Promise<Lang> => ((await cookies()).get("garimpo_lang")?.value === "en" ? "en" : "pt"));
export async function tr() {
  const lang = await idioma();
  return { lang, en: lang === "en", t: ((pt, en) => (lang === "en" ? en : pt)) as T };
}
