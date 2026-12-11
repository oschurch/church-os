import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/ui";
import { SemAcessoArea } from "@/components/ui/sem-acesso";
import { Importar } from "@/components/app/importar";
import { exigirIgreja } from "@/lib/auth/sessao";
import { pode } from "@/server/permissoes";

export const metadata: Metadata = { title: "Importar pessoas" };

export default async function PaginaImportar() {
  const { ctx } = await exigirIgreja();
  if (!pode(ctx.papel, "importar_pessoas")) return <SemAcessoArea area="Importar pessoas" />;
  return (
    <>
      <Link href="/pessoas" className="mb-3 inline-block text-sm font-bold text-azul-600">← Pessoas</Link>
      <Cabecalho
        titulo={<>Colocar as pessoas <em>no sistema</em></>}
        descricao="Escolha por onde começar. Nada é gravado antes de você conferir a prévia. Quem já está cadastrado fica de fora."
      />
      <Importar podeSituacao={pode(ctx.papel, "mudar_situacao")} />
    </>
  );
}
