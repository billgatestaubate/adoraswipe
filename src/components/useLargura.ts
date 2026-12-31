"use client";
import { useEffect, useRef, useState } from "react";
export function useLargura(inicial: number) {
  const r = useRef<HTMLDivElement>(null); const [w, setW] = useState(inicial);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width)))); o.observe(r.current!); return () => o.disconnect(); }, []);
  return [r, w] as const;
}
