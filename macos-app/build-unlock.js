// Compila unlock/main.swift (confirmação por Touch ID, Apple Watch ou senha do Mac).
// Chamado por build-standalone.js; precisa das Command Line Tools (xcode-select --install).
const { spawnSync } = require("child_process");
const path = require("path");
const fs = require("fs");

function buildUnlockHelper() {
  if (process.platform !== "darwin") {
    console.log("Unlock helper: fora do macOS, etapa ignorada.");
    return;
  }
  const dir = path.join(__dirname, "unlock");
  const outDir = path.join(dir, "build");
  const out = path.join(outDir, "FinanceFlowUnlock");
  fs.mkdirSync(outDir, { recursive: true });
  const arch = process.arch === "arm64" ? "arm64" : "x86_64";
  const result = spawnSync(
    "xcrun",
    [
      "swiftc",
      "-O",
      "-target",
      `${arch}-apple-macos11.0`,
      path.join(dir, "main.swift"),
      "-o",
      out,
      // Info.plist embutido: é o nome que aparece no pedido do macOS.
      "-Xlinker", "-sectcreate",
      "-Xlinker", "__TEXT",
      "-Xlinker", "__info_plist",
      "-Xlinker", path.join(dir, "Info.plist"),
    ],
    { stdio: "inherit" }
  );
  if (result.status !== 0) {
    console.error("Falha ao compilar o unlock helper. Instale as ferramentas com: xcode-select --install");
    process.exit(result.status || 1);
  }
  console.log("Unlock helper pronto.");
}

module.exports = { buildUnlockHelper };

if (require.main === module) buildUnlockHelper();
