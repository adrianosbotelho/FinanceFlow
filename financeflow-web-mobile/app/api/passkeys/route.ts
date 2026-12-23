import { NextRequest, NextResponse } from "next/server";
import { RegistrationResponseJSON, verifyRegistrationResponse } from "@simplewebauthn/server";
import { describeDevice } from "@/lib/device-token";
import { rejectUntrustedOrigin } from "@/lib/origin-guard";
import { clearChallenge, listPasskeys, readChallenge, relyingParty, revokePasskey, savePasskey } from "@/lib/passkeys";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Todas as operações exigem sessão (middleware).

// GET: chaves de acesso ativas (sem a chave pública).
export async function GET() {
  try {
    return NextResponse.json({ passkeys: await listPasskeys() }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[FinanceFlow mobile] Falha ao listar chaves de acesso.", err);
    return NextResponse.json({ error: "Não foi possível carregar as chaves de acesso." }, { status: 500 });
  }
}

function fail(error: string, status: number): NextResponse {
  const res = NextResponse.json({ error }, { status });
  clearChallenge(res);
  return res;
}

// POST: confere e grava a chave criada pelo aparelho.
export async function POST(req: NextRequest) {
  const originError = rejectUntrustedOrigin(req);
  if (originError) return originError;

  const challenge = readChallenge(req, "register");
  if (!challenge) return fail("O pedido expirou. Tente novamente.", 400);
  const body = (await req.json().catch(() => null)) as RegistrationResponseJSON | null;
  if (!body || typeof body.id !== "string" || !body.response) return fail("Resposta inválida.", 400);

  const { rpID, origin } = relyingParty(req);
  let credential;
  try {
    const result = await verifyRegistrationResponse({
      response: body,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
    if (!result.verified) return fail("Não foi possível confirmar a chave de acesso.", 400);
    credential = result.registrationInfo.credential;
  } catch (err) {
    console.warn("[FinanceFlow mobile] Cadastro de chave de acesso recusado.", err);
    return fail("Não foi possível confirmar a chave de acesso.", 400);
  }

  try {
    await savePasskey({
      id: credential.id,
      public_key: Buffer.from(credential.publicKey).toString("base64url"),
      counter: credential.counter,
      transports: credential.transports ?? [],
      label: describeDevice(req.headers.get("user-agent")),
    });
  } catch (err) {
    console.error("[FinanceFlow mobile] Falha ao gravar chave de acesso.", err);
    return fail("Não foi possível salvar a chave de acesso.", 500);
  }
  const res = NextResponse.json({ ok: true }, { status: 201 });
  clearChallenge(res);
  return res;
}

// DELETE ?id=: desativa a chave (o próximo login com ela é recusado).
export async function DELETE(req: NextRequest) {
  const originError = rejectUntrustedOrigin(req);
  if (originError) return originError;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[A-Za-z0-9_-]{16,1400}$/.test(id)) {
    return NextResponse.json({ error: "Chave de acesso inválida." }, { status: 400 });
  }
  try {
    await revokePasskey(id);
  } catch (err) {
    console.error("[FinanceFlow mobile] Falha ao remover chave de acesso.", err);
    return NextResponse.json({ error: "Não foi possível remover a chave de acesso." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
