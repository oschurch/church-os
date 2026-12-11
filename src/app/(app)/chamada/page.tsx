import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { Cabecalho } from "@/components/ui";
import { SemAcessoArea } from "@/components/ui/sem-acesso";
import { Chamada } from "@/components/app/chamada";
import { exigirIgreja } from "@/lib/auth/sessao";
import { acessoDoContexto, encontroDaVez, listaDaChamada, reabrirChamada } from "@/server/encontros";
import { carregarHistorico } from "@/server/historico";
import { pode } from "@/server/permissoes";
import { dataPorExtenso } from "@/server/texto";

export const metadata: Metadata = { title: "Chamada" };

export default async function PaginaChamada() {
  const { ctx, igreja } = await exigirIgreja();
  if (!pode(ctx.papel, "fazer_chamada")) return <SemAcessoArea area="A chamada" />;
  const acesso = acessoDoContexto(ctx);
  const { encontro, tipo, ehHoje } = await encontroDaVez(ctx.igrejaId);
  const [{ pessoas, presentes }, historico] = await Promise.all([listaDaChamada(acesso, encontro.id), carregarHistorico(ctx.igrejaId, 1)]);
  const extenso = dataPorExtenso(encontro.data, { comDiaDaSemana: true });

  async function reabrir() {
    "use server";
    const { ctx } = await exigirIgreja();
    await reabrirChamada(ctx, encontro.id);
    revalidatePath("/chamada");
  }

  return (
    <>
      <Cabecalho
        sobretitulo={`${tipo.nome} · ${igreja.nome}`}
        titulo={<>Chamada de <em>{ehHoje ? "hoje" : extenso.split(",")[0]}</em></>}
        descricao={ehHoje ? extenso : `${extenso}. Hoje não é dia de culto: esta é a última chamada.`}
      />
      <Chamada
        key={encontro.id + encontro.status}
        encontroId={encontro.id}
        dataExtenso={extenso}
        statusInicial={encontro.status}
        pessoas={pessoas}
        presentesIniciais={presentes}
        podeCorrigir={pode(ctx.papel, "corrigir_chamada")}
        primeiraVez={historico.encontros.length === 0 && !encontro.fechadaEm}
        corrigindo={!!encontro.fechadaEm}
        aoReabrir={reabrir}
      />
    </>
  );
}
