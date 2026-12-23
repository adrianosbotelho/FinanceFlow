# FinanceFlow Web Mobile (Projeto Isolado)

Versao web/mobile (PWA) para iPhone, separada do app desktop/macOS.

Objetivo: permitir consulta e atualizacao de:
- Dashboard
- Retornos Mensais (CRUD)
- Investimentos
- Metas
- com acesso protegido por login single-user

## Regra de isolamento

- Este projeto vive em `financeflow-web-mobile/`.
- Nao altera `macos-app/` nem build desktop.
- Mesma base Supabase, camada de UI/deploy separada.

## Setup rapido

1. Criar `.env.local` com base em `.env.example`.
2. Instalar dependencias:

```bash
npm install
```

3. Rodar em dev:

```bash
npm run dev
```

4. Validar:

```bash
npm run check:env
npm run lint
npm run build
```

Smoke local (com servidor `npm run dev` ativo):

```bash
npm run smoke
```

Smoke remoto (deploy Vercel):

```bash
SMOKE_BASE_URL=https://<seu-projeto>.vercel.app npm run smoke:remote
```

Check operacional continuo (pos go-live):

```bash
SMOKE_BASE_URL=https://<seu-projeto>.vercel.app npm run ops:check
SMOKE_BASE_URL=https://<seu-projeto>.vercel.app npm run ops:report
```

Gate de release com evidencias:

```bash
SMOKE_BASE_URL=https://<seu-projeto>.vercel.app npm run release:gate
```

CI/CD automatizado:
- CI (lint/build): `.github/workflows/web-mobile-ci.yml`
- Gate operacional diario: `.github/workflows/web-mobile-ops-gate.yml`

Preflight completo (lint + build + smoke):

```bash
npm run qa:preflight
```

## Fases do plano

- Fase 0: isolamento (concluida)
- Fase 1/2: paginas e APIs base (concluida)
- Fase 3: PWA (concluida)
- Fase 4: deploy Vercel Hobby (checklist em docs)
- Fase 5: QA iPhone/PWA (checklist em docs)

## Documentacao

- `docs/REPO_STRATEGY.md`
- `docs/PHASE_PROGRESS.md`
- `docs/DEPLOY_VERCEL_HOBBY.md`
- `docs/QA_IPHONE_PWA.md`

## Login com Face ID (chave de acesso)

Em Health → Face ID e aparelhos confiáveis, com a sessão aberta, "Ativar" cria uma chave de acesso (WebAuthn) no aparelho. O app também oferece a ativação logo após um login com senha. No aparelho em que a chave já foi usada, a tela de login mostra primeiro "Entrar com Face ID", e "Usar e-mail e senha" abre o formulário de reserva.

- O banco (tabela `passkeys`) guarda só a parte pública da chave.
- A chave é ligada ao domínio: se o endereço do app mudar, é preciso ativar de novo. Chaves criadas em produção não funcionam em previews.
- Trocar a senha não remove as chaves; remova-as na mesma tela.
