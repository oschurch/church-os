import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar, Botao, BotaoLink, Cabecalho, Cartao, Selo, classeBotao } from "@/components/ui";
import { FormPessoa } from "@/components/app/form-pessoa";
import { Pontos } from "@/components/app/pessoas";
import { alternarAtivo } from "@/app/acoes/pessoas";
import { exigirIgreja } from "@/lib/auth/sessao";
import { listarCargos } from "@/server/cargos";
import { ErroDeNegocio } from "@/server/contexto";
import { pode } from "@/server/permissoes";
import { listarFamilias, obterPessoa } from "@/server/pessoas";
import { dataCurta, linkWhatsapp } from "@/server/texto";

export const metadata: Metadata = { title: "Ficha" };

const NOME_SITUACAO = { membro: "Membro", frequentador: "Frequentador", visitante: "Visitante" } as const;
const TOM = { membro: "azul", frequentador: "neutro", visitante: "chama" } as const;

export default async function Ficha({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ editar?: string }> }) {
  const { ctx } = await exigirIgreja();
  const { id } = await params;
  const { editar } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  let p;
  try {
    p = await obterPessoa(ctx, id);
  } catch (e) {
    if (e instanceof ErroDeNegocio) notFound();
    throw e;
  }
  const podeEditar = pode(ctx.papel, "editar_pessoas");

  if (editar && podeEditar) {
    const [familias, cargos] = await Promise.all([listarFamilias(ctx), listarCargos(ctx)]);
    return (
      <>
        <Link href={`/pessoas/${id}`} className="mb-3 inline-block text-sm font-bold text-azul-600">← Voltar para a ficha</Link>
        <Cabecalho titulo={<>Editar <em>{p.apelido || p.nome.split(" ")[0]}</em></>} />
        <Cartao className="max-w-3xl">
          <FormPessoa
            valores={{
              id: p.id,
              nome: p.nome,
              apelido: p.apelido,
              whatsapp: p.whatsappFormatado,
              aniversario: p.aniversarioAno ? `${p.aniversario}/${p.aniversarioAno}` : p.aniversario,
              situacao: p.situacao,
              familia: p.familia?.nome,
              parentesco: p.parentesco,
              membroDesde: p.membroDesde,
              observacao: p.observacao,
              cargoIds: p.cargos.map((c) => c.id),
            }}
            familias={familias.map((f) => f.nome)}
            cargos={cargos}
            podeSituacao={pode(ctx.papel, "mudar_situacao")}
          />
        </Cartao>
      </>
    );
  }

  const primeiroNome = p.apelido || p.nome.split(" ")[0];
  return (
    <>
      <Link href="/pessoas" className="mb-3 inline-block text-sm font-bold text-azul-600">← Pessoas</Link>
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <Avatar nome={p.nome} tom={p.situacao === "visitante" ? "chama" : "azul"} />
        <div className="min-w-0 flex-1">
          <h1 className="font-titulo text-[30px] leading-tight font-bold sm:text-[36px]">{p.nome}</h1>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Selo tom={TOM[p.situacao]}>{NOME_SITUACAO[p.situacao]}</Selo>
            {!p.ativo && <Selo tom="chama">Saiu do rol</Selo>}
            {p.cargos.map((c) => (
              <Selo key={c.id}>{c.nome}</Selo>
            ))}
          </div>
        </div>
        {podeEditar && <BotaoLink href={`/pessoas/${id}?editar=1`}>Editar</BotaoLink>}
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-5">
          {p.whatsapp ? (
            <a href={linkWhatsapp(p.whatsapp, `Oi, ${primeiroNome}! `)} target="_blank" rel="noreferrer" className={classeBotao("whatsapp", "lg", true)}>
              Conversar no WhatsApp
            </a>
          ) : (
            <div className="rounded-campo bg-chama-50 px-4 py-3 text-chama-600">Sem WhatsApp no cadastro. Peça na próxima vez que a pessoa vier.</div>
          )}

          <Cartao>
            <dl className="grid grid-cols-2 gap-3">
              {[
                ["Como chamam", p.apelido || primeiroNome],
                ["WhatsApp", p.whatsappFormatado || "—"],
                ["Aniversário", p.aniversario ? (p.aniversarioAno ? `${p.aniversario}/${p.aniversarioAno}` : p.aniversario) : "—"],
                [p.situacao === "visitante" ? "Veio com" : "Membro desde", (p.situacao === "visitante" ? p.veioCom : p.membroDesde) || "—"],
                ["Parentesco", p.parentesco || "—"],
                ["Cadastro", p.criadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })],
              ].map(([rotulo, valor]) => (
                <div key={rotulo} className="rounded-xl bg-fundo px-3 py-2.5">
                  <dt className="text-xs text-apagado">{rotulo}</dt>
                  <dd className="font-bold">{valor}</dd>
                </div>
              ))}
            </dl>
            {p.observacao && <p className="mt-4 rounded-xl bg-fundo-2 px-4 py-3 text-suave">{p.observacao}</p>}
          </Cartao>

          <Cartao>
            <h2 className="mb-3 text-[19px] font-extrabold">Presença</h2>
            {p.historico.length ? (
              <div className="flex flex-wrap gap-3">
                {p.historico.map((h) => (
                  <div key={h.data} className="flex w-11 flex-col items-center gap-1 text-[11px] text-apagado">
                    <Pontos valores={[h.veio]} grande />
                    {dataCurta(h.data)}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-suave">Ainda não há chamadas fechadas desde o cadastro.</p>
            )}
          </Cartao>
        </div>

        <div className="space-y-5">
          <Cartao>
            <h2 className="mb-3 text-[19px] font-extrabold">{p.familia ? `Família ${p.familia.nome}` : "Família"}</h2>
            {p.daFamilia.length ? (
              <ul className="space-y-2">
                {p.daFamilia.map((f) => (
                  <li key={f.id}>
                    <Link href={`/pessoas/${f.id}`} className="flex items-center gap-3 rounded-xl border border-linha-2 p-2.5 hover:border-azul">
                      <Avatar nome={f.nome} tamanho="sm" />
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate">{f.nome}</strong>
                        <small className="text-sm text-suave">{f.parentesco || NOME_SITUACAO[f.situacao]}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-suave">{p.familia ? "Só esta pessoa na família por enquanto." : "Sem família vinculada. Edite para incluir."}</p>
            )}
          </Cartao>

          {p.ultimosContatos.length > 0 && (
            <Cartao>
              <h2 className="mb-2 text-[19px] font-extrabold">Últimos contatos</h2>
              <ul className="text-suave">
                {p.ultimosContatos.map((c, i) => (
                  <li key={i}>WhatsApp em {c.feitoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</li>
                ))}
              </ul>
            </Cartao>
          )}

          {pode(ctx.papel, "mudar_situacao") && (
            <form action={alternarAtivo}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="ativo" value={p.ativo ? "0" : "1"} />
              <Botao variante="fantasma" bloco>
                {p.ativo ? "Tirar do rol (mudou, saiu, faleceu)" : "Voltar para o rol"}
              </Botao>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
