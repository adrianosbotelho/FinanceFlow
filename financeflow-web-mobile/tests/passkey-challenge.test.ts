import { describe, expect, it } from "vitest";
import {
  PASSKEY_CHALLENGE_MAX_AGE_SECONDS,
  createChallengeToken,
  readChallengeToken,
} from "@/lib/passkey-challenge";

// Chave fictícia, só para assinar tokens dentro do teste (não é credencial).
const KEY = "a".repeat(32);
const CHALLENGE = "desafio_ficticio-123";
const NOW = Date.UTC(2030, 0, 1);

describe("passkey-challenge", () => {
  it("token válido devolve o desafio", () => {
    expect(readChallengeToken("login", createChallengeToken("login", CHALLENGE, KEY, NOW), KEY, NOW)).toBe(CHALLENGE);
  });

  it("desafio de cadastro não serve para login, nem o contrário", () => {
    expect(readChallengeToken("login", createChallengeToken("register", CHALLENGE, KEY, NOW), KEY, NOW)).toBeNull();
    expect(readChallengeToken("register", createChallengeToken("login", CHALLENGE, KEY, NOW), KEY, NOW)).toBeNull();
  });

  it("recusa token vencido, adulterado, de outro segredo ou sem segredo", () => {
    const token = createChallengeToken("login", CHALLENGE, KEY, NOW);
    const [, exp, sig] = token.split(".");
    expect(readChallengeToken("login", token, KEY, NOW + PASSKEY_CHALLENGE_MAX_AGE_SECONDS * 1000)).toBeNull();
    expect(readChallengeToken("login", token, "b".repeat(32), NOW)).toBeNull();
    expect(readChallengeToken("login", token, "", NOW)).toBeNull();
    expect(readChallengeToken("login", `outro.${exp}.${sig}`, KEY, NOW)).toBeNull();
    expect(readChallengeToken("login", `${CHALLENGE}.${Number(exp) + 60}.${sig}`, KEY, NOW)).toBeNull();
    expect(readChallengeToken("login", "lixo", KEY, NOW)).toBeNull();
    expect(readChallengeToken("login", undefined, KEY, NOW)).toBeNull();
  });
});
