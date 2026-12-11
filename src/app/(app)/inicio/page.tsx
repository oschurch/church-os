import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { Avatar, BotaoLink, Cabecalho, Cartao, Selo, classeBotao } from "@/components/ui";
import { exigirIgreja } from "@/lib/auth/sessao";
import { contarPessoas } from "@/server/pessoas";
import { quemNaoVeio, resumoDoInicio } from "@/server/faltas";
import { listarEquipe } from "@/server/equipe";
import { dadosDaIgreja } from "@/server/igrejas";
import { pode } from "@/server/permissoes";
import { mensagemAniversario } from "@/server/regras/mensagens";
import { dataCurta, dataPorExtenso, linkWhatsapp } from "@/server/texto";

export const metadata: Metadata = { title: "Início" };

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function saudacao() {
  const hora = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
}

export default async function Inicio() {
  const { ctx } = await exigirIgreja();
  const veFaltas = pode(ctx.papel, "ver_faltas");
  const [resumo, contagem, { igreja, culto }, equipe, faltas] = await Promise.all([
    resumoDoInicio(ctx),
    contarPessoas(ctx),
    dadosDaIgreja(ctx),
    listarEquipe(ctx),
    veFaltas ? quemNaoVeio(ctx) : Promise.resolve(null),
  ]);
  const hoje = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }).format(new Date());
  const primeiroNome = ctx.usuario.nome.split(" ")[0];
  const assinatura = ctx.papel === "pastor" ? `Pr. ${primeiroNome}` : primeiroNome;
  const temPessoas = contagem.total > 0;
  const temChamada = !!resumo.ultimo;
  const cartoes = faltas?.cartoes ?? [];
  const procurar = cartoes.filter((c) => c.nivel !== "faltou_hoje" && !c.jaFalei).slice(0, 5);
  const maximo = Math.max(1, ...resumo.serie.map((s) => s.presentes));
  const diferenca = resumo.media !== null ? resumo.presentesNoUltimo - resumo.media : null;

  const passos = [
    { feito: temPessoas, titulo: "Coloque as pessoas da igreja", texto: "Por planilha, lista colada ou uma a uma.", href: "/pessoas/importar" },
    { feito: equipe.length > 1, titulo: "Convide quem vai ajudar", texto: "Ministério, líderes, tesouraria, administrativo.", href: "/configuracoes" },
    { feito: temChamada, titulo: "Faça a primeira chamada", texto: "No culto de domingo, ou mande o link para quem faz.", href: "/chamada" },
  ];

  return (
    <>
      <Cabecalho
        sobretitulo={hoje}
        titulo={
          <>
            {saudacao()}, <em>{primeiroNome}</em>.
          </>
        }
        descricao={
          temChamada && veFaltas
            ? cartoes.length
              ? `${cartoes.length} ${cartoes.length === 1 ? "cartão" : "cartões"} em quem não veio no último domingo${procurar.length ? `; ${procurar.length} pedem atenção` : ""}.`
              : "Todo mundo que costuma vir estava no último domingo."
            : "Vamos deixar a igreja pronta para o primeiro domingo."
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-5">
          {temChamada ? (
            <section className="relative overflow-hidden rounded-cartao bg-marinho p-6 text-white">
              <div
                aria-hidden
                className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full"
                style={{ background: "radial-gradient(circle, rgba(247,123,48,.45), rgba(247,123,48,0) 65%)" }}
              />
              <p className="relative text-xs font-bold tracking-[0.12em] text-[#9DC0E0] uppercase">
                Último domingo · {dataPorExtenso(resumo.ultimo!.data)}
              </p>
              <div className="relative mt-4 mb-5 grid grid-cols-3 gap-3">
                <div>
                  <div className="font-titulo text-4xl leading-none font-bold sm:text-5xl">{resumo.presentesNoUltimo}</div>
                  <div className="mt-1 text-sm text-white/75">vieram</div>
                </div>
                <div>
                  <div className="font-titulo text-4xl leading-none font-bold sm:text-5xl">{resumo.visitantesNoUltimo}</div>
                  <div className="mt-1 text-sm text-white/75">{resumo.visitantesNoUltimo === 1 ? "visitante" : "visitantes"}</div>
                </div>
                {veFaltas && (
                  <div>
                    <div className="font-titulo text-4xl leading-none font-bold text-chama sm:text-5xl">{cartoes.length}</div>
                    <div className="mt-1 text-sm text-white/75">faltas</div>
                  </div>
                )}
              </div>
              <div className="relative flex h-20 items-end gap-1.5" aria-label="Presentes nos últimos domingos">
                {resumo.serie.map((s, i) => (
                  <div
                    key={s.data}
                    title={`${dataCurta(s.data)}: ${s.presentes}`}
                    className={clsx("flex-1 rounded-t-md rounded-b-sm", i === resumo.serie.length - 1 ? "bg-chama" : "bg-white/20")}
                    style={{ height: `${Math.max(6, Math.round((s.presentes / maximo) * 100))}%` }}
                  />
                ))}
              </div>
              <div className="relative mt-2 flex flex-wrap justify-between gap-x-4 text-xs text-white/65">
                <span>{dataCurta(resumo.serie[0].data)}</span>
                {resumo.media !== null && (
                  <span>
                    Média de {resumo.media}
                    {diferenca !== null && diferenca !== 0 && ` · ${Math.abs(diferenca)} ${diferenca > 0 ? "acima" : "abaixo"}`}
                  </span>
                )}
                <span>{dataCurta(resumo.serie.at(-1)!.data)}</span>
              </div>
            </section>
          ) : (
            <Cartao>
              <h2 className="mb-1 text-[19px] font-extrabold">Primeiros passos</h2>
              <p className="mb-4 text-sm text-suave">Três passos e o sistema começa a mostrar quem não veio.</p>
              <ol className="space-y-2">
                {passos.map((p, i) => (
                  <li key={p.titulo}>
                    <Link href={p.href} className="flex items-center gap-4 rounded-2xl border border-linha-2 p-3.5 transition-colors hover:border-azul hover:bg-fundo-2">
                      <span className={clsx("grid size-10 flex-none place-items-center rounded-full font-extrabold", p.feito ? "bg-azul text-white" : "bg-azul-50 text-azul-600")}>
                        {p.feito ? "✓" : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block">{p.titulo}</strong>
                        <small className="text-sm text-suave">{p.texto}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </Cartao>
          )}

          {veFaltas && temChamada && (
            <Cartao>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h2 className="text-[19px] font-extrabold">Quem precisa de você</h2>
                <Link href="/faltas" className="text-sm font-bold text-azul-600 hover:underline">
                  Ver todos
                </Link>
              </div>
              {procurar.length === 0 ? (
                <p className="text-suave">Ninguém faltando há 2 domingos ou mais sem contato. 🙌</p>
              ) : (
                <ul>
                  {procurar.map((c) => (
                    <li key={c.chave} className="flex items-center gap-3 border-t border-linha-2 py-3 first:border-t-0">
                      <Avatar nome={c.pessoa.nome} tamanho="sm" tom={c.nivel === "sumiu" ? "chama" : "azul"} />
                      <Link href={`/pessoas/${c.pessoa.id}`} className="min-w-0 flex-1">
                        <strong className="block truncate">{c.familiaToda ? `Família ${c.familiaNome}` : c.pessoa.nome}</strong>
                        <small className="text-sm text-suave">
                          {c.nivel === "sumiu" ? `${c.sequencia} domingos sem vir` : "Faltou os 2 últimos"}
                          {c.familiaToda ? " · a família toda" : c.leitura === "so_a_pessoa" ? " · a família veio" : ""}
                        </small>
                      </Link>
                      <Link href="/faltas" className={classeBotao("secundario", "sm")}>
                        Ver
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Cartao>
          )}
        </div>

        <div className="space-y-5">
          {pode(ctx.papel, "fazer_chamada") && (
            <Cartao>
              <div className="flex items-start gap-4">
                <div className="grid size-12 flex-none place-items-center rounded-2xl bg-azul-50 text-2xl font-extrabold text-azul-600">✓</div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold tracking-[0.12em] text-azul uppercase">Chamada</p>
                  <h2 className="mt-0.5 mb-1 text-[19px] font-extrabold">
                    {resumo.chamadaAberta ? `Aberta: ${dataPorExtenso(resumo.chamadaAberta.data)}` : culto ? `${DIAS[culto.diaSemana][0].toUpperCase()}${DIAS[culto.diaSemana].slice(1)} às ${culto.horario}` : "Culto de domingo"}
                  </h2>
                  <p className="mb-3 text-sm text-suave">
                    {resumo.chamadaAberta ? "Tem uma chamada em andamento. Termine e feche para atualizar quem não veio." : "No domingo, abra a chamada ou mande o link para quem faz."}
                  </p>
                  <BotaoLink href="/chamada" variante="primario" tamanho="sm">
                    Abrir a chamada
                  </BotaoLink>
                </div>
              </div>
            </Cartao>
          )}

          <Cartao>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[19px] font-extrabold">{igreja?.nome}</h2>
              <Link href="/pessoas" className="text-sm font-bold text-azul-600 hover:underline">
                Pessoas
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  ["membros", contagem.membros, "membro"],
                  ["frequentadores", contagem.frequentadores, "frequentador"],
                  ["visitantes", contagem.visitantes, "visitante"],
                ] as const
              ).map(([rotulo, n, filtro]) => (
                <Link key={rotulo} href={`/pessoas?filtro=${filtro}`} className="rounded-2xl bg-fundo p-3 hover:bg-azul-50">
                  <b className="block font-titulo text-3xl leading-none">{n}</b>
                  <span className="text-[13px] text-suave">{rotulo}</span>
                </Link>
              ))}
            </div>
            {contagem.semWhatsapp > 0 && (
              <Link href="/pessoas?filtro=sem_whatsapp" className="mt-3 block text-sm text-suave hover:underline">
                {contagem.semWhatsapp} {contagem.semWhatsapp === 1 ? "pessoa está" : "pessoas estão"} sem WhatsApp no cadastro.
              </Link>
            )}
          </Cartao>

          <Cartao>
            <h2 className="mb-2 text-[19px] font-extrabold">Aniversários desta semana</h2>
            {resumo.aniversariantes.length === 0 ? (
              <p className="text-suave">Ninguém faz aniversário nos próximos 7 dias.</p>
            ) : (
              <ul>
                {resumo.aniversariantes.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-2">
                    <span className="w-12 text-center leading-tight font-extrabold text-chama-600">
                      {String(a.dia).padStart(2, "0")}
                      <small className="block text-[11px] font-normal text-apagado">/{String(a.mes).padStart(2, "0")}</small>
                    </span>
                    <Link href={`/pessoas/${a.id}`} className="min-w-0 flex-1 truncate font-bold">
                      {a.nome}
                    </Link>
                    {a.whatsapp && (
                      <a
                        href={linkWhatsapp(a.whatsapp, mensagemAniversario(a.apelido || a.nome.split(" ")[0], assinatura))}
                        target="_blank"
                        rel="noreferrer"
                        className={classeBotao("secundario", "sm")}
                      >
                        Parabenizar
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Cartao>

          {temChamada && !temPessoas && <Selo>Sem pessoas</Selo>}
        </div>
      </div>
    </>
  );
}
