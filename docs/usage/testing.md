# Testes da plataforma

O runtime atual tem frontend, backend e MySQL. MongoDB não é pré-requisito dos testes de API. O driver BSON em desenvolvimento é usado para provar a preservação de documentos legados e a retomada da migração.

## Backend

Na pasta web-platform, com MySQL ativo:

~~~bash
docker compose -f docker-compose.yml -f docker-compose.test.yml run --build --rm backend-tests
~~~

O runner instala as dependências em um contêiner temporário, força NODE_ENV=test e usa MQTT simulado. Os testes verificam persistência real no MySQL; o helper de auditoria somente seleciona/limpa fixtures do runtime criadas na execução e não remove o histórico importado.

Os testes criam e removem fixtures nos bancos locais; não apontar para produção. Migração e idempotência são exercitadas em tabela temporária isolada da sessão MySQL. Os testes também cobrem XML com o limite existente de mil registros, filtros, BSON completo, conteúdo alterado, retomada após reversão e retenção seletiva.

## Frontend

Na pasta frontend, com dependências e Chrome instalados:

~~~bash
npm run lint -- --max-warnings=0
npx tsc --noEmit
npm run build
npm run test:e2e -- --project=chromium
~~~

Os testes usam o frontend na porta 3000 e a API na porta 4000. E2E_BASE_URL e E2E_API_URL permitem destinos locais diferentes. A suíte cobre autenticação, sessão, duas abas, autorização, busca/formulário administrativo e download XML. O teste de cadastro cria usuário local identificado por auth.frontend.*.

Também é possível compilar e executar lint em Docker:

~~~bash
docker compose -f docker-compose.yml -f docker-compose.test.yml run --build --rm --no-deps frontend-check
~~~

Resultados e limites: [etapa 2](../etapa2/validacao.md). O [relatório da etapa 1](../etapa1/validacao.md) permanece como histórico da versão anterior. Playwright grava relatórios/traces na pasta .local da raiz; capturas compartilháveis ficam junto do relatório da etapa correspondente.
