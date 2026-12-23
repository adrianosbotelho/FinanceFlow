import "server-only";
// Chaves de acesso (tabela passkeys): login com Face ID. O banco guarda só a parte pública; a privada
// fica no aparelho (app Senhas do iPhone). Remover uma chave aqui impede novos logins com ela.
import { NextRequest, NextResponse } from "next/server";
import type { AuthenticatorTransportFuture } from "@simplewebauthn/server";
import { getSupabaseServerClient } from "@/lib/supabase";
import {
  PASSKEY_CHALLENGE_COOKIE,
  PASSKEY_CHALLENGE_MAX_AGE_SECONDS,
  PasskeyPurpose,
  createChallengeToken,
  readChallengeToken,
} from "@/lib/passkey-challenge";

export interface Passkey {
  id: string;
  public_key: string;
  counter: number;
  transports: AuthenticatorTransportFuture[];
}

export interface PasskeySummary {
  id: string;
  label: string;
  created_at: string;
  last_used_at: string | null;
}

/** Endereço do app nesta requisição: a chave é ligada ao domínio (rpID) e só funciona nele. */
export function relyingParty(req: NextRequest): { rpID: string; origin: string } {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host;
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  const url = new URL(`${proto}://${host}`);
  return { rpID: url.hostname, origin: url.origin };
}

function challengeCookie(value: string, maxAge: number) {
  return {
    name: PASSKEY_CHALLENGE_COOKIE,
    value,
    path: "/api",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    maxAge,
  };
}

export function setChallenge(res: NextResponse, purpose: PasskeyPurpose, challenge: string): void {
  const token = createChallengeToken(purpose, challenge, process.env.AUTH_SESSION_SECRET ?? "", Date.now());
  res.cookies.set(challengeCookie(token, PASSKEY_CHALLENGE_MAX_AGE_SECONDS));
}

export function clearChallenge(res: NextResponse): void {
  res.cookies.set(challengeCookie("", 0));
}

export function readChallenge(req: NextRequest, purpose: PasskeyPurpose): string | null {
  return readChallengeToken(
    purpose,
    req.cookies.get(PASSKEY_CHALLENGE_COOKIE)?.value,
    process.env.AUTH_SESSION_SECRET ?? "",
    Date.now(),
  );
}

export async function listPasskeys(): Promise<PasskeySummary[]> {
  const { data, error } = await getSupabaseServerClient()
    .from("passkeys")
    .select("id,label,created_at,last_used_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as PasskeySummary[];
}

export async function findActivePasskey(id: string): Promise<Passkey | null> {
  const { data, error } = await getSupabaseServerClient()
    .from("passkeys")
    .select("id,public_key,counter,transports")
    .eq("id", id)
    .is("revoked_at", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? ({ ...data, counter: Number(data.counter) } as Passkey) : null;
}

export async function savePasskey(passkey: Passkey & { label: string }): Promise<void> {
  const { error } = await getSupabaseServerClient().from("passkeys").insert({
    id: passkey.id,
    public_key: passkey.public_key,
    counter: passkey.counter,
    transports: passkey.transports,
    label: passkey.label,
  });
  if (error) throw new Error(error.message);
}

export async function markPasskeyUsed(id: string, counter: number): Promise<void> {
  const { error } = await getSupabaseServerClient()
    .from("passkeys")
    .update({ counter, last_used_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function revokePasskey(id: string): Promise<void> {
  const { error } = await getSupabaseServerClient()
    .from("passkeys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}
