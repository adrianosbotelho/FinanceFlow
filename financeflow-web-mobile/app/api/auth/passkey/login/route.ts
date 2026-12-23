import { NextRequest, NextResponse } from "next/server";
import { AuthenticationResponseJSON, verifyAuthenticationResponse } from "@simplewebauthn/server";
import { AUTH_COOKIE_NAME, AUTH_SESSION_MAX_AGE_SECONDS, createAuthSessionToken } from "@/lib/auth-session";
import { rejectUntrustedOrigin } from "@/lib/origin-guard";
import { clearChallenge, findActivePasskey, markPasskeyUsed, readChallenge, relyingParty } from "@/lib/passkeys";
import { isSingleUserAuthConfigured } from "@/lib/single-user-auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function fail(error: string, status: number): NextResponse {
  const res = NextResponse.json({ error }, { status });
  clearChallenge(res);
  return res;
}

// POST: confere a assinatura do aparelho e abre a sessão. Dispensa senha e código: a chave comprova o
// aparelho, e a verificação do usuário (Face ID) é obrigatória.
export async function POST(req: NextRequest) {
  const originError = rejectUntrustedOrigin(req);
  if (originError) return originError;
  if (!isSingleUserAuthConfigured()) return fail("Autenticação não configurada.", 500);

  const challenge = readChallenge(req, "login");
  if (!challenge) return fail("O pedido expirou. Tente novamente.", 400);

  const body = (await req.json().catch(() => null)) as AuthenticationResponseJSON | null;
  if (!body || typeof body.id !== "string" || !body.response) return fail("Resposta inválida.", 400);

  let passkey;
  try {
    passkey = await findActivePasskey(body.id);
  } catch (err) {
    console.error("[FinanceFlow mobile] Falha ao consultar chave de acesso.", err);
    return fail("Não foi possível entrar com a chave de acesso. Use e-mail e senha.", 500);
  }
  if (!passkey) return fail("Esta chave não está ativa. Entre com e-mail e senha.", 401);

  const { rpID, origin } = relyingParty(req);
  let newCounter: number;
  try {
    const result = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: passkey.id,
        publicKey: new Uint8Array(Buffer.from(passkey.public_key, "base64url")),
        counter: passkey.counter,
        transports: passkey.transports,
      },
    });
    if (!result.verified) return fail("Não foi possível confirmar a chave de acesso.", 401);
    newCounter = result.authenticationInfo.newCounter;
  } catch (err) {
    console.warn("[FinanceFlow mobile] Chave de acesso recusada.", err);
    return fail("Não foi possível confirmar a chave de acesso.", 401);
  }

  await markPasskeyUsed(passkey.id, newCounter).catch((err) =>
    console.warn("[FinanceFlow mobile] Falha ao registrar uso da chave de acesso.", err),
  );

  const token = await createAuthSessionToken((process.env.AUTH_LOGIN_EMAIL ?? "").trim().toLowerCase());
  const res = NextResponse.json({ ok: true });
  clearChallenge(res);
  res.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: token,
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: AUTH_SESSION_MAX_AGE_SECONDS,
  });
  return res;
}
