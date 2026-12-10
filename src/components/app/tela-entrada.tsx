import Image from "next/image";
import type { ReactNode } from "react";

/**
 * Moldura das telas públicas (entrar, convite, sem acesso).
 * Celular: logo no topo e formulário em tela cheia.
 * Computador: painel da marca à esquerda e formulário à direita.
 */
export function TelaEntrada({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-marinho p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(247,123,48,.45), rgba(247,123,48,0) 65%)" }}
        />
        <div className="relative w-fit rounded-2xl bg-white px-5 py-4">
          <Image src="/marca/metodista-livre.png" alt="Metodista Livre" width={180} height={63} priority />
        </div>
        <div className="relative max-w-md">
          <p className="mb-3 text-xs font-bold tracking-[0.12em] text-[#9DC0E0] uppercase">Membresia e presença</p>
          <p className="font-titulo text-5xl leading-[1.05] font-bold">
            Saiba quem veio, <em className="font-normal text-chama italic">e quem precisa de você.</em>
          </p>
          <p className="mt-5 text-lg text-white/75">
            O cadastro da igreja, a chamada do domingo e quem não veio, num lugar só, no seu celular.
          </p>
        </div>
        <p className="relative text-sm text-white/50">Church OS · nome provisório</p>
      </aside>

      <main className="flex flex-col px-5 pt-8 pb-seguro sm:px-10 lg:justify-center lg:px-16">
        <div className="mb-10 lg:hidden">
          <Image src="/marca/metodista-livre.png" alt="Metodista Livre" width={150} height={53} priority />
        </div>
        <div className="mx-auto w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
