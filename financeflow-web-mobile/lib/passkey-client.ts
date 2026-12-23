// Chave de acesso no navegador: disponibilidade, nome amigável e mensagens de erro em pt-BR.
import { WebAuthnError, browserSupportsWebAuthn, platformAuthenticatorIsAvailable } from "@simplewebauthn/browser";

/** Nome do que o aparelho usa: "Face ID" só no iPhone; nos demais, o termo geral. */
export function passkeyName(): string {
  return /iPhone/.test(navigator.userAgent) ? "Face ID" : "chave de acesso";
}

export async function passkeyAvailable(): Promise<boolean> {
  try {
    return browserSupportsWebAuthn() && (await platformAuthenticatorIsAvailable());
  } catch {
    return false;
  }
}

/** Mensagem para o usuário, ou null quando ele mesmo cancelou. */
export function passkeyErrorMessage(err: unknown): string | null {
  const name = err instanceof Error ? err.name : "";
  if (err instanceof WebAuthnError && err.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
    return "Já existe uma chave de acesso ativa neste aparelho.";
  }
  if (name === "NotAllowedError" || name === "AbortError") return null;
  if (err instanceof WebAuthnError || err instanceof DOMException) {
    return "O aparelho não conseguiu usar a chave de acesso.";
  }
  return err instanceof Error ? err.message : "Falha ao usar a chave de acesso.";
}

export async function postJson<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
  return data as T;
}
