import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Menu, MenuSemDestaque } from "@/components/app/menu";
import { Avatar, Carregando } from "@/components/ui";
import { exigirIgreja } from "@/lib/auth/sessao";
import { NOME_PAPEL } from "@/server/permissoes";

/**
 * Estrutura do app logado.
 * Celular: barra superior com a igreja + barra de navegação fixa embaixo.
 * Computador (lg+): menu lateral fixo à esquerda.
 * Tudo que depende da sessão fica atrás de <Suspense> (exigência do Cache Components).
 */
export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="fixed inset-x-0 bottom-0 z-20 border-t border-linha bg-superficie px-1.5 pt-1.5 pb-seguro lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-7 lg:border-t-0 lg:border-r lg:px-4 lg:pt-7 lg:pb-5">
        <Link href="/inicio" className="hidden px-2 lg:block">
          <Image src="/marca/metodista-livre.png" alt="Início" width={150} height={53} priority />
        </Link>
        <Suspense fallback={<MenuSemDestaque mostrarConfig />}>
          <Menu mostrarConfig />
        </Suspense>
        <div className="mt-auto hidden lg:block">
          <Suspense fallback={null}>
            <RodapeUsuario />
          </Suspense>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-linha bg-fundo/95 px-4 py-3 backdrop-blur lg:hidden">
          <Image src="/marca/metodista-livre.png" alt="" width={92} height={32} />
          <Suspense fallback={null}>
            <NomeIgreja />
          </Suspense>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-9 lg:pb-16">
          <Suspense fallback={<Carregando />}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}

async function NomeIgreja() {
  const { igreja } = await exigirIgreja();
  return <span className="ml-auto truncate text-sm font-bold text-suave">{igreja.nome}</span>;
}

async function RodapeUsuario() {
  const { ctx, igreja, dono } = await exigirIgreja();
  return (
    <div className="space-y-3">
      {dono && (
        <Link href="/admin" className="block rounded-xl px-3 py-2 text-sm font-bold text-azul-600 hover:bg-azul-50">
          Painel dos donos →
        </Link>
      )}
      <Link href="/configuracoes" className="flex items-center gap-3 rounded-xl p-2 hover:bg-azul-50">
        <Avatar nome={ctx.usuario.nome} tamanho="sm" />
        <span className="min-w-0">
          <strong className="block truncate text-sm">{ctx.usuario.nome}</strong>
          <small className="block truncate text-xs text-apagado">
            {NOME_PAPEL[ctx.papel]} · {igreja.nome}
          </small>
        </span>
      </Link>
    </div>
  );
}
