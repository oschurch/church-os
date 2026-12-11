import type { Metadata } from "next";
import { Avatar, Botao, Cabecalho, Cartao, Selo } from "@/components/ui";
import { FormConvidarEquipe } from "@/components/app/formularios-equipe";
import { GerarLinkChamada } from "@/components/app/formularios-config";
import { adicionarCargo, cancelarConvite, desligarLinkChamada, mudarCargoAtivo, trocarIgreja } from "@/app/acoes/equipe";
import { sair } from "@/app/acoes/auth";
import { exigirIgreja } from "@/lib/auth/sessao";
import { listarCargos } from "@/server/cargos";
import { convitesPendentes } from "@/server/convites";
import { linkChamadaAtivo } from "@/server/encontros";
import { listarEquipe } from "@/server/equipe";
import { DESCRICAO_PAPEL, NOME_PAPEL, PAPEIS, pode } from "@/server/permissoes";

export const metadata: Metadata = { title: "Configurações" };

export default async function Configuracoes() {
  const { ctx, igreja, igrejas } = await exigirIgreja();
  const gerenciaEquipe = pode(ctx.papel, "gerenciar_equipe");
  const gerenciaCargos = pode(ctx.papel, "gerenciar_cargos");
  const gerenciaLink = pode(ctx.papel, "gerenciar_link_chamada");
  const [equipe, pendentes, cargos, link] = await Promise.all([
    listarEquipe(ctx),
    gerenciaEquipe ? convitesPendentes(ctx.igrejaId) : Promise.resolve([]),
    gerenciaCargos ? listarCargos(ctx, { incluirInativos: true }) : Promise.resolve([]),
    gerenciaLink ? linkChamadaAtivo(ctx.igrejaId) : Promise.resolve(null),
  ]);

  return (
    <>
      <Cabecalho sobretitulo={igreja.nome} titulo="Configurações" descricao="Sua conta, a equipe, os cargos e o link da chamada." />

      <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-5">
          {gerenciaLink && (
            <Cartao>
              <h2 className="mb-1 text-[19px] font-extrabold">Link da chamada</h2>
              <p className="mb-4 text-sm text-suave">
                Para quem faz a chamada no domingo (diácono, ecônomo, recepção) sem precisar de conta. O link só mostra os nomes e marca presença: nada de
                telefone ou dado pessoal.
              </p>
              {link && (
                <div className="mb-4 flex flex-wrap items-center gap-3 rounded-campo bg-azul-50 px-4 py-3 text-sm text-marinho">
                  <span className="flex-1">
                    Existe um link ativo desde {link.criadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.
                  </span>
                  <form action={desligarLinkChamada}>
                    <Botao tamanho="sm" variante="fantasma">
                      Desligar
                    </Botao>
                  </form>
                </div>
              )}
              <GerarLinkChamada temLink={!!link} />
            </Cartao>
          )}

          {gerenciaEquipe && (
            <Cartao>
              <h2 className="mb-1 text-[19px] font-extrabold">Convidar para usar o sistema</h2>
              <p className="mb-4 text-sm text-suave">A pessoa recebe um link e cria a conta com o e-mail convidado. O acesso define o que ela pode fazer:</p>
              <ul className="mb-4 space-y-1 text-sm">
                {PAPEIS.map((p) => (
                  <li key={p}>
                    <b>{NOME_PAPEL[p]}:</b> <span className="text-suave">{DESCRICAO_PAPEL[p]}</span>
                  </li>
                ))}
              </ul>
              <FormConvidarEquipe />
            </Cartao>
          )}

          <Cartao>
            <h2 className="mb-3 text-[19px] font-extrabold">Quem usa o sistema</h2>
            <ul className="divide-y divide-linha-2">
              {equipe.map((m) => (
                <li key={m.usuarioId} className="flex items-center gap-3 py-3">
                  <Avatar nome={m.nome || m.email || "?"} tamanho="sm" />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate">{m.nome || m.email}</strong>
                    <small className="block truncate text-sm text-suave">{m.email}</small>
                  </span>
                  <Selo tom={m.papel === "pastor" ? "azul" : "neutro"}>{NOME_PAPEL[m.papel]}</Selo>
                </li>
              ))}
            </ul>

            {gerenciaEquipe && pendentes.length > 0 && (
              <>
                <h3 className="mt-5 mb-2 text-xs font-extrabold tracking-[0.1em] text-apagado uppercase">Convites pendentes</h3>
                <ul className="divide-y divide-linha-2">
                  {pendentes.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate">{c.email}</strong>
                        <small className="text-sm text-suave">
                          {NOME_PAPEL[c.papel]} · vale até {c.expiraEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                        </small>
                      </span>
                      <form action={cancelarConvite}>
                        <input type="hidden" name="id" value={c.id} />
                        <Botao tamanho="sm" variante="fantasma">
                          Cancelar
                        </Botao>
                      </form>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Cartao>

          {gerenciaCargos && (
            <Cartao>
              <h2 className="mb-1 text-[19px] font-extrabold">Cargos da igreja</h2>
              <p className="mb-4 text-sm text-suave">
                Cargo descreve a pessoa na igreja (aparece no cadastro e nos filtros). É diferente do acesso ao sistema; o acesso ao lado é só uma sugestão na
                hora de convidar.
              </p>
              <ul className="mb-4 divide-y divide-linha-2">
                {cargos.map((c) => (
                  <li key={c.id} className={`flex items-center gap-3 py-2.5 ${c.ativo ? "" : "opacity-50"}`}>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate">{c.nome}</strong>
                      <small className="text-sm text-suave">
                        {c.pessoas} {c.pessoas === 1 ? "pessoa" : "pessoas"}
                        {c.papelSugerido && ` · acesso sugerido: ${NOME_PAPEL[c.papelSugerido]}`}
                      </small>
                    </span>
                    <form action={mudarCargoAtivo}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="ativo" value={c.ativo ? "0" : "1"} />
                      <Botao tamanho="sm" variante="fantasma">
                        {c.ativo ? "Desativar" : "Ativar"}
                      </Botao>
                    </form>
                  </li>
                ))}
              </ul>
              <form action={adicionarCargo} className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex flex-1 flex-col gap-1.5">
                  <label htmlFor="novoCargo" className="text-sm font-bold">
                    Novo cargo
                  </label>
                  <input
                    id="novoCargo"
                    name="nome"
                    required
                    minLength={2}
                    placeholder="Ex.: Secretário(a)"
                    className="min-h-12 rounded-campo border border-linha bg-superficie px-4 outline-none focus:border-azul"
                  />
                </div>
                <select name="papel" aria-label="Acesso sugerido" className="min-h-12 rounded-campo border border-linha bg-superficie px-3">
                  <option value="">Sem acesso sugerido</option>
                  {PAPEIS.map((p) => (
                    <option key={p} value={p}>
                      {NOME_PAPEL[p]}
                    </option>
                  ))}
                </select>
                <Botao>Adicionar</Botao>
              </form>
            </Cartao>
          )}
        </div>

        <div className="space-y-5">
          <Cartao>
            <h2 className="mb-3 text-[19px] font-extrabold">Sua conta</h2>
            <div className="mb-4 flex items-center gap-3">
              <Avatar nome={ctx.usuario.nome} />
              <span className="min-w-0">
                <strong className="block truncate">{ctx.usuario.nome}</strong>
                <small className="block truncate text-sm text-suave">
                  {ctx.usuario.email} · {NOME_PAPEL[ctx.papel]}
                </small>
              </span>
            </div>
            <form action={sair}>
              <Botao bloco>Sair</Botao>
            </form>
          </Cartao>

          {igrejas.length > 1 && (
            <Cartao>
              <h2 className="mb-3 text-[19px] font-extrabold">Trocar de igreja</h2>
              <ul className="space-y-2">
                {igrejas.map((i) => (
                  <li key={i.id}>
                    <form action={trocarIgreja}>
                      <input type="hidden" name="igrejaId" value={i.id} />
                      <Botao bloco variante={i.id === igreja.id ? "primario" : "secundario"} disabled={i.id === igreja.id}>
                        {i.nome}
                      </Botao>
                    </form>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}
        </div>
      </div>
    </>
  );
}
