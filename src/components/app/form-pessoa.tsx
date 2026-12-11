"use client";

import { useActionState } from "react";
import { salvarPessoa, type EstadoPessoa } from "@/app/acoes/pessoas";
import { Aviso, Botao, Campo, Selecao } from "@/components/ui";

export type ValoresPessoa = {
  id?: string;
  nome?: string;
  apelido?: string | null;
  whatsapp?: string;
  aniversario?: string;
  situacao?: "visitante" | "frequentador" | "membro";
  familia?: string | null;
  parentesco?: string | null;
  membroDesde?: string | null;
  observacao?: string | null;
  cargoIds?: string[];
};

export function FormPessoa({
  valores,
  familias,
  cargos,
  podeSituacao,
}: {
  valores: ValoresPessoa;
  familias: string[];
  cargos: { id: string; nome: string }[];
  podeSituacao: boolean;
}) {
  const [estado, acao, pendente] = useActionState<EstadoPessoa, FormData>(salvarPessoa, null);
  return (
    <form action={acao} noValidate className="space-y-1">
      {valores.id && <input type="hidden" name="id" value={valores.id} />}
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}

      <Campo id="nome" name="nome" rotulo="Nome completo" defaultValue={valores.nome} autoComplete="off" required />
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Campo id="apelido" name="apelido" rotulo="Como a igreja chama" defaultValue={valores.apelido ?? ""} placeholder="Ex.: Cida, Seu Antônio" />
        <Campo id="whatsapp" name="whatsapp" type="tel" inputMode="tel" rotulo="WhatsApp" defaultValue={valores.whatsapp ?? ""} placeholder="(11) 98765-4321" />
        <Campo id="aniversario" name="aniversario" inputMode="numeric" rotulo="Aniversário" defaultValue={valores.aniversario ?? ""} placeholder="15/03 ou 15/03/1980" />
        {podeSituacao ? (
          <Selecao id="situacao" name="situacao" rotulo="Situação" defaultValue={valores.situacao ?? "frequentador"}>
            <option value="membro">Membro</option>
            <option value="frequentador">Frequentador</option>
            <option value="visitante">Visitante</option>
          </Selecao>
        ) : (
          <input type="hidden" name="situacao" value={valores.situacao ?? "frequentador"} />
        )}
        <Campo id="familia" name="familia" rotulo="Família" list="familias" defaultValue={valores.familia ?? ""} placeholder="Ex.: Souza" ajuda="Mesmo nome para todos da casa." />
        <datalist id="familias">
          {familias.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <Campo id="parentesco" name="parentesco" rotulo="Parentesco" defaultValue={valores.parentesco ?? ""} placeholder="responsável, esposa, filho…" />
        <Campo id="membroDesde" name="membroDesde" rotulo="Membro desde" defaultValue={valores.membroDesde ?? ""} placeholder="Ano ou data" />
      </div>

      {podeSituacao && cargos.length > 0 && (
        <fieldset className="mb-4">
          <input type="hidden" name="cargosEnviados" value="1" />
          <legend className="mb-2 text-sm font-bold">Cargos na igreja</legend>
          <div className="flex flex-wrap gap-2">
            {cargos.map((c) => (
              <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-linha bg-superficie px-4 text-sm has-checked:border-azul has-checked:bg-azul-50 has-checked:font-bold">
                <input type="checkbox" name="cargos" value={c.id} defaultChecked={valores.cargoIds?.includes(c.id)} className="size-4 accent-[#4f86b5]" />
                {c.nome}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mb-4 flex flex-col gap-1.5">
        <label htmlFor="observacao" className="text-sm font-bold">
          Observação
        </label>
        <textarea
          id="observacao"
          name="observacao"
          rows={3}
          defaultValue={valores.observacao ?? ""}
          className="rounded-campo border border-linha bg-superficie px-4 py-3 outline-none focus:border-azul focus:ring-2 focus:ring-azul-100"
        />
        <small className="text-sm text-apagado">Só informação prática (ex.: mora longe, trabalha aos domingos). Nada de assunto pastoral.</small>
      </div>

      <Botao variante="primario" tamanho="lg" disabled={pendente} className="w-full sm:w-auto">
        {pendente ? "Salvando…" : "Salvar"}
      </Botao>
    </form>
  );
}
