"use client";

import { useActionState, useState } from "react";
import { novoLinkChamada, type EstadoLink } from "@/app/acoes/equipe";
import { Aviso, Botao, classeBotao } from "@/components/ui";

/** Gera o link da chamada (mostrado uma vez) para enviar a quem faz a chamada. */
export function GerarLinkChamada({ temLink }: { temLink: boolean }) {
  const [estado, acao, pendente] = useActionState<EstadoLink, FormData>(novoLinkChamada, null);
  const [copiado, setCopiado] = useState(false);
  // Guarda se já existia um link antes de gerar (a página recarrega e "temLink" vira true)
  const [jaTinhaLink] = useState(temLink);
  const texto = estado?.link
    ? `Este é o link da chamada do culto. Abra no domingo, marque quem veio e feche a chamada no fim. Não precisa de senha: ${estado.link}`
    : "";
  return (
    <div>
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado?.link ? (
        <div className="rounded-cartao border border-ok/30 bg-ok-50 p-4">
          <Aviso tipo="ok">
            {jaTinhaLink ? "Link novo criado. O anterior parou de funcionar." : "Link criado."} Envie para quem faz a chamada.
          </Aviso>
          <div className="mb-3 rounded-campo border border-linha bg-superficie px-3 py-2.5 text-sm break-all text-suave">{estado.link}</div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Botao
              type="button"
              className="sm:flex-1"
              onClick={async () => {
                await navigator.clipboard.writeText(estado.link!);
                setCopiado(true);
              }}
            >
              {copiado ? "Link copiado ✓" : "Copiar link"}
            </Botao>
            <a className={`${classeBotao("whatsapp")} sm:flex-1`} href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
              Enviar pelo WhatsApp
            </a>
          </div>
        </div>
      ) : (
        <form action={acao}>
          <Botao variante="primario" disabled={pendente}>
            {pendente ? "Criando…" : temLink ? "Gerar um link novo" : "Criar link da chamada"}
          </Botao>
        </form>
      )}
    </div>
  );
}
