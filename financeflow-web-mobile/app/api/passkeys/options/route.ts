import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { rejectUntrustedOrigin } from "@/lib/origin-guard";
import { listPasskeys, relyingParty, setChallenge } from "@/lib/passkeys";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// POST: desafio para cadastrar uma chave de acesso. Exige sessão (middleware).
export async function POST(req: NextRequest) {
  const originError = rejectUntrustedOrigin(req);
  if (originError) return originError;
  try {
    const email = (process.env.AUTH_LOGIN_EMAIL ?? "").trim().toLowerCase();
    const existing = await listPasskeys();
    const options = await generateRegistrationOptions({
      rpName: "FinanceFlow",
      rpID: relyingParty(req).rpID,
      userName: email,
      userDisplayName: "FinanceFlow",
      // Id fixo do usuário único: recadastrar substitui a chave antiga no app Senhas em vez de duplicar.
      userID: new Uint8Array(createHash("sha256").update(`financeflow:${email}`).digest()),
      attestationType: "none",
      excludeCredentials: existing.map(({ id }) => ({ id })),
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "required",
        userVerification: "required",
      },
    });
    const res = NextResponse.json(options, { headers: { "Cache-Control": "no-store" } });
    setChallenge(res, "register", options.challenge);
    return res;
  } catch (err) {
    console.error("[FinanceFlow mobile] Falha ao iniciar cadastro de chave de acesso.", err);
    return NextResponse.json({ error: "Não foi possível iniciar a ativação." }, { status: 500 });
  }
}
