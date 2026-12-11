"use server";

import { revalidatePath } from "next/cache";
import { exigirIgreja } from "@/lib/auth/sessao";
import { registrarContato } from "@/server/faltas";

/** "Já falei" (ou desfazer). Recebe um ou mais ids (família inteira). */
export async function marcarContato(pessoaIds: string[], feito: boolean) {
  const { ctx } = await exigirIgreja();
  await registrarContato(ctx, pessoaIds, feito);
  revalidatePath("/faltas");
  revalidatePath("/inicio");
}
