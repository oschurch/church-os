import type { Metadata } from "next";
import { Avatar, Botao, Cabecalho, Cartao, Selo } from "@/components/ui";
import { FormConvidarEquipe } from "@/components/app/formularios-equipe";
import { cancelarConvite, trocarIgreja } from "@/app/acoes/equipe";
import { sair } from "@/app/acoes/auth";
import { exigirIgreja } from "@/lib/auth/sessao";
import { convitesPendentes } from "@/server/convites";
import { listarEquipe } from "@/server/equipe";

export const metadata: Metadata = { title: "Configurações" };

export default async function Configuracoes() {
  const { ctx, igreja, igrejas } = await exigirIgreja();
  const ehPastor = ctx.papel === "pastor";
  const [equipe, pendentes] = await Promise.all([listarEquipe(ctx), ehPastor ? convitesPendentes(ctx.igrejaId) : Promise.resolve([])]);

  return (
    <>
      <Cabecalho sobretitulo={igreja.nome} titulo="Configurações" descricao="Sua conta, a equipe da igreja e os convites." />

      <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-5">
          {ehPastor && (
            <Cartao>
              <h2 className="mb-1 text-[19px] font-extrabold">Convidar para a equipe</h2>
              <p className="mb-4 text-sm text-suave">
                Quem faz a chamada no domingo não precisa de conta: o link da chamada chega na próxima etapa. Convide aqui quem vai cuidar do
                cadastro com você.
              </p>
              <FormConvidarEquipe />
            </Cartao>
          )}

          <Cartao>
            <h2 className="mb-3 text-[19px] font-extrabold">Equipe</h2>
            <ul className="divide-y divide-linha-2">
              {equipe.map((m) => (
                <li key={m.usuarioId} className="flex items-center gap-3 py-3">
                  <Avatar nome={m.nome || m.email || "?"} tamanho="sm" />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate">{m.nome || m.email}</strong>
                    <small className="block truncate text-sm text-suave">{m.email}</small>
                  </span>
                  <Selo tom={m.papel === "pastor" ? "azul" : "neutro"}>{m.papel === "pastor" ? "Pastor" : "Equipe"}</Selo>
                </li>
              ))}
            </ul>

            {ehPastor && pendentes.length > 0 && (
              <>
                <h3 className="mt-5 mb-2 text-xs font-extrabold tracking-[0.1em] text-apagado uppercase">Convites pendentes</h3>
                <ul className="divide-y divide-linha-2">
                  {pendentes.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate">{c.email}</strong>
                        <small className="text-sm text-suave">
                          {c.papel === "pastor" ? "Pastor" : "Equipe"} · vale até{" "}
                          {c.expiraEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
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
        </div>

        <div className="space-y-5">
          <Cartao>
            <h2 className="mb-3 text-[19px] font-extrabold">Sua conta</h2>
            <div className="mb-4 flex items-center gap-3">
              <Avatar nome={ctx.usuario.nome} />
              <span className="min-w-0">
                <strong className="block truncate">{ctx.usuario.nome}</strong>
                <small className="block truncate text-sm text-suave">{ctx.usuario.email}</small>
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
