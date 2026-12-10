import clsx from "clsx";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/* Componentes básicos da interface. Mobile-first: alvos de toque com no mínimo 44px. */

type Variante = "primario" | "chama" | "whatsapp" | "secundario" | "fantasma";

const variantes: Record<Variante, string> = {
  primario: "bg-marinho text-white border-marinho hover:bg-marinho-2",
  chama: "bg-chama text-white border-chama hover:bg-chama-600",
  whatsapp: "bg-whatsapp text-white border-whatsapp hover:brightness-95",
  secundario: "bg-superficie text-marinho border-linha hover:border-azul",
  fantasma: "bg-transparent text-suave border-transparent hover:text-marinho",
};

export function classeBotao(variante: Variante = "secundario", tamanho: "md" | "sm" | "lg" = "md", bloco = false) {
  return clsx(
    "inline-flex items-center justify-center gap-2 rounded-campo border font-bold whitespace-nowrap transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-50",
    tamanho === "sm" && "min-h-10 px-3 text-sm",
    tamanho === "md" && "min-h-12 px-5",
    tamanho === "lg" && "min-h-14 px-6 text-[17px]",
    bloco && "w-full",
    variantes[variante],
  );
}

export function Botao({
  variante,
  tamanho,
  bloco,
  className,
  ...props
}: ComponentProps<"button"> & { variante?: Variante; tamanho?: "md" | "sm" | "lg"; bloco?: boolean }) {
  return <button className={clsx(classeBotao(variante, tamanho, bloco), className)} {...props} />;
}

export function BotaoLink({
  variante,
  tamanho,
  bloco,
  className,
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante; tamanho?: "md" | "sm" | "lg"; bloco?: boolean }) {
  return <Link className={clsx(classeBotao(variante, tamanho, bloco), className)} {...props} />;
}

export function Cartao({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={clsx("rounded-cartao border border-linha bg-superficie p-5 shadow-cartao sm:p-6", className)}
      {...props}
    />
  );
}

export function Sobretitulo({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={clsx("text-xs font-bold tracking-[0.12em] text-azul uppercase", className)}>{children}</p>;
}

export function Titulo({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1
      className={clsx(
        "font-titulo text-[32px] leading-[1.05] font-bold tracking-tight sm:text-[40px] [&_em]:font-normal [&_em]:text-azul [&_em]:italic",
        className,
      )}
    >
      {children}
    </h1>
  );
}

export function Cabecalho({
  sobretitulo,
  titulo,
  descricao,
  acoes,
}: {
  sobretitulo?: ReactNode;
  titulo: ReactNode;
  descricao?: ReactNode;
  acoes?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div className="max-w-2xl">
        {sobretitulo && <Sobretitulo className="mb-1">{sobretitulo}</Sobretitulo>}
        <Titulo>{titulo}</Titulo>
        {descricao && <p className="mt-2 text-[17px] text-suave">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </header>
  );
}

export function Campo({
  rotulo,
  ajuda,
  erro,
  id,
  className,
  ...props
}: ComponentProps<"input"> & { rotulo: string; ajuda?: ReactNode; erro?: string; id: string }) {
  return (
    <div className="mb-4 flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold">
        {rotulo}
      </label>
      <input
        id={id}
        className={clsx(
          "min-h-12 rounded-campo border bg-superficie px-4 outline-none focus:border-azul focus:ring-2 focus:ring-azul-100",
          "read-only:bg-fundo-2 read-only:text-suave",
          erro ? "border-perigo" : "border-linha",
          className,
        )}
        aria-invalid={!!erro}
        {...props}
      />
      {erro ? <small className="text-sm text-perigo">{erro}</small> : ajuda && <small className="text-sm text-apagado">{ajuda}</small>}
    </div>
  );
}

export function Selecao({
  rotulo,
  id,
  children,
  className,
  ...props
}: ComponentProps<"select"> & { rotulo: string; id: string }) {
  return (
    <div className="mb-4 flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold">
        {rotulo}
      </label>
      <select
        id={id}
        className={clsx(
          "min-h-12 rounded-campo border border-linha bg-superficie px-3 outline-none focus:border-azul focus:ring-2 focus:ring-azul-100",
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

export function Aviso({ tipo = "info", children }: { tipo?: "info" | "erro" | "ok"; children: ReactNode }) {
  return (
    <div
      role={tipo === "erro" ? "alert" : "status"}
      className={clsx(
        "mb-4 rounded-campo px-4 py-3 text-[15px]",
        tipo === "info" && "bg-azul-50 text-marinho",
        tipo === "erro" && "bg-chama-50 text-chama-600",
        tipo === "ok" && "bg-ok-50 text-ok",
      )}
    >
      {children}
    </div>
  );
}

export function Selo({
  children,
  tom = "neutro",
}: {
  children: ReactNode;
  tom?: "neutro" | "azul" | "chama" | "ok";
}) {
  return (
    <span
      className={clsx(
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-bold whitespace-nowrap",
        tom === "neutro" && "bg-[#f1efe9] text-suave",
        tom === "azul" && "bg-azul-50 text-azul-600",
        tom === "chama" && "bg-chama-50 text-chama-600",
        tom === "ok" && "bg-ok-50 text-ok",
      )}
    >
      {children}
    </span>
  );
}

export function Avatar({ nome, tom = "azul", tamanho = "md" }: { nome: string; tom?: "azul" | "chama"; tamanho?: "sm" | "md" }) {
  const partes = nome.trim().split(/\s+/);
  const iniciais = ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
  return (
    <span
      aria-hidden
      className={clsx(
        "grid flex-none place-items-center rounded-full font-extrabold",
        tamanho === "sm" ? "size-9 text-[13px]" : "size-11 text-[15px]",
        tom === "azul" ? "bg-azul-100 text-marinho" : "bg-chama-50 text-chama-600",
      )}
    >
      {iniciais}
    </span>
  );
}

export function EstadoVazio({
  icone,
  titulo,
  descricao,
  acao,
}: {
  icone: ReactNode;
  titulo: string;
  descricao: ReactNode;
  acao?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-cartao border border-dashed border-linha bg-fundo-2 px-6 py-12 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-azul-50 text-2xl font-extrabold text-azul-600">
        {icone}
      </div>
      <h2 className="text-[19px] font-extrabold">{titulo}</h2>
      <p className="mt-1 max-w-md text-suave">{descricao}</p>
      {acao && <div className="mt-5">{acao}</div>}
    </div>
  );
}

export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label={texto}>
      <div className="h-4 w-40 rounded bg-linha" />
      <div className="h-10 w-72 max-w-full rounded bg-linha" />
      <div className="h-40 rounded-cartao bg-linha-2" />
    </div>
  );
}
