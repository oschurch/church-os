import type { Metadata } from "next";
import { TelaEntrada } from "@/components/app/tela-entrada";
import { FormEntrar } from "@/components/app/formularios-auth";
import { Sobretitulo, Titulo } from "@/components/ui";
import { loginGoogleLigado } from "@/lib/config";

export const metadata: Metadata = { title: "Entrar" };

export default function PaginaEntrar() {
  return (
    <TelaEntrada>
      <Sobretitulo className="mb-1">Bem-vindo de volta</Sobretitulo>
      <Titulo className="mb-2">Entrar</Titulo>
      <p className="mb-7 text-suave">O acesso é por convite. Recebeu um link? Abra ele para criar sua conta.</p>
      <FormEntrar google={loginGoogleLigado} />
    </TelaEntrada>
  );
}
