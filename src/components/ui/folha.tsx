"use client";

import clsx from "clsx";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";

/**
 * Folha (dialog acessível): sobe de baixo no celular e abre como painel lateral no computador.
 */
export function Folha({
  aberta,
  aoMudar,
  titulo,
  sobretitulo,
  children,
}: {
  aberta: boolean;
  aoMudar: (aberta: boolean) => void;
  titulo: string;
  sobretitulo?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={aberta} onOpenChange={aoMudar}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-marinho/35" />
        <Dialog.Content
          className={clsx(
            "fixed z-50 overflow-y-auto bg-superficie shadow-folha outline-none",
            "inset-x-0 bottom-0 max-h-[90dvh] animate-subir rounded-t-cartao px-5 pt-5 pb-seguro",
            "md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[460px] md:animate-deslizar md:rounded-none md:p-7",
          )}
          aria-describedby={undefined}
        >
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-linha md:hidden" aria-hidden />
          <div className="mb-5 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              {sobretitulo && <p className="mb-1 text-xs font-bold tracking-[0.12em] text-azul uppercase">{sobretitulo}</p>}
              <Dialog.Title className="font-titulo text-[28px] leading-tight font-bold">{titulo}</Dialog.Title>
            </div>
            <Dialog.Close className="grid size-11 flex-none place-items-center rounded-campo border border-linha text-xl" aria-label="Fechar">
              ×
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
