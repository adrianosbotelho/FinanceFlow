# FinanceFlow — app macOS (Electron)

Wrapper Electron para rodar o FinanceFlow (Next.js) como aplicativo nativo no macOS.

O build usa ícone nativo configurado em `assets/FinanceFlow.icns`.

## Pré-requisitos

- Node.js instalado (para rodar o servidor Next.js empacotado).
- Na raiz do repositório: dependências instaladas (`npm install`) e variáveis de ambiente configuradas (`.env.local` com Supabase). O build do Next usa essas variáveis; o app empacotado pode ler um `.env` junto ao `.app` ou usar as variáveis do sistema (documente para o usuário final).

## Desenvolvimento (Next em modo dev + janela Electron)

Na pasta **macos-app**:

```bash
npm install
npm run dev
```

Isso sobe o servidor de desenvolvimento Next.js na raiz do projeto e abre uma janela Electron em `http://localhost:3000`.

> Observação: no modo `dev`, o script espera o Next subir na porta `3000` (comportamento padrão do `npm run dev` da raiz).

## Gerar o .app (build standalone + Electron)

1. Na **raiz** do projeto, configure o Supabase em `.env.local` e instale dependências:

   ```bash
   npm install
   npm run build
   ```

2. Na pasta **macos-app**:

   ```bash
   npm install
   npm run build
   ```

O script `build` faz:

- Chama o build Next.js na raiz (se ainda não tiver feito) e gera `.next/standalone`.
- Copia `.next/static` e `public` para dentro do standalone.
- Copia o standalone para `macos-app/standalone`.
- Roda o electron-builder e gera o `.app` (e opcionalmente `.dmg` / `.zip`) em `macos-app/dist/`.

O executável fica em algo como: `macos-app/dist/FinanceFlow.app`.

## Rodar o .app sem empacotar de novo

Se você já fez o build na raiz e só quer abrir a janela Electron usando o standalone local (sem gerar o instalador):

```bash
cd macos-app
npm start
```

O `main.js` usa o standalone em `../.next/standalone` (com `server.js`). Certifique-se de que na raiz já rodou `npm run build` e que existe `.next/standalone/server.js`.

## Variáveis de ambiente no app empacotado

O processo do servidor Next.js (spawnado pelo Electron) herda o ambiente. Para o usuário final, você pode:

- Colocar um `.env` ou `.env.local` no mesmo diretório do `FinanceFlow.app`, ou
- Documentar que é preciso definir `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (por exemplo no perfil do shell ou em um script que abre o app).

O app usa porta fixa **3000**; não é necessário definir `NEXT_PUBLIC_BASE_URL` para o front (requisições são para a mesma origem).

## Startup robusto (porta, timeout e env)

- O app tenta iniciar na porta preferida `3000`. Se ela estiver ocupada, faz fallback automático para a próxima porta livre (`3001`, `3002`, ...), até 20 tentativas.
- Você pode definir a porta preferida com `FINANCEFLOW_PORT` (ex.: `FINANCEFLOW_PORT=3010`).
- Timeout de boot do servidor: padrão de 30s. Para ajustar, use `FINANCEFLOW_SERVER_START_TIMEOUT_MS`.
- Antes de iniciar, o app valida:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Se faltar alguma variável obrigatória, o app exibe erro claro e encerra.

Arquivos `.env` lidos automaticamente (quando existirem):
- `./.env.local` e `./.env` (diretório atual do processo)
- `standalone/.env.local` e `standalone/.env`
- em app empacotado: `.env.local` e `.env` no diretório que contém o `.app`

## Desbloqueio ao abrir

Antes de criar a janela, o menu e o servidor local, o app pede a confirmação do dono do Mac com a tela do próprio macOS: **Touch ID**, **Apple Watch** ou **senha do Mac**, conforme o que estiver disponível. Cancelar fecha o app.

- `unlock/main.swift` faz o pedido (`LAPolicy.deviceOwnerAuthentication`); `build-unlock.js` compila (precisa das Command Line Tools: `xcode-select --install`); `unlock.js` interpreta a resposta. Só o exit code 0 libera.
- Para usar o relógio: mesma Conta Apple no Mac e no Apple Watch, relógio com código, desbloqueado e no pulso, e a opção de usar o Apple Watch para desbloquear apps ativada em Ajustes do Sistema.
- O modo `npm run dev` não pede confirmação.
- A trava controla a abertura do app; ela não criptografa os dados nem o `.env.local`.

## Menu nativo (macOS)

No menu `FinanceFlow`:
- `Abrir Configuração (.env.local)`: abre o arquivo de configuração em `~/Library/Application Support/FinanceFlow/.env.local`.
- `Abrir Logs`: abre `~/Library/Logs/FinanceFlow.log`.
- `Diagnóstico`: mostra status rápido do servidor, porta usada, env obrigatório e paths em uso (com opção de copiar).
- `Health Check`: testa endpoints locais críticos (`/api/investments`, `/api/returns`, `/api/dashboard`) e mostra latência/erro.
- `Exportar Backup (JSON)`: exporta investimentos, retornos e fechamentos em um único arquivo `.json`.
- `Importar Backup (JSON)`: importa backup em modo merge/upsert (sem apagar dados existentes).
- `Abrir Pasta de Dados`: abre `~/Library/Application Support/FinanceFlow`.
- `Abrir no login`: ativa/desativa inicialização automática do app no login do macOS.
