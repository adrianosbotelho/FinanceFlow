#!/bin/bash
# "Ignored Build Step" da Vercel (vercel.json → ignoreCommand, limitado a 256 caracteres).
# exit 0 = pular o build; exit 1 = buildar.

# Previews do Dependabot fora da main não são buildados.
if [ "$VERCEL_GIT_COMMIT_REF" != "main" ] && [ "$VERCEL_GIT_COMMIT_AUTHOR_LOGIN" = "dependabot[bot]" ]; then
  echo "Preview do Dependabot ignorado"
  exit 0
fi

# Redeploy manual (ex.: depois de trocar uma variavel de ambiente) precisa sempre buildar: a Vercel so
# aplica variaveis novas em deploy novo. Ela nao informa a origem do deploy, mas o automatico roda logo
# apos o merge; commit da main com mais de 10 minutos indica redeploy manual.
if [ "$VERCEL_GIT_COMMIT_REF" = "main" ]; then
  commit_time=$(git log -1 --format=%ct 2>/dev/null)
  if [ -n "$commit_time" ] && [ $(( $(date +%s) - commit_time )) -gt 600 ]; then
    echo "Commit antigo na main (redeploy manual): build executado"
    exit 1
  fi
fi

# Só builda quando algo nesta pasta (financeflow-web-mobile/) mudou no commit.
if git diff --quiet HEAD^ HEAD -- . 2>/dev/null; then
  echo "Sem mudancas em financeflow-web-mobile: build ignorado"
  exit 0
fi
exit 1
