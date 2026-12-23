// Chave de acesso no navegador: disponibilidade, nome amigável e mensagens de erro em pt-BR.
import {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  WebAuthnError,
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";

// Preferência deste aparelho (localStorage), só para a tela de login decidir o que mostrar primeiro:
// id da chave usada aqui, ou a dispensa da oferta de ativação. Não dá acesso a nada.
const DEVICE_PASSKEY_KEY = "ff_passkey_id";
const OFFER_DISMISSED_KEY = "ff_passkey_offer_dismissed";

function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Sem armazenamento local: o login continua mostrando e-mail e senha primeiro.
  }
}

export const devicePasskeyId = () => readLocal(DEVICE_PASSKEY_KEY);
export const forgetDevicePasskey = () => writeLocal(DEVICE_PASSKEY_KEY, null);
export const passkeyOfferDismissed = () => readLocal(OFFER_DISMISSED_KEY) !== null;
export const dismissPasskeyOffer = () => writeLocal(OFFER_DISMISSED_KEY, "1");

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

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function postJson<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new RequestError(data?.error ?? `HTTP ${res.status}`, res.status);
  return data as T;
}

/** Cria a chave neste aparelho (exige sessão aberta) e passa a oferecê-la primeiro no login. */
export async function activatePasskey(): Promise<void> {
  try {
    const optionsJSON = await postJson<PublicKeyCredentialCreationOptionsJSON>("/api/passkeys/options");
    const response = await startRegistration({ optionsJSON });
    await postJson("/api/passkeys", response);
    writeLocal(DEVICE_PASSKEY_KEY, response.id);
  } catch (err) {
    // O aparelho já tem uma chave ativa (o id não é informado): basta passar a oferecê-la.
    if (err instanceof WebAuthnError && err.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
      writeLocal(DEVICE_PASSKEY_KEY, "existing");
    }
    throw err;
  }
}

/** Entra com a chave de acesso. Se o servidor a recusar, o login volta a mostrar a senha primeiro. */
export async function loginWithPasskey(): Promise<void> {
  const optionsJSON = await postJson<PublicKeyCredentialRequestOptionsJSON>("/api/auth/passkey/options");
  const response = await startAuthentication({ optionsJSON });
  try {
    await postJson("/api/auth/passkey/login", response);
  } catch (err) {
    if (err instanceof RequestError && err.status === 401) forgetDevicePasskey();
    throw err;
  }
  writeLocal(DEVICE_PASSKEY_KEY, response.id);
}
