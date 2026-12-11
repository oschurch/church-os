import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho, Cartao } from "@/components/ui";
import { SemAcessoArea } from "@/components/ui/sem-acesso";
import { FormPessoa } from "@/components/app/form-pessoa";
import { exigirIgreja } from "@/lib/auth/sessao";
import { listarCargos } from "@/server/cargos";
import { pode } from "@/server/permissoes";
import { listarFamilias } from "@/server/pessoas";

export const metadata: Metadata = { title: "Nova pessoa" };

export default async function NovaPessoa() {
  const { ctx } = await exigirIgreja();
  if (!pode(ctx.papel, "editar_pessoas")) return <SemAcessoArea area="Cadastrar pessoas" />;
  const [familias, cargos] = await Promise.all([listarFamilias(ctx), listarCargos(ctx)]);
  return (
    <>
      <Link href="/pessoas" className="mb-3 inline-block text-sm font-bold text-azul-600">← Pessoas</Link>
      <Cabecalho titulo={<>Nova <em>pessoa</em></>} descricao="Só o nome é obrigatório. O resto dá para completar depois." />
      <Cartao className="max-w-3xl">
        <FormPessoa valores={{ situacao: "frequentador" }} familias={familias.map((f) => f.nome)} cargos={cargos} podeSituacao={pode(ctx.papel, "mudar_situacao")} />
      </Cartao>
    </>
  );
}
