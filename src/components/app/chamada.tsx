"use client";

import clsx from "clsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Aviso, Botao, Campo } from "@/components/ui";
import { Folha } from "@/components/ui/folha";

export type PessoaChamada = {
  id: string;
  nome: string;
  apelido: string | null;
  situacao: "visitante" | "frequentador" | "membro";
  parentesco: string | null;
  familiaId: string | null;
  familia: string | null;
};

type Pendente = { pessoaId: string; presente: boolean };
type Estado = "salvo" | "salvando" | "offline" | "erro";

function semAcento(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Tela da chamada. Cada toque muda na hora (otimista) e vai para uma fila guardada no celular;
 * a fila é enviada uma marcação por vez. Sem internet, ela espera e reenvia sozinha.
 * A lista se atualiza a cada 5 s para quem estiver marcando junto.
 */
export function Chamada(props: {
  encontroId: string;
  dataExtenso: string;
  statusInicial: "aberta" | "fechada" | "nao_feita";
  pessoas: PessoaChamada[];
  presentesIniciais: string[];
  token?: string;
  podeCorrigir: boolean;
  primeiraVez: boolean;
  /** A chamada já tinha sido fechada antes e foi reaberta para correção. */
  corrigindo?: boolean;
  aoReabrir?: () => Promise<void>;
}) {
  const { encontroId, token } = props;
  const chaveFila = `chamada:${encontroId}`;
  const [pessoas, setPessoas] = useState(props.pessoas);
  const [presentes, setPresentes] = useState(() => new Set(props.presentesIniciais));
  const [status, setStatus] = useState(props.statusInicial);
  const [estado, setEstado] = useState<Estado>("salvo");
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "marcados" | "faltam">("todos");
  const [visitanteAberto, setVisitanteAberto] = useState(false);
  const [fecharAberto, setFecharAberto] = useState(false);
  const fila = useRef<Pendente[]>([]);
  const [pendentes, setPendentes] = useState(0);
  const enviando = useRef(false);

  const api = useCallback(
    async (corpo: Record<string, unknown>) => {
      const r = await fetch("/api/chamada", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...corpo, encontroId, token }),
      });
      const json = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(json.erro ?? "Erro"), { status: r.status });
      return json;
    },
    [encontroId, token],
  );

  const salvarFila = useCallback(() => {
    setPendentes(fila.current.length);
    try {
      localStorage.setItem(chaveFila, JSON.stringify(fila.current));
    } catch {}
  }, [chaveFila]);

  const enviarFila = useCallback(async () => {
    if (enviando.current) return;
    enviando.current = true;
    try {
      while (fila.current.length) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          setEstado("offline");
          return;
        }
        setEstado("salvando");
        const item = fila.current[0];
        try {
          await api({ acao: "marcar", pessoaId: item.pessoaId, presente: item.presente });
          fila.current.shift();
          salvarFila();
        } catch (e) {
          const s = (e as { status?: number }).status;
          if (s && s >= 400 && s < 500) {
            fila.current.shift();
            salvarFila();
            setErro((e as Error).message);
            if (s === 403) setStatus("fechada");
          } else {
            setEstado("offline");
            return;
          }
        }
      }
      setEstado("salvo");
    } finally {
      enviando.current = false;
    }
  }, [api, salvarFila]);

  // Recupera o que ficou na fila (ex.: celular sem internet, página recarregada)
  useEffect(() => {
    try {
      const guardada = JSON.parse(localStorage.getItem(chaveFila) ?? "[]") as Pendente[];
      if (guardada.length) {
        fila.current = guardada;
        queueMicrotask(() => setPendentes(guardada.length));
        queueMicrotask(() => setPresentes((atual) => {
          const novo = new Set(atual);
          guardada.forEach((p) => (p.presente ? novo.add(p.pessoaId) : novo.delete(p.pessoaId)));
          return novo;
        }));
        enviarFila();
      }
    } catch {}
    const voltou = () => enviarFila();
    const caiu = () => setEstado("offline");
    window.addEventListener("online", voltou);
    window.addEventListener("offline", caiu);
    return () => {
      window.removeEventListener("online", voltou);
      window.removeEventListener("offline", caiu);
    };
  }, [chaveFila, enviarFila]);

  // Atualiza com o que outras pessoas marcaram
  useEffect(() => {
    if (status !== "aberta") return;
    const id = setInterval(async () => {
      if (fila.current.length || document.hidden) return;
      try {
        const r = await api({ acao: "estado" });
        if (fila.current.length) return;
        setPresentes(new Set(r.presentes as string[]));
        if (r.status !== "aberta") setStatus(r.status);
      } catch {}
    }, 5000);
    return () => clearInterval(id);
  }, [status, api]);

  const marcar = (ids: string[], presente: boolean) => {
    if (status !== "aberta") return;
    setErro(null);
    setPresentes((atual) => {
      const novo = new Set(atual);
      ids.forEach((id) => (presente ? novo.add(id) : novo.delete(id)));
      return novo;
    });
    ids.forEach((pessoaId) => {
      fila.current = fila.current.filter((p) => p.pessoaId !== pessoaId);
      fila.current.push({ pessoaId, presente });
    });
    salvarFila();
    enviarFila();
  };

  const grupos = useMemo(() => {
    const termo = semAcento(busca.trim());
    const visiveis = pessoas.filter((p) => {
      if (termo && !semAcento(`${p.nome} ${p.apelido ?? ""} ${p.familia ?? ""}`).includes(termo)) return false;
      if (filtro === "marcados" && !presentes.has(p.id)) return false;
      if (filtro === "faltam" && presentes.has(p.id)) return false;
      return true;
    });
    const mapa = new Map<string, { chave: string; titulo: string; pessoas: PessoaChamada[] }>();
    for (const p of visiveis) {
      const chave = p.familiaId ?? `so:${p.id}`;
      if (!mapa.has(chave)) mapa.set(chave, { chave, titulo: p.familia ? `Família ${p.familia}` : "", pessoas: [] });
      mapa.get(chave)!.pessoas.push(p);
    }
    const lista = [...mapa.values()];
    // Famílias em ordem alfabética, depois quem está sem família e, no fim, os visitantes
    // (a ordem não muda ao tocar, para ninguém "perder" o lugar na lista)
    return lista.sort((a, b) => {
      const va = a.pessoas.every((p) => p.situacao === "visitante") ? 1 : 0;
      const vb = b.pessoas.every((p) => p.situacao === "visitante") ? 1 : 0;
      if (va !== vb) return va - vb;
      if (!!a.titulo !== !!b.titulo) return a.titulo ? -1 : 1;
      return (a.titulo || a.pessoas[0].nome).localeCompare(b.titulo || b.pessoas[0].nome, "pt");
    });
  }, [pessoas, presentes, busca, filtro]);

  const totalPresentes = pessoas.filter((p) => presentes.has(p.id)).length;
  const visitantesHoje = pessoas.filter((p) => p.situacao === "visitante" && presentes.has(p.id)).length;

  if (status !== "aberta") {
    return (
      <div className="rounded-cartao border border-linha bg-superficie px-6 py-12 text-center shadow-cartao">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-ok-50 text-3xl font-extrabold text-ok">✓</div>
        <h2 className="font-titulo text-3xl font-bold">{status === "nao_feita" ? "Chamada não feita" : "Chamada fechada"}</h2>
        <p className="mx-auto mt-2 max-w-md text-suave">
          {status === "nao_feita"
            ? "Ninguém marcou a chamada deste domingo. Ele não conta falta para ninguém."
            : `${totalPresentes} presentes${visitantesHoje ? `, ${visitantesHoje} ${visitantesHoje === 1 ? "visitante" : "visitantes"}` : ""}. ${token ? "Obrigado pelo serviço!" : "A lista de quem não veio já está atualizada."}`}
        </p>
        {props.podeCorrigir && props.aoReabrir && (
          <form action={props.aoReabrir} className="mt-6">
            <Botao>Corrigir esta chamada</Botao>
          </form>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="sticky top-[57px] z-10 -mx-4 mb-4 border-b border-linha bg-fundo/95 px-4 pt-2 pb-3 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex items-baseline gap-2">
            <b className="font-titulo text-[40px] leading-none">{totalPresentes}</b>
            <span className="text-suave">presentes{visitantesHoje > 0 && ` · ${visitantesHoje} visit.`}</span>
          </div>
          <IndicadorEstado estado={estado} pendentes={pendentes} />
        </div>
        <div className="relative mb-2">
          <span aria-hidden className="pointer-events-none absolute top-3 left-4 text-xl text-apagado">
            ⌕
          </span>
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar nome (sem acento funciona)"
            aria-label="Buscar na chamada"
            className="h-12 w-full rounded-campo border border-linha bg-superficie pr-4 pl-11 outline-none focus:border-azul focus:ring-2 focus:ring-azul-100"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto">
          {(
            [
              ["todos", "Todos", pessoas.length],
              ["marcados", "Marcados", totalPresentes],
              ["faltam", "Não marcados", pessoas.length - totalPresentes],
            ] as const
          ).map(([v, r, n]) => (
            <button
              key={v}
              type="button"
              onClick={() => setFiltro(v)}
              aria-pressed={filtro === v}
              className={clsx(
                "min-h-10 flex-none rounded-full border px-4 text-sm font-bold",
                filtro === v ? "border-marinho bg-marinho text-white" : "border-linha bg-superficie text-suave",
              )}
            >
              {r} <span className="opacity-70">{n}</span>
            </button>
          ))}
        </div>
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div className="mb-4 rounded-campo bg-azul-50 px-4 py-3 text-[15px] text-marinho">
        {props.primeiraVez ? (
          <>
            Primeira chamada: a lista vem <b>toda desmarcada</b>. Marque quem veio. Família inteira? Use <b>“Vieram todos”</b>.
          </>
        ) : props.corrigindo ? (
          <>
            Você está <b>corrigindo</b> uma chamada já fechada. Ajuste e feche de novo para atualizar quem não veio.
          </>
        ) : (
          <>
            A lista já veio marcada com quem costuma vir. <b>Você só corrige</b>: desmarque quem não está e marque quem apareceu.
          </>
        )}
      </div>

      <div className="space-y-3 pb-28">
        {grupos.map((g) => {
          const todos = g.pessoas.every((p) => presentes.has(p.id));
          return (
            <section key={g.chave} className="overflow-hidden rounded-2xl border border-linha bg-superficie">
              {(g.titulo || g.pessoas.length > 1) && (
                <header className="flex items-center justify-between gap-2 border-b border-linha-2 bg-fundo-2 py-2 pr-2 pl-4">
                  <strong className="truncate text-sm tracking-wide text-suave uppercase">{g.titulo || "Sem família"}</strong>
                  {g.pessoas.length > 1 && (
                    <button
                      type="button"
                      onClick={() => marcar(g.pessoas.map((p) => p.id), !todos)}
                      className={clsx("min-h-10 flex-none rounded-xl px-3 text-sm font-bold", todos ? "text-suave" : "bg-marinho text-white")}
                    >
                      {todos ? "Desmarcar todos" : "Vieram todos"}
                    </button>
                  )}
                </header>
              )}
              <ul>
                {g.pessoas.map((p) => {
                  const marcado = presentes.has(p.id);
                  return (
                    <li key={p.id} className="border-t border-linha-2 first:border-t-0">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={marcado}
                        onClick={() => marcar([p.id], !marcado)}
                        className="flex min-h-[60px] w-full items-center gap-4 px-4 py-2 text-left active:bg-fundo-2"
                      >
                        <span
                          aria-hidden
                          className={clsx(
                            "grid size-8 flex-none place-items-center rounded-[10px] border-2 font-extrabold transition-colors",
                            marcado ? "border-azul bg-azul text-white" : "border-linha text-transparent",
                          )}
                        >
                          ✓
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className={clsx("block truncate font-bold", marcado ? "text-marinho" : "text-suave")}>{p.nome}</strong>
                          <small className="block truncate text-[13px] text-apagado">
                            {[p.apelido, p.situacao === "visitante" ? "visitante" : p.parentesco].filter(Boolean).join(" · ")}
                          </small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {grupos.length === 0 && (
          <p className="py-8 text-center text-suave">{busca ? "Ninguém com esse nome. Se for alguém novo, cadastre como visitante." : "Ninguém nesta lista."}</p>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-[68px] z-10 bg-gradient-to-t from-fundo via-fundo/95 to-transparent px-4 pt-6 pb-3 lg:bottom-0 lg:left-64 lg:px-10 lg:pb-6 [.modo-link_&]:bottom-0 [.modo-link_&]:left-0">
        <div className="mx-auto flex max-w-3xl gap-2">
          <Botao tamanho="lg" className="flex-1" onClick={() => setVisitanteAberto(true)}>
            + Visitante
          </Botao>
          <Botao tamanho="lg" variante="chama" className="flex-1" onClick={() => setFecharAberto(true)}>
            Fechar chamada
          </Botao>
        </div>
      </div>

      <FolhaVisitante
        aberta={visitanteAberto}
        aoMudar={setVisitanteAberto}
        pessoas={pessoas}
        aoSalvar={async (dados) => {
          const r = await api({ acao: "visitante", ...dados });
          const v = r.visitante as { id: string; nome: string };
          setPessoas((lista) => [{ id: v.id, nome: v.nome, apelido: null, situacao: "visitante", parentesco: null, familiaId: null, familia: null }, ...lista]);
          setPresentes((atual) => new Set(atual).add(v.id));
        }}
      />

      <Folha aberta={fecharAberto} aoMudar={setFecharAberto} titulo="Fechar a chamada?" sobretitulo={props.dataExtenso}>
        <p className="mb-5 text-suave">
          <b className="text-marinho">{totalPresentes} presentes</b>
          {visitantesHoje > 0 && `, ${visitantesHoje} ${visitantesHoje === 1 ? "visitante" : "visitantes"}`}. Depois de fechar, o pastor já vê quem não veio.
          {pendentes > 0 && " Ainda há marcações para enviar: elas sobem antes de fechar."}
        </p>
        <Botao
          variante="chama"
          tamanho="lg"
          bloco
          onClick={async () => {
            try {
              await enviarFila();
              if (fila.current.length) throw new Error("Sem internet agora. As marcações estão guardadas: tente fechar quando a conexão voltar.");
              await api({ acao: "fechar" });
              localStorage.removeItem(chaveFila);
              setFecharAberto(false);
              setStatus("fechada");
            } catch (e) {
              setErro((e as Error).message);
              setFecharAberto(false);
            }
          }}
        >
          Fechar chamada
        </Botao>
      </Folha>
    </div>
  );
}

function IndicadorEstado({ estado, pendentes }: { estado: Estado; pendentes: number }) {
  const texto = {
    salvo: "Tudo salvo",
    salvando: "Salvando…",
    offline: `Sem internet: ${pendentes} ${pendentes === 1 ? "marcação guardada" : "marcações guardadas"}`,
    erro: "Erro ao salvar",
  }[estado];
  return (
    <span
      role="status"
      className={clsx(
        "ml-auto rounded-full px-3 py-1 text-xs font-bold",
        estado === "salvo" && "bg-ok-50 text-ok",
        estado === "salvando" && "bg-azul-50 text-azul-600",
        (estado === "offline" || estado === "erro") && "bg-chama-50 text-chama-600",
      )}
    >
      {texto}
    </span>
  );
}

function FolhaVisitante({
  aberta,
  aoMudar,
  pessoas,
  aoSalvar,
}: {
  aberta: boolean;
  aoMudar: (v: boolean) => void;
  pessoas: PessoaChamada[];
  aoSalvar: (dados: { nome: string; whatsapp?: string; veioCom?: string }) => Promise<void>;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  return (
    <Folha aberta={aberta} aoMudar={aoMudar} titulo="Novo visitante" sobretitulo="Chamada">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setSalvando(true);
          setErro(null);
          try {
            await aoSalvar({
              nome: String(f.get("nome") ?? ""),
              whatsapp: String(f.get("whatsapp") ?? "") || undefined,
              veioCom: String(f.get("veioCom") ?? "") || undefined,
            });
            (e.target as HTMLFormElement).reset();
            aoMudar(false);
          } catch (err) {
            setErro((err as Error).message);
          } finally {
            setSalvando(false);
          }
        }}
      >
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <Campo id="v-nome" name="nome" rotulo="Nome" autoComplete="off" required autoFocus />
        <Campo id="v-whats" name="whatsapp" type="tel" inputMode="tel" rotulo="WhatsApp (se a pessoa quiser dar)" placeholder="(11) 9…" />
        <Campo id="v-com" name="veioCom" rotulo="Veio com quem? (opcional)" list="v-lista" placeholder="Ex.: Cida Souza" />
        <datalist id="v-lista">
          {pessoas.slice(0, 400).map((p) => (
            <option key={p.id} value={p.nome} />
          ))}
        </datalist>
        <Botao variante="primario" tamanho="lg" bloco disabled={salvando}>
          {salvando ? "Salvando…" : "Adicionar à chamada"}
        </Botao>
      </form>
    </Folha>
  );
}
