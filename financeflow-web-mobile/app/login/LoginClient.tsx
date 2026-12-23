"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { WebAuthnError } from "@simplewebauthn/browser";
import {
  activatePasskey,
  devicePasskeyId,
  dismissPasskeyOffer,
  loginWithPasskey,
  passkeyAvailable,
  passkeyErrorMessage,
  passkeyName,
  passkeyOfferDismissed,
} from "@/lib/passkey-client";

// checking: antes de ler a preferência do aparelho (evita piscar o formulário);
// passkey: chave já usada aqui, senha recolhida; password: formulário; offer: logado, oferece ativar.
type Mode = "checking" | "passkey" | "password" | "offer";

const PRIMARY_BUTTON =
  "w-full rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-700";
const SECONDARY_BUTTON =
  "w-full rounded-md border border-slate-600 px-4 py-2.5 text-sm font-semibold hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50";

export function LoginClient({ nextPath }: { nextPath: string }) {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Nome do botão da chave de acesso ("Face ID" no iPhone); null = aparelho sem suporte.
  const [mode, setMode] = useState<Mode>("checking");
  const [passkeyLabel, setPasskeyLabel] = useState<string | null>(null);

  useEffect(() => {
    if (devicePasskeyId()) {
      setPasskeyLabel(passkeyName());
      setMode("passkey");
      return;
    }
    setMode("password");
    passkeyAvailable().then((ok) => setPasskeyLabel(ok ? passkeyName() : null));
  }, []);

  function enter() {
    router.replace(nextPath);
    router.refresh();
  }

  async function handlePasskey() {
    setLoading(true);
    setError(null);
    try {
      await loginWithPasskey();
      enter();
    } catch (err) {
      const message = passkeyErrorMessage(err);
      setError(message);
      // Cancelar mantém a tela; uma falha de verdade já abre o caminho da senha.
      if (message) setMode("password");
    } finally {
      setLoading(false);
    }
  }

  async function handleActivate() {
    setLoading(true);
    setError(null);
    try {
      await activatePasskey();
      enter();
    } catch (err) {
      if (err instanceof WebAuthnError && err.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
        enter();
        return;
      }
      setError(passkeyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(needsCode ? { email, password, code } : { email, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        if (body?.requiresCode) {
          // Aparelho novo: pede o código do app autenticador sem perder e-mail e senha.
          setNeedsCode(true);
          setCode("");
        }
        throw new Error(body?.error ?? `HTTP ${res.status}`);
      }
      if (passkeyLabel && !devicePasskeyId() && !passkeyOfferDismissed()) {
        setPassword("");
        setMode("offer");
        return;
      }
      enter();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao autenticar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md pt-6">
      <section className="card space-y-4">
        <header>
          <h1 className="text-xl font-bold text-slate-100">FinanceFlow</h1>
          <p className="text-sm text-slate-400">Login single-user para acesso ao painel web/mobile.</p>
        </header>

        {mode === "passkey" ? (
          <div className="space-y-3">
            <button type="button" onClick={handlePasskey} disabled={loading} className={PRIMARY_BUTTON}>
              {loading ? "Aguardando confirmação…" : `Entrar com ${passkeyLabel}`}
            </button>
            <button
              type="button"
              onClick={() => setMode("password")}
              disabled={loading}
              className="w-full py-2 text-sm text-slate-400 underline underline-offset-4 disabled:opacity-50"
            >
              Usar e-mail e senha
            </button>
          </div>
        ) : null}

        {mode === "offer" ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-300">
              Você entrou. Quer ativar {passkeyLabel} neste aparelho para não digitar a senha da próxima vez?
            </p>
            <button type="button" onClick={handleActivate} disabled={loading} className={PRIMARY_BUTTON}>
              {loading ? "Aguardando confirmação…" : `Ativar ${passkeyLabel}`}
            </button>
            <button
              type="button"
              onClick={() => {
                dismissPasskeyOffer();
                enter();
              }}
              disabled={loading}
              className={SECONDARY_BUTTON}
            >
              Agora não
            </button>
            <p className="text-center text-[11px] text-slate-500">
              Dá para ativar depois em Health → Face ID e aparelhos confiáveis.
            </p>
            {error ? <p className="text-xs text-rose-300">{error}</p> : null}
          </div>
        ) : null}

        {mode === "password" ? (
          <form className="space-y-3" onSubmit={handleSubmit}>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-base"
                autoComplete="username"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Senha</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-base"
                autoComplete="current-password"
              />
            </div>
            {needsCode ? (
              <div>
                <label className="mb-1 block text-xs text-slate-400">Código de verificação</label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  required
                  autoFocus
                  className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-center text-lg tracking-[0.4em]"
                  autoComplete="one-time-code"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  6 dígitos do app autenticador. Depois disso, este aparelho fica confiável por 180 dias.
                </p>
              </div>
            ) : null}
            {error ? <p className="text-xs text-rose-300">{error}</p> : null}
            <button
              type="submit"
              disabled={loading}
              className={PRIMARY_BUTTON}
            >
              {loading ? "Entrando..." : needsCode ? "Verificar e entrar" : "Entrar"}
            </button>
            {passkeyLabel ? (
              <button type="button" onClick={handlePasskey} disabled={loading} className={SECONDARY_BUTTON}>
                Entrar com {passkeyLabel}
              </button>
            ) : null}
          </form>
        ) : null}
      </section>
    </div>
  );
}
