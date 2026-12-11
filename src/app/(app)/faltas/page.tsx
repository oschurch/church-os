import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, BotaoLink, Cabecalho, EstadoVazio, classeBotao } from "@/components/ui";
import { SemAcessoArea } from "@/components/ui/sem-acesso";
import { CartaoFalta, GrupoRecolhido, type DadosCartao } from "@/components/app/faltas";
import { exigirIgreja } from "@/lib/auth/sessao";
import { quemNaoVeio, type CartaoFalta as Cartao } from "@/server/faltas";
import { pode } from "@/server/permissoes";
import { mensagemDeFalta, mensagemVisitante } from "@/server/regras/mensagens";
import { dataCurta, dataPorExtenso, linkWhatsapp } from "@/server/texto";

export const metadata: Metadata = { title: "Quem não veio" };

function primeiro(nome: string, apelido: string | null) {
  return apelido || nome.split(" ")[0];
}

function paraCartao(c: Cartao, assinatura: string): DadosCartao {
  const nomeContato = primeiro(c.pessoa.nome, c.pessoa.apelido);
  const familia = !!c.familiaToda;
  const subtitulo =
    c.nivel === "sumiu"
      ? `${c.sequencia} domingos sem vir${c.ultimaVez ? ` · última vez em ${dataCurta(c.ultimaVez)}` : ""}`
      : c.nivel === "faltou_dois"
        ? "Faltou nos 2 últimos domingos"
        : "Faltou só neste domingo";
  let insight: DadosCartao["insight"] = null;
  if (familia) {
    insight = {
      tipo: "familia",
      texto: `A família toda não veio (${c.familiaToda!.map((p) => primeiro(p.nome, p.apelido)).join(", ")}). Pode ser algo em casa: viagem, doença, mudança.`,
    };
  } else if (c.leitura === "so_a_pessoa") {
    insight = { tipo: "pessoa", texto: `A família veio (${c.quemDaFamiliaVeio.join(", ")}). Parece ser algo da própria pessoa.` };
  }
  return {
    chave: c.chave,
    titulo: familia ? `Família ${c.familiaNome}` : c.pessoa.nome,
    subtitulo,
    ids: familia ? c.familiaToda!.map((p) => p.id) : [c.pessoa.id],
    whatsapp: c.pessoa.whatsapp,
    paraQuem: nomeContato,
    mensagem: mensagemDeFalta({ nome: nomeContato, nivel: c.nivel, familiaToda: familia, assinatura }),
    insight,
    ultimos: c.ultimos,
    jaFalei: c.jaFalei,
    grave: c.nivel === "sumiu",
    linkFicha: `/pessoas/${c.pessoa.id}`,
  };
}

function Grupo({ titulo, sub, cor, itens }: { titulo: string; sub: string; cor: string; itens: DadosCartao[] }) {
  if (!itens.length) return null;
  return (
    <section className="mt-7">
      <div className="mb-1 flex items-center gap-2.5">
        <span className="size-2.5 rounded-full" style={{ background: cor }} />
        <h2 className="text-[19px] font-extrabold">
          {titulo} <span className="font-normal text-suave">· {itens.length}</span>
        </h2>
      </div>
      <p className="mb-3 text-sm text-suave">{sub}</p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {itens.map((c) => (
          <CartaoFalta key={c.chave} c={c} />
        ))}
      </div>
    </section>
  );
}

export default async function Faltas() {
  const { ctx, igreja } = await exigirIgreja();
  if (!pode(ctx.papel, "ver_faltas")) return <SemAcessoArea area="Quem não veio" />;
  const { ultimo, cartoes, visitantesQueNaoVoltaram } = await quemNaoVeio(ctx);
  const assinatura = ctx.papel === "pastor" ? `Pr. ${ctx.usuario.nome.split(" ")[0]}` : ctx.usuario.nome.split(" ")[0];

  if (!ultimo) {
    return (
      <>
        <Cabecalho sobretitulo={igreja.nome} titulo={<>Quem não <em>veio</em></>} />
        <EstadoVazio
          icone="!"
          titulo="Aparece depois das primeiras chamadas"
          descricao="Assim que houver chamadas fechadas, aqui aparecem quem faltou, quem sumiu e se é algo da família ou da pessoa."
          acao={<BotaoLink href="/chamada" variante="primario">Ir para a chamada</BotaoLink>}
        />
      </>
    );
  }

  const grupos = {
    sumiu: cartoes.filter((c) => c.nivel === "sumiu").map((c) => paraCartao(c, assinatura)),
    faltou_dois: cartoes.filter((c) => c.nivel === "faltou_dois").map((c) => paraCartao(c, assinatura)),
    faltou_hoje: cartoes.filter((c) => c.nivel === "faltou_hoje").map((c) => paraCartao(c, assinatura)),
  };

  return (
    <>
      <Cabecalho
        sobretitulo={dataPorExtenso(ultimo.data, { comDiaDaSemana: true })}
        titulo={<>Quem não <em>veio</em></>}
        descricao="Só aparece quem tem o hábito de vir. Família que faltou inteira vira um cartão só."
      />

      {cartoes.length === 0 && (
        <EstadoVazio icone="✓" titulo="Todo mundo que costuma vir estava lá" descricao="Ninguém com o hábito de vir faltou no último domingo com chamada." />
      )}

      <Grupo titulo="Procure primeiro" sub="Três domingos ou mais sem vir." cor="var(--color-chama)" itens={grupos.sumiu} />
      <Grupo titulo="Faltou os dois últimos" sub="Ainda pode ser só uma fase. Vale uma mensagem curta." cor="var(--color-azul)" itens={grupos.faltou_dois} />
      {grupos.faltou_hoje.length > 0 && (
        <section className="mt-7">
          <GrupoRecolhido titulo={`Mostrar quem faltou só neste domingo (${grupos.faltou_hoje.length})`}>
            <Grupo titulo="Faltou só neste domingo" sub="Costuma ser normal. Fica aqui só para você saber." cor="var(--color-linha)" itens={grupos.faltou_hoje} />
          </GrupoRecolhido>
        </section>
      )}

      {visitantesQueNaoVoltaram.length > 0 && (
        <section className="mt-9">
          <h2 className="mb-1 text-[19px] font-extrabold">Visitantes que não voltaram</h2>
          <p className="mb-3 text-sm text-suave">Visitaram nas últimas semanas e não vieram nos dois últimos domingos.</p>
          <ul className="overflow-hidden rounded-cartao border border-linha bg-superficie">
            {visitantesQueNaoVoltaram.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 border-t border-linha-2 px-4 py-3 first:border-t-0">
                <Avatar nome={v.nome} tamanho="sm" tom="chama" />
                <Link href={`/pessoas/${v.id}`} className="min-w-0 flex-1">
                  <strong className="block truncate">{v.nome}</strong>
                  <small className="text-sm text-suave">
                    Visitou em {dataCurta(v.ultimaVisita!)}
                    {v.veioCom && ` · veio com ${v.veioCom}`}
                  </small>
                </Link>
                {v.whatsapp && (
                  <a
                    href={linkWhatsapp(v.whatsapp, mensagemVisitante(primeiro(v.nome, v.apelido), assinatura))}
                    target="_blank"
                    rel="noreferrer"
                    className={classeBotao("whatsapp", "sm")}
                  >
                    WhatsApp
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
