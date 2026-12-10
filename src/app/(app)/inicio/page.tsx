import type { Metadata } from "next";
import { Cabecalho, Cartao, Selo } from "@/components/ui";
import { exigirIgreja } from "@/lib/auth/sessao";
import { dadosDaIgreja } from "@/server/igrejas";
import { convitesPendentes } from "@/server/convites";
import { listarEquipe } from "@/server/equipe";
import Link from "next/link";

export const metadata: Metadata = { title: "Início" };

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function saudacao() {
  const hora = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
}

export default async function Inicio() {
  const { ctx } = await exigirIgreja();
  const [{ igreja, contagem, culto }, equipe, pendentes] = await Promise.all([
    dadosDaIgreja(ctx),
    listarEquipe(ctx),
    convitesPendentes(ctx.igrejaId),
  ]);
  const hoje = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }).format(new Date());
  const primeiroNome = ctx.usuario.nome.split(" ")[0];

  const passos = [
    { feito: equipe.length > 1 || pendentes.length > 0, titulo: "Convide quem vai ajudar", texto: "Quem faz a chamada no domingo e quem cuida do cadastro.", href: "/configuracoes", pronto: true },
    { feito: (contagem?.total ?? 0) > 0, titulo: "Coloque as pessoas da igreja", texto: "Por planilha, lista colada ou uma a uma.", href: "/pessoas", pronto: false },
    { feito: false, titulo: "Faça a primeira chamada", texto: "No próximo culto de domingo.", href: "/chamada", pronto: false },
  ];

  return (
    <>
      <Cabecalho
        sobretitulo={hoje}
        titulo={
          <>
            {saudacao()}, <em>{primeiroNome}</em>.
          </>
        }
        descricao="Vamos deixar a igreja pronta para o primeiro domingo."
      />

      <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Cartao>
          <h2 className="mb-1 text-[19px] font-extrabold">Primeiros passos</h2>
          <p className="mb-4 text-sm text-suave">Três passos e o sistema começa a mostrar quem não veio.</p>
          <ol className="space-y-2">
            {passos.map((p, i) => (
              <li key={p.titulo}>
                <Link
                  href={p.href}
                  className="flex items-center gap-4 rounded-2xl border border-linha-2 p-3.5 transition-colors hover:border-azul hover:bg-fundo-2"
                >
                  <span
                    className={`grid size-10 flex-none place-items-center rounded-full font-extrabold ${p.feito ? "bg-azul text-white" : "bg-azul-50 text-azul-600"}`}
                  >
                    {p.feito ? "✓" : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block">{p.titulo}</strong>
                    <small className="text-sm text-suave">{p.texto}</small>
                  </span>
                  {!p.pronto && <Selo>Em breve</Selo>}
                </Link>
              </li>
            ))}
          </ol>
        </Cartao>

        <div className="space-y-5">
          <section className="relative overflow-hidden rounded-cartao bg-marinho p-6 text-white">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full"
              style={{ background: "radial-gradient(circle, rgba(247,123,48,.45), rgba(247,123,48,0) 65%)" }}
            />
            <p className="relative text-xs font-bold tracking-[0.12em] text-[#9DC0E0] uppercase">{igreja?.nome}</p>
            <div className="relative mt-4 grid grid-cols-3 gap-3">
              {[
                ["membros", contagem?.membros ?? 0],
                ["frequentadores", contagem?.frequentadores ?? 0],
                ["visitantes", contagem?.visitantes ?? 0],
              ].map(([rotulo, n]) => (
                <div key={rotulo}>
                  <div className="font-titulo text-4xl leading-none font-bold">{n}</div>
                  <div className="mt-1 text-sm text-white/75">{rotulo}</div>
                </div>
              ))}
            </div>
          </section>

          <Cartao>
            <h2 className="mb-1 text-[19px] font-extrabold">Culto que conta presença</h2>
            {culto ? (
              <p className="text-suave">
                {culto.nome}, {DIAS[culto.diaSemana]} às <b className="text-marinho">{culto.horario}</b>.
              </p>
            ) : (
              <p className="text-suave">Nenhum culto configurado.</p>
            )}
          </Cartao>

          <Cartao>
            <h2 className="mb-3 text-[19px] font-extrabold">Equipe</h2>
            <p className="text-suave">
              {equipe.length} {equipe.length === 1 ? "pessoa" : "pessoas"} na equipe
              {pendentes.length > 0 && ` · ${pendentes.length} ${pendentes.length === 1 ? "convite pendente" : "convites pendentes"}`}.
            </p>
            <Link href="/configuracoes" className="mt-3 inline-block text-sm font-bold text-azul-600 hover:underline">
              Gerenciar equipe →
            </Link>
          </Cartao>
        </div>
      </div>
    </>
  );
}
