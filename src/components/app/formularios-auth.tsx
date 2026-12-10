"use client";

import { useActionState, useState } from "react";
import { aceitarLogado, cadastrarDono, cadastrarPorConvite, entrar, entrarPorConvite, type EstadoForm } from "@/app/acoes/auth";
import { authClient } from "@/lib/auth/client";
import { Aviso, Botao, Campo } from "@/components/ui";

export function FormEntrar({ google }: { google: boolean }) {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(entrar, null);
  return (
    <>
      {google && <BotaoGoogle retorno="/inicio" />}
      {google && <Separador />}
      <form action={acao} noValidate>
        {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
        <Campo id="email" name="email" type="email" rotulo="E-mail" autoComplete="email" inputMode="email" required />
        <Campo id="senha" name="senha" type="password" rotulo="Senha" autoComplete="current-password" required />
        <Botao variante="primario" tamanho="lg" bloco disabled={pendente}>
          {pendente ? "Entrando…" : "Entrar"}
        </Botao>
      </form>
    </>
  );
}

export function FormConvite({ token, email, google }: { token: string; email: string; google: boolean }) {
  const [modo, setModo] = useState<"criar" | "entrar">("criar");
  const [estadoCriar, acaoCriar, pendenteCriar] = useActionState<EstadoForm, FormData>(cadastrarPorConvite, null);
  const [estadoEntrar, acaoEntrar, pendenteEntrar] = useActionState<EstadoForm, FormData>(entrarPorConvite, null);
  const modoAtual = estadoCriar?.jaExiste ? "entrar" : modo;

  return (
    <>
      {google && <BotaoGoogle retorno={`/convite/${token}`} />}
      {google && <Separador />}

      <div role="tablist" className="mb-5 grid grid-cols-2 rounded-full bg-linha-2 p-1">
        {(["criar", "entrar"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={modoAtual === m}
            onClick={() => setModo(m)}
            className={`min-h-10 rounded-full text-sm font-bold ${modoAtual === m ? "bg-superficie text-marinho shadow-cartao" : "text-suave"}`}
          >
            {m === "criar" ? "Criar conta" : "Já tenho conta"}
          </button>
        ))}
      </div>

      {modoAtual === "criar" ? (
        <form action={acaoCriar} noValidate>
          <input type="hidden" name="token" value={token} />
          {estadoCriar?.erro && <Aviso tipo="erro">{estadoCriar.erro}</Aviso>}
          <Campo id="email" rotulo="E-mail" value={email} readOnly ajuda="O convite vale só para este e-mail." />
          <Campo id="nome" name="nome" rotulo="Seu nome" autoComplete="name" required />
          <Campo id="senha" name="senha" type="password" rotulo="Crie uma senha" autoComplete="new-password" ajuda="Pelo menos 8 caracteres." required />
          <Botao variante="primario" tamanho="lg" bloco disabled={pendenteCriar}>
            {pendenteCriar ? "Criando…" : "Criar conta e entrar"}
          </Botao>
        </form>
      ) : (
        <form action={acaoEntrar} noValidate>
          <input type="hidden" name="token" value={token} />
          {estadoEntrar?.erro && <Aviso tipo="erro">{estadoEntrar.erro}</Aviso>}
          {estadoCriar?.jaExiste && !estadoEntrar?.erro && <Aviso>Você já tem conta. É só digitar a senha.</Aviso>}
          <Campo id="email2" rotulo="E-mail" value={email} readOnly />
          <Campo id="senha2" name="senha" type="password" rotulo="Senha" autoComplete="current-password" required />
          <Botao variante="primario" tamanho="lg" bloco disabled={pendenteEntrar}>
            {pendenteEntrar ? "Entrando…" : "Entrar e aceitar"}
          </Botao>
        </form>
      )}
    </>
  );
}

export function FormPrimeiroAcesso() {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(cadastrarDono, null);
  return (
    <form action={acao} noValidate>
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Campo id="email" name="email" type="email" rotulo="E-mail" autoComplete="email" inputMode="email" required />
      <Campo id="nome" name="nome" rotulo="Seu nome" autoComplete="name" required />
      <Campo id="senha" name="senha" type="password" rotulo="Crie uma senha" autoComplete="new-password" ajuda="Pelo menos 8 caracteres." required />
      <Botao variante="primario" tamanho="lg" bloco disabled={pendente}>
        {pendente ? "Criando…" : "Criar conta de dono"}
      </Botao>
    </form>
  );
}

export function FormAceitarLogado({ token }: { token: string }) {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(aceitarLogado, null);
  return (
    <form action={acao}>
      <input type="hidden" name="token" value={token} />
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Botao variante="primario" tamanho="lg" bloco disabled={pendente}>
        {pendente ? "Aceitando…" : "Aceitar convite"}
      </Botao>
    </form>
  );
}

function BotaoGoogle({ retorno }: { retorno: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [indo, setIndo] = useState(false);
  return (
    <>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Botao
        type="button"
        tamanho="lg"
        bloco
        disabled={indo}
        onClick={async () => {
          setIndo(true);
          try {
            await authClient.signIn.social({ provider: "google", callbackURL: retorno });
          } catch {
            setErro("Não foi possível entrar com o Google agora.");
            setIndo(false);
          }
        }}
      >
        <svg aria-hidden width="18" height="18" viewBox="0 0 48 48">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {indo ? "Abrindo o Google…" : "Entrar com Google"}
      </Botao>
    </>
  );
}

function Separador() {
  return (
    <div className="my-5 flex items-center gap-3 text-sm text-apagado">
      <span className="h-px flex-1 bg-linha" />
      ou com e-mail
      <span className="h-px flex-1 bg-linha" />
    </div>
  );
}
