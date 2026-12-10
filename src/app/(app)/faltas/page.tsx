import type { Metadata } from "next";
import { Cabecalho, EstadoVazio, Selo } from "@/components/ui";
import { exigirIgreja } from "@/lib/auth/sessao";

export const metadata: Metadata = { title: "Quem não veio" };

export default async function Faltas() {
  const { igreja } = await exigirIgreja();
  return (
    <>
      <Cabecalho sobretitulo={igreja.nome} titulo={<>Quem não <em>veio</em></>} descricao="Só quem tem o hábito de vir, separado por gravidade e pela leitura da família." />
      <EstadoVazio
        icone="!"
        titulo="Aparece depois das primeiras chamadas"
        descricao="Com algumas semanas de chamada, o sistema mostra quem faltou, quem sumiu e se é algo da família ou da pessoa."
        acao={<Selo tom="azul">Fase 4 · Quem não veio</Selo>}
      />
    </>
  );
}
