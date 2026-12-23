import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cancelUnlock, interpretUnlockResult, requestUnlock } from "../macos-app/unlock";

function fakeHelper(script: string): string {
  const path = join(mkdtempSync(join(tmpdir(), "ff-unlock-")), "helper");
  writeFileSync(path, `#!/bin/sh\n${script}\n`);
  chmodSync(path, 0o755);
  return path;
}

describe("trava de abertura do app macOS", () => {
  it("só o exit code 0 libera", () => {
    expect(interpretUnlockResult(0).status).toBe("ok");
    expect(interpretUnlockResult(1).status).toBe("cancelled");
    expect(interpretUnlockResult(2).status).toBe("unavailable");
    for (const code of [3, 127, null, undefined, "ENOENT"]) {
      expect(interpretUnlockResult(code).status).toBe("failed");
    }
  });

  it("lê a resposta do helper", async () => {
    expect((await requestUnlock(fakeHelper("exit 0"))).status).toBe("ok");
    expect((await requestUnlock(fakeHelper("exit 1"))).status).toBe("cancelled");
    expect(await requestUnlock(fakeHelper("echo 'sem senha' >&2; exit 2"))).toEqual({
      status: "unavailable",
      message: "sem senha",
    });
  });

  it("continua bloqueado sem o helper ou se ele for encerrado", async () => {
    expect((await requestUnlock("/caminho/inexistente")).status).toBe("failed");
    const result = requestUnlock(fakeHelper("exec sleep 30"));
    cancelUnlock();
    expect((await result).status).toBe("failed");
  });
});
