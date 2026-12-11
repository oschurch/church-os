"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";

const itens = [
  { href: "/inicio", rotulo: "Início", icone: "⌂" },
  { href: "/chamada", rotulo: "Chamada", icone: "✓" },
  { href: "/faltas", rotulo: "Quem não veio", curto: "Faltas", icone: "!" },
  { href: "/pessoas", rotulo: "Pessoas", icone: "☰" },
];

/** Menu lateral no computador e barra inferior no celular (o mesmo componente, dois layouts). */
export function Menu({ mostrarConfig }: { mostrarConfig: boolean }) {
  return <ListaMenu mostrarConfig={mostrarConfig} caminho={usePathname()} />;
}

/** Versão sem rota ativa: aparece por um instante enquanto o endereço chega (rotas dinâmicas). */
export function MenuSemDestaque({ mostrarConfig }: { mostrarConfig: boolean }) {
  return <ListaMenu mostrarConfig={mostrarConfig} caminho="" />;
}

function ListaMenu({ mostrarConfig, caminho }: { mostrarConfig: boolean; caminho: string }) {
  const lista = mostrarConfig ? [...itens, { href: "/configuracoes", rotulo: "Configurações", curto: "Ajustes", icone: "⚙" }] : itens;

  return (
    <nav aria-label="Principal" className="flex w-full flex-row gap-1 lg:flex-col">
      {lista.map((item) => {
        const ativo = !!caminho && (caminho === item.href || caminho.startsWith(item.href + "/"));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={ativo ? "page" : undefined}
            className={clsx(
              "group flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-bold transition-colors lg:min-h-12 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base",
              ativo ? "bg-azul-50 text-marinho lg:bg-marinho lg:text-white" : "text-suave hover:bg-azul-50 hover:text-marinho",
            )}
          >
            <span
              aria-hidden
              className={clsx(
                "grid size-7 place-items-center rounded-lg text-sm",
                ativo ? "bg-marinho text-white lg:bg-white/15" : "bg-azul-50 text-azul-600",
              )}
            >
              {item.icone}
            </span>
            <span className="lg:hidden">{item.curto ?? item.rotulo}</span>
            <span className="hidden lg:inline">{item.rotulo}</span>
          </Link>
        );
      })}
    </nav>
  );
}
