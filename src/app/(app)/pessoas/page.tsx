import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { Avatar, BotaoLink, Cabecalho, EstadoVazio, Selo, classeBotao } from "@/components/ui";
import { SemAcessoArea } from "@/components/ui/sem-acesso";
import { BuscaPessoas, Pontos } from "@/components/app/pessoas";
import { exigirIgreja } from "@/lib/auth/sessao";
import { listarCargos } from "@/server/cargos";
import { contarPessoas, listarPessoas, type FiltroPessoas } from "@/server/pessoas";
import { pode } from "@/server/permissoes";

export const metadata: Metadata = { title: "Pessoas" };

const TOM = { membro: "azul", frequentador: "neutro", visitante: "chama" } as const;
const NOME_SITUACAO = { membro: "Membro", frequentador: "Frequentador", visitante: "Visitante" } as const;

export default async function Pessoas({ searchParams }: { searchParams: Promise<{ q?: string; filtro?: string }> }) {
  const { ctx, igreja } = await exigirIgreja();
  if (!pode(ctx.papel, "ver_pessoas")) return <SemAcessoArea area="Pessoas" />;
  const { q = "", filtro: f = "todos" } = await searchParams;
  const filtro = (f || "todos") as FiltroPessoas;
  const [lista, contagem, cargos] = await Promise.all([listarPessoas(ctx, { busca: q, filtro }), contarPessoas(ctx), listarCargos(ctx)]);
  const cargoAtivo = filtro.startsWith("cargo:") ? cargos.find((c) => `cargo:${c.id}` === filtro) : null;

  const chips: [string, string, number | null][] = [
    ["todos", "Todos", contagem.total],
    ["membro", "Membros", contagem.membros],
    ["frequentador", "Frequentadores", contagem.frequentadores],
    ["visitante", "Visitantes", contagem.visitantes],
    ["sem_whatsapp", "Sem WhatsApp", contagem.semWhatsapp],
    ["inativos", "Saíram", null],
  ];
  const link = (valor: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (valor !== "todos") p.set("filtro", valor);
    const s = p.toString();
    return s ? `/pessoas?${s}` : "/pessoas";
  };

  return (
    <>
      <Cabecalho
        sobretitulo={igreja.nome}
        titulo="Pessoas"
        descricao={`${contagem.total} pessoas no rol. Os pontinhos mostram os últimos domingos com chamada.`}
        acoes={
          <>
            {pode(ctx.papel, "importar_pessoas") && <BotaoLink href="/pessoas/importar">Importar</BotaoLink>}
            {pode(ctx.papel, "exportar_pessoas") && (
              <a href="/api/pessoas/exportar" className={classeBotao("secundario")}>
                Exportar planilha
              </a>
            )}
            {pode(ctx.papel, "editar_pessoas") && (
              <BotaoLink href="/pessoas/nova" variante="primario">
                + Nova pessoa
              </BotaoLink>
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <BuscaPessoas inicial={q} />
        <nav aria-label="Filtros" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {chips.map(([valor, rotulo, n]) => (
            <Link
              key={valor}
              href={link(valor)}
              aria-current={filtro === valor ? "true" : undefined}
              className={clsx(
                "flex min-h-10 flex-none items-center gap-1.5 rounded-full border px-4 text-sm font-bold",
                filtro === valor ? "border-marinho bg-marinho text-white" : "border-linha bg-superficie text-suave",
              )}
            >
              {rotulo}
              {n !== null && <span className="opacity-70">{n}</span>}
            </Link>
          ))}
        </nav>
        {cargos.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer text-sm font-bold text-azul-600">{cargoAtivo ? `Cargo: ${cargoAtivo.nome}` : "Filtrar por cargo"}</summary>
            <div className="mt-2 flex flex-wrap gap-2">
              {cargos.map((c) => (
                <Link
                  key={c.id}
                  href={link(`cargo:${c.id}`)}
                  className={clsx(
                    "rounded-full border px-3 py-1.5 text-sm",
                    filtro === `cargo:${c.id}` ? "border-azul bg-azul-50 font-bold text-marinho" : "border-linha bg-superficie text-suave",
                  )}
                >
                  {c.nome} <span className="opacity-60">{c.pessoas}</span>
                </Link>
              ))}
            </div>
          </details>
        )}
      </div>

      {lista.length === 0 ? (
        contagem.total === 0 ? (
          <EstadoVazio
            icone="☰"
            titulo="Ninguém cadastrado ainda"
            descricao="Comece colando uma lista do WhatsApp ou importando a planilha que você já tem. Só o nome é obrigatório."
            acao={pode(ctx.papel, "importar_pessoas") ? <BotaoLink href="/pessoas/importar" variante="primario">Colocar as pessoas</BotaoLink> : undefined}
          />
        ) : (
          <EstadoVazio icone="⌕" titulo="Ninguém encontrado" descricao="Tente outro nome ou limpe os filtros." />
        )
      ) : (
        <ul className="overflow-hidden rounded-cartao border border-linha bg-superficie">
          {lista.map((p) => (
            <li key={p.id} className="border-t border-linha-2 first:border-t-0">
              <Link href={`/pessoas/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-fundo-2 sm:px-5">
                <Avatar nome={p.nome} tamanho="sm" tom={p.situacao === "visitante" ? "chama" : "azul"} />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">
                    {p.nome}
                    {p.apelido && <span className="font-normal text-suave"> · {p.apelido}</span>}
                  </strong>
                  <small className="block truncate text-[13px] text-suave">
                    {[p.familia && `Família ${p.familia}`, p.cargos.join(", ") || null, !p.whatsapp && "sem WhatsApp"].filter(Boolean).join(" · ") || "—"}
                  </small>
                </span>
                <span className="hidden md:block">
                  <Pontos valores={p.ultimas} />
                </span>
                <Selo tom={TOM[p.situacao]}>{NOME_SITUACAO[p.situacao]}</Selo>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
