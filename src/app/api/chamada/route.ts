import { z } from "zod";
import { contextoOuNulo } from "@/lib/auth/sessao";
import { ErroDeNegocio } from "@/server/contexto";
import {
  acessoDoContexto,
  acessoPorLink,
  adicionarVisitante,
  estadoDaChamada,
  fecharChamada,
  marcarPresenca,
  type AcessoChamada,
} from "@/server/encontros";

/**
 * Uma única rota para a tela da chamada (logado ou pelo link sem conta).
 * Cada toque chega aqui separado; a fila offline do navegador reenvia o que não foi.
 */
const corpo = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("estado"), encontroId: z.string().uuid(), token: z.string().optional() }),
  z.object({ acao: z.literal("marcar"), encontroId: z.string().uuid(), pessoaId: z.string().uuid(), presente: z.boolean(), token: z.string().optional() }),
  z.object({
    acao: z.literal("visitante"),
    encontroId: z.string().uuid(),
    nome: z.string().max(120),
    whatsapp: z.string().max(40).optional(),
    veioCom: z.string().max(120).optional(),
    token: z.string().optional(),
  }),
  z.object({ acao: z.literal("fechar"), encontroId: z.string().uuid(), token: z.string().optional() }),
]);

async function resolverAcesso(token?: string): Promise<AcessoChamada | null> {
  if (token) return acessoPorLink(token);
  const sessao = await contextoOuNulo();
  return sessao ? acessoDoContexto(sessao.ctx) : null;
}

export async function POST(req: Request) {
  const dados = corpo.safeParse(await req.json().catch(() => null));
  if (!dados.success) return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  try {
    const acesso = await resolverAcesso(dados.data.token);
    if (!acesso) return Response.json({ erro: "Este link não vale mais ou sua sessão expirou." }, { status: 401 });
    const d = dados.data;
    switch (d.acao) {
      case "estado":
        return Response.json(await estadoDaChamada(acesso, d.encontroId));
      case "marcar":
        await marcarPresenca(acesso, d.encontroId, d.pessoaId, d.presente);
        return Response.json({ ok: true });
      case "visitante": {
        const v = await adicionarVisitante(acesso, d.encontroId, d);
        return Response.json({ ok: true, visitante: v });
      }
      case "fechar":
        await fecharChamada(acesso, d.encontroId);
        return Response.json({ ok: true });
    }
  } catch (e) {
    if (e instanceof ErroDeNegocio) {
      const status = e.codigo === "sem_permissao" ? 403 : e.codigo === "nao_encontrado" ? 404 : 400;
      return Response.json({ erro: e.message }, { status });
    }
    console.error("[chamada]", e);
    return Response.json({ erro: "Algo deu errado. Tente de novo." }, { status: 500 });
  }
}
