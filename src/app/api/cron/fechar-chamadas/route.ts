import { fecharChamadasVencidas } from "@/server/encontros";

/**
 * Rotina da Vercel (vercel.json): toda segunda ao meio-dia (horário de Brasília).
 * Fecha chamadas antigas que ficaram abertas; as que ninguém marcou viram "não feita".
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return new Response("Não autorizado", { status: 401 });
  }
  const resultado = await fecharChamadasVencidas();
  console.log("[cron] fechar-chamadas", resultado);
  return Response.json(resultado);
}
