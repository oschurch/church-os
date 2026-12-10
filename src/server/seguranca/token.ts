import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Gera um token longo e aleatório para links (convite, chamada). Só o hash vai para o banco. */
export function gerarToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function mesmoHash(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}
