"use client";

import clsx from "clsx";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

/** Pontinhos de presença nos últimos domingos (azul = veio). */
export function Pontos({ valores, grande = false }: { valores: boolean[]; grande?: boolean }) {
  if (!valores.length) return <span className="text-xs text-apagado">sem chamadas ainda</span>;
  return (
    <span className="inline-flex gap-1" aria-label={`Veio em ${valores.filter(Boolean).length} de ${valores.length} domingos`}>
      {valores.map((v, i) => (
        <span key={i} className={clsx("rounded-full", grande ? "size-5 rounded-md" : "size-2.5", v ? "bg-azul" : "bg-linha")} />
      ))}
    </span>
  );
}

/** Busca que atualiza a URL (dá para compartilhar e voltar). */
export function BuscaPessoas({ inicial }: { inicial: string }) {
  const router = useRouter();
  const caminho = usePathname();
  const params = useSearchParams();
  const [valor, setValor] = useState(inicial);
  const [, iniciar] = useTransition();

  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams(params.toString());
      if (valor.trim()) p.set("q", valor.trim());
      else p.delete("q");
      if ((params.get("q") ?? "") !== valor.trim()) iniciar(() => router.replace(`${caminho}?${p.toString()}`, { scroll: false }));
    }, 250);
    return () => clearTimeout(t);
  }, [valor, caminho, params, router]);

  return (
    <div className="relative flex-1">
      <span aria-hidden className="pointer-events-none absolute top-3 left-4 text-xl text-apagado">
        ⌕
      </span>
      <input
        type="search"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        placeholder="Buscar por nome, apelido, família ou telefone"
        aria-label="Buscar pessoas"
        className="h-12 w-full rounded-campo border border-linha bg-superficie pr-4 pl-11 outline-none focus:border-azul focus:ring-2 focus:ring-azul-100"
      />
    </div>
  );
}
