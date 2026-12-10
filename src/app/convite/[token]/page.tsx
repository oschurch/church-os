import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { TelaEntrada } from "@/components/app/tela-entrada";
import { FormAceitarLogado, FormConvite } from "@/components/app/formularios-auth";
import { Aviso, BotaoLink, Carregando, Sobretitulo, Titulo } from "@/components/ui";
import { sair } from "@/app/acoes/auth";
import { obterUsuario } from "@/lib/auth/sessao";
import { loginGoogleLigado } from "@/lib/config";
import { lerConvite } from "@/server/convites";

export const metadata: Metadata = { title: "Convite" };

const NOME_PAPEL = { pastor: "pastor", equipe: "equipe" } as const;

export default function PaginaConvite({ params }: { params: Promise<{ token: string }> }) {
  return (
    <TelaEntrada>
      <Suspense fallback={<Carregando texto="Abrindo o convite…" />}>
        <Convite params={params} />
      </Suspense>
    </TelaEntrada>
  );
}

async function Convite({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const [convite, usuario] = await Promise.all([lerConvite(token), obterUsuario()]);

  if (!convite) {
    return (
      <>
        <Titulo className="mb-3">Convite inválido</Titulo>
        <p className="mb-6 text-suave">Este link expirou, foi cancelado ou já foi usado. Peça um novo para quem te convidou.</p>
        <BotaoLink href="/entrar" variante="secundario" bloco>
          Ir para a entrada
        </BotaoLink>
      </>
    );
  }

  const cabecalho = (
    <>
      <Sobretitulo className="mb-1">Você foi convidado</Sobretitulo>
      <Titulo className="mb-2">
        {convite.igrejaNome}
      </Titulo>
      <p className="mb-7 text-suave">
        Para entrar como <b className="text-marinho">{NOME_PAPEL[convite.papel]}</b>. O convite vale até{" "}
        {convite.expiraEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.
      </p>
    </>
  );

  if (usuario) {
    const mesmoEmail = usuario.email === convite.email;
    return (
      <>
        {cabecalho}
        {mesmoEmail ? (
          <FormAceitarLogado token={token} />
        ) : (
          <>
            <Aviso tipo="erro">
              Você está conectado como <b>{usuario.email}</b>, mas o convite é para <b>{convite.email}</b>.
            </Aviso>
            <form action={sair}>
              <button className="min-h-12 w-full rounded-campo border border-linha bg-superficie font-bold">Sair e usar outro e-mail</button>
            </form>
          </>
        )}
      </>
    );
  }

  return (
    <>
      {cabecalho}
      <FormConvite token={token} email={convite.email} google={loginGoogleLigado} />
    </>
  );
}
