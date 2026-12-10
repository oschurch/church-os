import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Cabecalho, Carregando, Cartao, Selo } from "@/components/ui";
import { FormNovaIgreja, FormReconvidarPastor } from "@/components/app/formularios-equipe";
import { exigirDono } from "@/lib/auth/sessao";
import { listarIgrejasParaDonos } from "@/server/igrejas";

export const metadata: Metadata = { title: "Painel dos donos" };

/** Painel dos donos da plataforma: criar igrejas e convidar o pastor de cada uma. */
export default function Admin() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-6 pb-16 sm:px-6 lg:pt-10">
      <div className="mb-8 flex items-center justify-between gap-3">
        <Image src="/marca/metodista-livre.png" alt="" width={120} height={42} />
        <Link href="/inicio" className="text-sm font-bold text-azul-600 hover:underline">
          Ir para o app →
        </Link>
      </div>
      <Suspense fallback={<Carregando />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  await exigirDono();
  const igrejas = await listarIgrejasParaDonos();
  return (
    <>
      <Cabecalho
        sobretitulo="Church OS"
        titulo={
          <>
            Painel dos <em>donos</em>
          </>
        }
        descricao="Crie a igreja e mande o convite para o pastor. Ele entra, convida a equipe dele e segue sozinho."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.1fr]">
        <Cartao>
          <h2 className="mb-4 text-[19px] font-extrabold">Nova igreja</h2>
          <FormNovaIgreja />
        </Cartao>
        <Cartao>
          <h2 className="mb-3 text-[19px] font-extrabold">Igrejas ({igrejas.length})</h2>
          {igrejas.length === 0 ? (
            <p className="text-suave">Nenhuma igreja ainda.</p>
          ) : (
            <ul className="divide-y divide-linha-2">
              {igrejas.map((i) => (
                <li key={i.id} className="py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="mr-auto">{i.nome}</strong>
                    <Selo tom={i.equipe > 0 ? "ok" : "chama"}>{i.equipe > 0 ? `${i.equipe} na equipe` : "sem pastor ainda"}</Selo>
                    {i.convitesPendentes > 0 && <Selo>{i.convitesPendentes} convite(s)</Selo>}
                  </div>
                  <small className="text-sm text-suave">{i.cidade || "Cidade não informada"}</small>
                  {i.equipe === 0 && <FormReconvidarPastor igrejaId={i.id} />}
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  );
}
