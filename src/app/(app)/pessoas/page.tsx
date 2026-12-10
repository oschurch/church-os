import type { Metadata } from "next";
import { Cabecalho, EstadoVazio, Selo } from "@/components/ui";
import { exigirIgreja } from "@/lib/auth/sessao";

export const metadata: Metadata = { title: "Pessoas" };

export default async function Pessoas() {
  const { igreja } = await exigirIgreja();
  return (
    <>
      <Cabecalho sobretitulo={igreja.nome} titulo="Pessoas" descricao="O cadastro de quem é da igreja: membros, frequentadores e visitantes." />
      <EstadoVazio
        icone="☰"
        titulo="O cadastro chega na próxima etapa"
        descricao="Aqui você vai importar uma planilha, colar uma lista do WhatsApp ou cadastrar uma pessoa por vez, e exportar tudo quando quiser."
        acao={<Selo tom="azul">Fase 2 · Pessoas</Selo>}
      />
    </>
  );
}
