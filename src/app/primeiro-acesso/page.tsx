import type { Metadata } from "next";
import { TelaEntrada } from "@/components/app/tela-entrada";
import { FormPrimeiroAcesso } from "@/components/app/formularios-auth";
import { Sobretitulo, Titulo } from "@/components/ui";

export const metadata: Metadata = { title: "Primeiro acesso" };

/** Só para os donos da plataforma (e-mails em SUPERADMIN_EMAILS). Todo o resto entra por convite. */
export default function PrimeiroAcesso() {
  return (
    <TelaEntrada>
      <Sobretitulo className="mb-1">Donos da plataforma</Sobretitulo>
      <Titulo className="mb-2">Primeiro acesso</Titulo>
      <p className="mb-7 text-suave">Crie a conta de dono. Depois, cadastre as igrejas e convide os pastores pelo painel.</p>
      <FormPrimeiroAcesso />
    </TelaEntrada>
  );
}
