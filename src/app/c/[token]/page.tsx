import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { connection } from "next/server";
import { Carregando, Titulo } from "@/components/ui";
import { Chamada } from "@/components/app/chamada";
import { acessoPorLink, encontroDaVez, listaDaChamada } from "@/server/encontros";
import { carregarHistorico } from "@/server/historico";
import { dataPorExtenso } from "@/server/texto";

export const metadata: Metadata = { title: "Chamada", robots: { index: false } };

/** Chamada pelo link, sem conta: só nomes e marcação. Nada de telefone ou dado pessoal. */
export default function ChamadaPorLink({ params }: { params: Promise<{ token: string }> }) {
  return (
    <div className="modo-link min-h-dvh">
      <header className="sticky top-0 z-20 flex h-[57px] items-center gap-3 border-b border-linha bg-superficie px-4">
        <Image src="/marca/metodista-livre.png" alt="" width={92} height={32} />
        <span className="ml-auto text-sm font-bold text-suave">Chamada do culto</span>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 pt-5">
        <Suspense fallback={<Carregando texto="Abrindo a chamada…" />}>
          <Conteudo params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Conteudo({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const acesso = await acessoPorLink(token);
  if (!acesso) {
    return (
      <div className="py-12 text-center">
        <Titulo className="mb-3">Link inválido</Titulo>
        <p className="text-suave">Este link da chamada não vale mais. Peça um novo ao pastor.</p>
      </div>
    );
  }
  const { encontro, tipo, ehHoje } = await encontroDaVez(acesso.igrejaId);
  const [{ pessoas, presentes }, historico] = await Promise.all([listaDaChamada(acesso, encontro.id), carregarHistorico(acesso.igrejaId, 1)]);
  const extenso = dataPorExtenso(encontro.data, { comDiaDaSemana: true });
  return (
    <>
      <p className="text-xs font-bold tracking-[0.12em] text-azul uppercase">
        {tipo.nome} · {acesso.igrejaNome}
      </p>
      <Titulo className="mb-4">{ehHoje ? <>Chamada de <em>hoje</em></> : extenso}</Titulo>
      <Chamada
        key={encontro.id + encontro.status}
        encontroId={encontro.id}
        dataExtenso={extenso}
        statusInicial={encontro.status}
        pessoas={pessoas.map(({ id, nome, apelido, situacao, parentesco, familiaId, familia }) => ({ id, nome, apelido, situacao, parentesco, familiaId, familia }))}
        presentesIniciais={presentes}
        token={token}
        podeCorrigir={false}
        primeiraVez={historico.encontros.length === 0 && !encontro.fechadaEm}
        corrigindo={!!encontro.fechadaEm}
      />
    </>
  );
}
