// Desafio da chave de acesso (WebAuthn): o servidor sorteia um valor, o aparelho assina, e o servidor
// confere. Entre as duas chamadas, o desafio fica num cookie assinado, curto e só do servidor.
// Funções puras; a finalidade impede usar no login um desafio criado para o cadastro (e vice-versa).
import { createHmac, timingSafeEqual } from "node:crypto";

export const PASSKEY_CHALLENGE_COOKIE = "ff_passkey_challenge";
export const PASSKEY_CHALLENGE_MAX_AGE_SECONDS = 5 * 60;

export type PasskeyPurpose = "login" | "register";

function signature(purpose: PasskeyPurpose, challenge: string, exp: number, secret: string): string {
  return createHmac("sha256", `${secret}:passkey-challenge`)
    .update(`${purpose}.${challenge}.${exp}`)
    .digest("base64url");
}

export function createChallengeToken(
  purpose: PasskeyPurpose,
  challenge: string,
  secret: string,
  nowMs: number,
): string {
  const exp = Math.floor(nowMs / 1000) + PASSKEY_CHALLENGE_MAX_AGE_SECONDS;
  return `${challenge}.${exp}.${signature(purpose, challenge, exp, secret)}`;
}

/** Devolve o desafio se o token for desta finalidade, tiver assinatura válida e não estiver vencido. */
export function readChallengeToken(
  purpose: PasskeyPurpose,
  token: string | null | undefined,
  secret: string,
  nowMs: number,
): string | null {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [challenge, expRaw, sig] = parts;
  const exp = Number(expRaw);
  if (!challenge || !Number.isInteger(exp)) return null;
  const expected = Buffer.from(signature(purpose, challenge, exp, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (exp <= Math.floor(nowMs / 1000)) return null;
  return challenge;
}
