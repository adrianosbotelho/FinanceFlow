import { NextRequest, NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { rejectUntrustedOrigin } from "@/lib/origin-guard";
import { relyingParty, setChallenge } from "@/lib/passkeys";
import { isSingleUserAuthConfigured } from "@/lib/single-user-auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// POST: desafio para entrar com a chave de acesso. Não informa se existe alguma chave cadastrada.
export async function POST(req: NextRequest) {
  const originError = rejectUntrustedOrigin(req);
  if (originError) return originError;
  if (!isSingleUserAuthConfigured()) {
    return NextResponse.json({ error: "Autenticação não configurada." }, { status: 500 });
  }
  const options = await generateAuthenticationOptions({
    rpID: relyingParty(req).rpID,
    userVerification: "required",
  });
  const res = NextResponse.json(options, { headers: { "Cache-Control": "no-store" } });
  setChallenge(res, "login", options.challenge);
  return res;
}
