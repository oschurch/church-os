import type { Metadata } from "next";
import { Suspense } from "react";
import { TelaEntrada } from "@/components/app/tela-entrada";
import { Carregando, Titulo } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth/sessao";
import { sair } from "@/app/acoes/auth";

export const metadata: Metadata = { title: "Sem acesso" };

export default function SemAcesso() {
  return (
    <TelaEntrada>
      <Suspense fallback={<Carregando />}>
        <Conteudo />
      </Suspense>
    </TelaEntrada>
  );
}

async function Conteudo() {
  const usuario = await exigirUsuario();
  return (
    <>
      <Titulo className="mb-3">Quase lá</Titulo>
      <p className="mb-6 text-suave">
        Sua conta (<b className="text-marinho">{usuario.email}</b>) ainda não faz parte de nenhuma igreja. Peça ao pastor para te enviar um
        convite para este e-mail.
      </p>
      <form action={sair}>
        <button className="min-h-12 w-full rounded-campo border border-linha bg-superficie font-bold">Sair</button>
      </form>
    </>
  );
}
