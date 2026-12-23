// Trava de abertura do app: chama o helper em Swift e interpreta a resposta.
// Só o exit code 0 libera; qualquer outra situação mantém o app fechado.
const { execFile } = require("child_process");
const fs = require("fs");

let pending = null;

function interpretUnlockResult(code, detail = "") {
  const message = String(detail).trim();
  if (code === 0) return { status: "ok", message: "" };
  if (code === 1) return { status: "cancelled", message: "" };
  if (code === 2) {
    return {
      status: "unavailable",
      message: message || "Este Mac não tem senha, Touch ID nem Apple Watch configurados.",
    };
  }
  return { status: "failed", message: message || "Não foi possível confirmar sua identidade." };
}

function requestUnlock(helperPath) {
  if (!fs.existsSync(helperPath)) {
    return Promise.resolve({
      status: "failed",
      message: "O componente de desbloqueio não foi encontrado. Recompile o app com npm run app:rebuild.",
    });
  }
  return new Promise((resolve) => {
    pending = execFile(helperPath, [], (err, _stdout, stderr) => {
      pending = null;
      // Encerrado por sinal ou sem iniciar: err.code não é número, e o resultado é "failed".
      resolve(interpretUnlockResult(err ? err.code : 0, stderr));
    });
  });
}

/** Fecha o pedido do macOS se o app for encerrado enquanto ele está na tela. */
function cancelUnlock() {
  if (pending) pending.kill();
}

module.exports = { requestUnlock, cancelUnlock, interpretUnlockResult };
