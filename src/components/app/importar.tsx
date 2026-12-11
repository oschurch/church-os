"use client";

import clsx from "clsx";
import Link from "next/link";
import { useActionState, useState } from "react";
import { confirmarImportacao, previaImportacao, type EstadoImportacao, type EstadoPrevia } from "@/app/acoes/pessoas";
import { Aviso, Botao, BotaoLink, Cartao, Selecao } from "@/components/ui";
import { formatarAniversario, formatarWhatsapp } from "@/server/texto";

const EXEMPLO = "Maria José da Silva 11 98877-6655\nSeu Raimundo\nAna Lima - (11) 91234-5678";

export function Importar({ podeSituacao }: { podeSituacao: boolean }) {
  const [modo, setModo] = useState<"colar" | "planilha">("colar");
  const [previa, acaoPrevia, lendo] = useActionState<EstadoPrevia, FormData>(previaImportacao, null);
  const [resultado, acaoConfirmar, gravando] = useActionState<EstadoImportacao, FormData>(confirmarImportacao, null);

  if (resultado?.importadas !== undefined) {
    return (
      <Cartao className="text-center">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-ok-50 text-3xl font-extrabold text-ok">✓</div>
        <h2 className="font-titulo text-3xl font-bold">
          {resultado.importadas} {resultado.importadas === 1 ? "pessoa entrou" : "pessoas entraram"}
        </h2>
        {resultado.puladas && resultado.puladas.length > 0 && (
          <div className="mx-auto mt-4 max-w-md text-left">
            <p className="mb-2 font-bold">{resultado.puladas.length} ficaram de fora:</p>
            <ul className="space-y-1 text-sm text-suave">
              {resultado.puladas.map((p) => (
                <li key={p.linha}>
                  {p.nome}: {p.motivo}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <BotaoLink href="/pessoas" variante="primario">
            Ver as pessoas
          </BotaoLink>
          <BotaoLink href="/pessoas/importar">Importar mais</BotaoLink>
        </div>
      </Cartao>
    );
  }

  const linhas = previa?.linhas;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {(
          [
            ["colar", "≡", "Colar uma lista", "Do WhatsApp, do bloco de notas ou digitando no celular."],
            ["planilha", "▦", "Planilha", "Excel (.xlsx) ou .csv. Tem um modelo pronto."],
          ] as const
        ).map(([valor, icone, titulo, texto]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setModo(valor)}
            aria-pressed={modo === valor}
            className={clsx(
              "flex flex-col gap-2 rounded-cartao border-2 bg-superficie p-5 text-left shadow-cartao",
              modo === valor ? "border-marinho" : "border-linha",
            )}
          >
            <span className="grid size-11 place-items-center rounded-xl bg-azul-50 text-xl font-extrabold text-azul-600">{icone}</span>
            <strong>{titulo}</strong>
            <span className="text-sm text-suave">{texto}</span>
          </button>
        ))}
        <div className="flex flex-col gap-2 rounded-cartao border-2 border-dashed border-linha bg-fundo-2 p-5 opacity-80">
          <span className="grid size-11 place-items-center rounded-xl bg-chama-50 text-xl font-extrabold text-chama-600">◎</span>
          <strong>Foto do caderno</strong>
          <span className="text-sm text-suave">Fotografe a página e a IA monta a lista para você revisar.</span>
          <span className="w-fit rounded-full bg-chama-50 px-2.5 py-0.5 text-xs font-bold text-chama-600">Em breve · com IA</span>
        </div>
      </div>

      <Cartao>
        <form action={acaoPrevia}>
          {previa?.erro && <Aviso tipo="erro">{previa.erro}</Aviso>}
          {modo === "colar" ? (
            <div className="mb-4 flex flex-col gap-1.5">
              <label htmlFor="texto" className="text-sm font-bold">
                Cole a lista aqui, um nome por linha
              </label>
              <textarea
                id="texto"
                name="texto"
                rows={8}
                placeholder={EXEMPLO}
                className="rounded-campo border border-linha bg-superficie px-4 py-3 leading-relaxed outline-none focus:border-azul focus:ring-2 focus:ring-azul-100"
              />
              <small className="text-sm text-apagado">Se tiver telefone na linha, a gente separa sozinho.</small>
            </div>
          ) : (
            <div className="mb-4 space-y-3">
              <p className="text-suave">
                As colunas podem vir em qualquer ordem: <b>nome</b> (obrigatória), whatsapp, aniversario, situacao, familia, parentesco, <b>cargos</b>,
                membro_desde, observacao.
              </p>
              <a href="/modelo-importacao-pessoas.csv" download className="inline-block text-sm font-bold text-azul-600 hover:underline">
                Baixar o modelo de planilha
              </a>
              <input
                type="file"
                name="arquivo"
                accept=".xlsx,.csv"
                required
                className="block w-full rounded-campo border border-dashed border-linha bg-fundo-2 p-4 file:mr-4 file:min-h-10 file:rounded-xl file:border-0 file:bg-marinho file:px-4 file:font-bold file:text-white"
              />
            </div>
          )}
          <Botao variante="primario" disabled={lendo}>
            {lendo ? "Lendo…" : "Ver como vai ficar"}
          </Botao>
        </form>
      </Cartao>

      {linhas && (
        <Cartao>
          <form action={acaoConfirmar}>
            <input type="hidden" name="registros" value={JSON.stringify(linhas)} />
            <input type="hidden" name="origem" value={previa?.origem ?? "lista"} />
            <input type="hidden" name="arquivoNome" value={previa?.arquivoNome ?? ""} />
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[19px] font-extrabold">Prévia: {linhas.length} linhas</h2>
              <span className="text-sm text-suave">
                {linhas.filter((l) => l.whatsapp).length} com WhatsApp · {linhas.filter((l) => l.duplicada).length} já cadastradas
              </span>
            </div>
            {resultado?.erro && <Aviso tipo="erro">{resultado.erro}</Aviso>}

            <ul className="mb-5 divide-y divide-linha-2 rounded-campo border border-linha">
              {linhas.map((l) => (
                <li key={l.linha} className="flex items-start gap-3 px-3 py-3">
                  <input
                    type="checkbox"
                    name="linha"
                    value={l.linha}
                    defaultChecked={!l.duplicada}
                    disabled={l.duplicada}
                    aria-label={`Incluir ${l.nome}`}
                    className="mt-1 size-5 flex-none accent-[#19325c]"
                  />
                  <div className="min-w-0 flex-1">
                    <strong className="block">{l.nome}</strong>
                    <small className="block text-sm text-suave">
                      {[
                        l.whatsapp && formatarWhatsapp(l.whatsapp),
                        l.aniversario && `aniv. ${formatarAniversario(l.aniversario.dia, l.aniversario.mes)}`,
                        l.familia && `família ${l.familia}`,
                        l.situacao,
                        l.cargos.length && l.cargos.join(", "),
                      ]
                        .filter(Boolean)
                        .join(" · ") || "só o nome"}
                    </small>
                    {l.duplicada && <small className="block text-sm font-bold text-chama-600">Já está cadastrada: fica de fora.</small>}
                    {l.avisos.map((a) => (
                      <small key={a} className="block text-sm font-bold text-chama-600">
                        {a}
                      </small>
                    ))}
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              {podeSituacao ? (
                <div className="sm:w-72 [&>div]:mb-0">
                  <Selecao id="situacao" name="situacao" rotulo="Quem não tiver situação na lista entra como" defaultValue="membro">
                    <option value="membro">Membro</option>
                    <option value="frequentador">Frequentador</option>
                    <option value="visitante">Visitante</option>
                  </Selecao>
                </div>
              ) : (
                <input type="hidden" name="situacao" value="frequentador" />
              )}
              <Botao variante="primario" tamanho="lg" disabled={gravando}>
                {gravando ? "Gravando…" : "Colocar no sistema"}
              </Botao>
              <Link href="/pessoas" className="text-sm font-bold text-suave sm:ml-auto">
                Cancelar
              </Link>
            </div>
          </form>
        </Cartao>
      )}
    </div>
  );
}
