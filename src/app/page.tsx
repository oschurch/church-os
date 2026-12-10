import { Suspense } from "react";
import { redirect } from "next/navigation";
import { obterUsuario } from "@/lib/auth/sessao";
import { Carregando } from "@/components/ui";

export default function Raiz() {
  return (
    <main className="p-8">
      <Suspense fallback={<Carregando />}>
        <Redirecionar />
      </Suspense>
    </main>
  );
}

async function Redirecionar(): Promise<null> {
  const usuario = await obterUsuario();
  redirect(usuario ? "/inicio" : "/entrar");
}
