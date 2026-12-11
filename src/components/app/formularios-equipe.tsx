"use client";

import { useActionState } from "react";
import { convidar, criarIgrejaEConvidar, novoConvitePastor, type EstadoConvite } from "@/app/acoes/equipe";
import { Aviso, Botao, Campo, Selecao } from "@/components/ui";
import { LinkConvite } from "./link-convite";
import { NOME_PAPEL, PAPEIS } from "@/server/permissoes";

export function FormConvidarEquipe() {
  const [estado, acao, pendente] = useActionState<EstadoConvite, FormData>(convidar, null);
  return (
    <form action={acao} noValidate>
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <div className="grid gap-x-3 sm:grid-cols-[1fr_200px]">
        <Campo id="email" name="email" type="email" rotulo="E-mail da pessoa" inputMode="email" required />
        <Selecao id="papel" name="papel" rotulo="Acesso" defaultValue="lider">
          {PAPEIS.map((p) => (
            <option key={p} value={p}>
              {NOME_PAPEL[p]}
            </option>
          ))}
        </Selecao>
      </div>
      <Botao variante="primario" disabled={pendente} className="mb-4 w-full sm:w-auto">
        {pendente ? "Criando convite…" : "Criar convite"}
      </Botao>
      {estado?.link && <LinkConvite link={estado.link} email={estado.email} igreja={estado.igreja} />}
    </form>
  );
}

export function FormNovaIgreja() {
  const [estado, acao, pendente] = useActionState<EstadoConvite, FormData>(criarIgrejaEConvidar, null);
  return (
    <form action={acao} noValidate>
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Campo id="nome" name="nome" rotulo="Nome da igreja" placeholder="Metodista Livre · Terra Preta" required />
      <div className="grid gap-x-3 sm:grid-cols-[1fr_160px]">
        <Campo id="cidade" name="cidade" rotulo="Cidade" placeholder="Mairiporã" />
        <Campo id="horario" name="horario" type="time" rotulo="Culto de domingo" defaultValue="18:00" />
      </div>
      <Campo id="email" name="email" type="email" rotulo="E-mail do pastor" inputMode="email" ajuda="Ele recebe o convite e entra como pastor." required />
      <Botao variante="primario" disabled={pendente} className="mb-4 w-full sm:w-auto">
        {pendente ? "Criando…" : "Criar igreja e convite"}
      </Botao>
      {estado?.link && <LinkConvite link={estado.link} email={estado.email} igreja={estado.igreja} />}
    </form>
  );
}

export function FormReconvidarPastor({ igrejaId }: { igrejaId: string }) {
  const [estado, acao, pendente] = useActionState<EstadoConvite, FormData>(novoConvitePastor, null);
  return (
    <form action={acao} noValidate className="mt-3">
      <input type="hidden" name="igrejaId" value={igrejaId} />
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado?.link ? (
        <LinkConvite link={estado.link} email={estado.email} />
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1 [&>div]:mb-0">
            <Campo id={`email-${igrejaId}`} name="email" type="email" rotulo="Novo convite de pastor" placeholder="e-mail do pastor" />
          </div>
          <Botao disabled={pendente}>{pendente ? "Criando…" : "Convidar"}</Botao>
        </div>
      )}
    </form>
  );
}
