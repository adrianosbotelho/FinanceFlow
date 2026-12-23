// Pede a confirmação do dono do Mac com a tela do próprio macOS: Touch ID, Apple Watch ou senha.
// O promptTouchID() do Electron é voltado ao Touch ID; a política .deviceOwnerAuthentication aceita os três.
//
// Saída (exit code), lida por unlock.js:
//   0 = liberado, 1 = cancelado, 2 = nenhuma forma de autenticação disponível, 3 = falhou
// Com --check, só informa se a autenticação está disponível, sem mostrar nada (0 ou 2).
import Foundation
import LocalAuthentication

func finish(_ code: Int32, _ message: String = "") -> Never {
  if !message.isEmpty { FileHandle.standardError.write(Data((message + "\n").utf8)) }
  exit(code)
}

let context = LAContext()
var availabilityError: NSError?
guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &availabilityError) else {
  finish(2, availabilityError?.localizedDescription ?? "Autenticação indisponível.")
}
if CommandLine.arguments.contains("--check") { finish(0) }

// O macOS completa a frase: "<app> está tentando …".
context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "abrir o FinanceFlow") { success, error in
  if success { finish(0) }
  switch (error as? LAError)?.code {
  case .userCancel, .appCancel, .systemCancel:
    finish(1)
  case .passcodeNotSet:
    finish(2, error?.localizedDescription ?? "")
  default:
    finish(3, error?.localizedDescription ?? "Falha na autenticação.")
  }
}
dispatchMain()
