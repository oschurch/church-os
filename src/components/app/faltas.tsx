"use client";

import clsx from "clsx";
import { useState, useTransition } from "react";
import { marcarContato } from "@/app/acoes/faltas";
import { Avatar, Botao, classeBotao } from "@/components/ui";
import { Folha } from "@/components/ui/folha";
import { Pontos } from "./pessoas";

export type DadosCartao = {
  chave: string;
  titulo: string;
  subtitulo: string;
  ids: string[];
  whatsapp: string | null;
  paraQuem: string;
  mensagem: string;
  insight: { tipo: "familia" | "pessoa"; texto: string } | null;
  ultimos: boolean[];
  jaFalei: boolean;
  grave: boolean;
  linkFicha: string;
};

export function CartaoFalta({ c }: { c: DadosCartao }) {
  const [aberta, setAberta] = useState(false);
  const [texto, setTexto] = useState(c.mensagem);
  const [pendente, iniciar] = useTransition();
  const alternar = (feito: boolean) => iniciar(() => marcarContato(c.ids, feito));

  return (
    <article className={clsx("flex flex-col gap-3 rounded-cartao border border-linha bg-superficie p-5 shadow-cartao", c.jaFalei && "opacity-75")}>
      <div className="flex items-start gap-3">
        <Avatar nome={c.titulo.replace(/^Família /, "")} tom={c.grave ? "chama" : "azul"} />
        <div className="min-w-0 flex-1">
          <a href={c.linkFicha} className="block text-[17px] font-extrabold hover:underline">
            {c.titulo}
            {c.jaFalei && <span className="ml-2 text-sm font-normal text-ok">· você já falou</span>}
          </a>
          <p className="text-sm text-suave">{c.subtitulo}</p>
          <div className="mt-1.5">
            <Pontos valores={c.ultimos} />
          </div>
        </div>
      </div>
      {c.insight && (
        <p className={clsx("rounded-xl px-3 py-2.5 text-sm", c.insight.tipo === "familia" ? "bg-chama-50" : "bg-azul-50")}>{c.insight.texto}</p>
      )}
      <div className="mt-auto flex flex-wrap gap-2">
        {c.whatsapp ? (
          <Botao tamanho="sm" variante="whatsapp" onClick={() => setAberta(true)}>
            {c.ids.length > 1 ? `Falar com ${c.paraQuem}` : "Mandar mensagem"}
          </Botao>
        ) : (
          <span className="self-center text-sm font-bold text-chama-600">Sem WhatsApp</span>
        )}
        <Botao tamanho="sm" disabled={pendente} onClick={() => alternar(!c.jaFalei)}>
          {c.jaFalei ? "Desfazer" : "Já falei"}
        </Botao>
      </div>

      <Folha aberta={aberta} aoMudar={setAberta} titulo={c.titulo} sobretitulo="Mensagem para">
        <div className="mb-4 flex flex-col gap-1.5">
          <label htmlFor={`msg-${c.chave}`} className="text-sm font-bold">
            Mensagem (você pode mudar tudo)
          </label>
          <textarea
            id={`msg-${c.chave}`}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={7}
            className="rounded-campo border border-linha px-4 py-3 leading-relaxed outline-none focus:border-azul focus:ring-2 focus:ring-azul-100"
          />
          <small className="text-sm text-apagado">Sai do seu WhatsApp, com as suas palavras. O sistema nunca manda nada sozinho.</small>
        </div>
        <a
          href={`https://wa.me/${c.whatsapp}?text=${encodeURIComponent(texto)}`}
          target="_blank"
          rel="noreferrer"
          onClick={() => {
            if (!c.jaFalei) alternar(true);
            setAberta(false);
          }}
          className={classeBotao("whatsapp", "lg", true)}
        >
          Abrir no meu WhatsApp
        </a>
      </Folha>
    </article>
  );
}

export function GrupoRecolhido({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return aberto ? (
    <>{children}</>
  ) : (
    <button type="button" onClick={() => setAberto(true)} className="min-h-12 w-full rounded-2xl border border-dashed border-linha font-bold text-suave">
      {titulo}
    </button>
  );
}
