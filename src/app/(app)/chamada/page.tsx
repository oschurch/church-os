import type { Metadata } from "next";
import { Cabecalho, EstadoVazio, Selo } from "@/components/ui";
import { exigirIgreja } from "@/lib/auth/sessao";

export const metadata: Metadata = { title: "Chamada" };

export default async function Chamada() {
  const { igreja } = await exigirIgreja();
  return (
    <>
      <Cabecalho sobretitulo={igreja.nome} titulo="Chamada" descricao="Marque quem veio no culto de domingo. A lista vem pronta com quem costuma vir." />
      <EstadoVazio
        icone="✓"
        titulo="A chamada chega depois do cadastro"
        descricao="Assim que as pessoas estiverem no sistema, você (ou quem você escolher, por um link sem senha) faz a chamada pelo celular."
        acao={<Selo tom="azul">Fase 3 · Chamada</Selo>}
      />
    </>
  );
}
