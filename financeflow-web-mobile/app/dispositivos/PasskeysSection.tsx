"use client";

// Login com Face ID: ativa uma chave de acesso neste aparelho e lista/remove as ativas.
import { useCallback, useEffect, useState } from "react";
import { PublicKeyCredentialCreationOptionsJSON, startRegistration } from "@simplewebauthn/browser";
import { passkeyAvailable, passkeyErrorMessage, passkeyName, postJson } from "@/lib/passkey-client";

type Passkey = { id: string; label: string; created_at: string; last_used_at: string | null };

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export function PasskeysSection() {
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [name, setName] = useState("chave de acesso");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/passkeys", { cache: "no-store" });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error ?? "Falha ao carregar.");
      setPasskeys(body.passkeys);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    setName(passkeyName());
    passkeyAvailable().then(setAvailable);
    load();
  }, [load]);

  async function activate() {
    setBusy("new");
    setError(null);
    setNotice(null);
    try {
      const optionsJSON = await postJson<PublicKeyCredentialCreationOptionsJSON>("/api/passkeys/options");
      await postJson("/api/passkeys", await startRegistration({ optionsJSON }));
      setNotice(`Pronto! No próximo login, toque em "Entrar com ${name}".`);
      await load();
    } catch (err) {
      setError(passkeyErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function remove(passkey: Passkey) {
    if (!window.confirm(`Remover a chave de acesso "${passkey.label}"? O login com ela deixa de funcionar.`)) return;
    setBusy(passkey.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/passkeys?id=${encodeURIComponent(passkey.id)}`, { method: "DELETE" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error ?? "Falha ao remover.");
      setNotice("Chave removida. Se quiser, apague-a também no app Senhas do aparelho.");
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-100">Entrar com {name}</h2>
        <p className="text-sm text-slate-400">
          Ative uma chave de acesso para entrar sem digitar senha nem código. O login com e-mail e senha continua
          funcionando como reserva.
        </p>
      </div>

      {(passkeys ?? []).map((passkey) => (
        <article key={passkey.id} className="card flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-slate-100">{passkey.label}</p>
            <p className="text-xs text-slate-400">
              {passkey.last_used_at ? `Último uso: ${formatDateTime(passkey.last_used_at)}` : "Ainda não usada"}
            </p>
            <p className="text-[11px] text-slate-500">Ativa desde {formatDateTime(passkey.created_at)}</p>
          </div>
          <button
            type="button"
            onClick={() => remove(passkey)}
            disabled={busy !== null}
            className="shrink-0 rounded-md border border-rose-500/60 px-3 py-1.5 text-xs font-semibold text-rose-300 disabled:opacity-40"
          >
            {busy === passkey.id ? "Removendo…" : "Remover"}
          </button>
        </article>
      ))}

      {available === false ? (
        <p className="card text-sm text-slate-400">Este aparelho ou navegador não oferece chave de acesso.</p>
      ) : null}
      {available && passkeys ? (
        <button
          type="button"
          onClick={activate}
          disabled={busy !== null}
          className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-700"
        >
          {busy === "new" ? "Aguardando confirmação…" : `Ativar ${name} neste aparelho`}
        </button>
      ) : null}
      {notice ? <p className="text-sm text-emerald-300">{notice}</p> : null}
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
    </section>
  );
}
