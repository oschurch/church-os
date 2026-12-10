"use client";

import { useState } from "react";
import { Aviso, Botao, classeBotao } from "@/components/ui";

/** Mostra o link do convite UMA vez, com copiar e enviar pelo WhatsApp de quem convidou. */
export function LinkConvite({ link, email, igreja }: { link: string; email?: string; igreja?: string }) {
  const [copiado, setCopiado] = useState(false);
  const texto = `Olá! Este é o seu convite para entrar${igreja ? ` na ${igreja}` : ""} no Church OS. Abra o link e crie sua conta com o e-mail ${email ?? ""}: ${link}`;
  return (
    <div className="rounded-cartao border border-ok/30 bg-ok-50 p-4">
      <Aviso tipo="ok">
        Convite criado{email ? ` para ${email}` : ""}. Envie o link abaixo. Ele vale por 7 dias e só funciona com esse e-mail.
      </Aviso>
      <div className="mb-3 rounded-campo border border-linha bg-superficie px-3 py-2.5 text-sm break-all text-suave">{link}</div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Botao
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopiado(true);
          }}
          className="sm:flex-1"
        >
          {copiado ? "Link copiado ✓" : "Copiar link"}
        </Botao>
        <a className={`${classeBotao("whatsapp")} sm:flex-1`} href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
          Enviar pelo WhatsApp
        </a>
      </div>
    </div>
  );
}
