# Vending AI — plataforma web

Plataforma de compra e operação de vending machines, com Next.js/React, API Express e integração ESP32-S3 por MQTT.

Leia a [especificação vigente](docs/especificacao-plataforma-v2.md) e o [plano de reformulação](docs/plano-reformulacao.md).

## Estado atual

- Três serviços: frontend, backend e MySQL, incluindo auditoria estruturada.
- JWT, catálogo por máquina/QR Code, carteira com recarga mockada, Stripe Checkout em sandbox, histórico, estoque e eventos MQTT.
- Administração de produtos, máquinas, slots, estoque e usuários; consultas de vendas/pagamentos; importação/exportação JSON, XML de logs, PDF e gráfico mensal.
- A ausência de heartbeat bloqueia a compra. A disponibilidade não é simulada na interface.
- Backend em módulos por funcionalidade; frontend em features. MongoDB foi desligado após migração e verificação, com volume e backups preservados para reversão.

## Executar

Na pasta web-platform, com Docker Desktop ativo:

~~~bash
docker compose up --build -d
docker compose ps
~~~

O Compose usa backend/.env.example e frontend/.env.example; arquivos .env locais são opcionais e não devem ser publicados. Schema e seed são carregados automaticamente quando o volume MySQL está vazio. Não remova volumes para iniciar a aplicação.

- [Frontend](http://localhost:3000)
- [Saúde da API pelo frontend](http://localhost:3000/api/health)
- Acesso direto no PC: API em `127.0.0.1:4000` e MySQL em `127.0.0.1:3306`.

Para abrir a demonstração em outro dispositivo na mesma rede privada, siga o [guia de acesso pela rede local](docs/usage/docker.md#acesso-pela-rede-local).

O [guia Stripe de teste](docs/usage/stripe-test.md) descreve como habilitar a compra de visitante com cartão e Pix no Compose padrão, usando `STRIPE_TEST_ENABLED` em `backend/.env`.

Contas somente de demonstração local: admin@example.com / Admin@123 e cliente@example.com / Cliente@123. A compra Stripe usa sandbox e aciona a ESP32 pelo mesmo fluxo de retirada da carteira.

## Testes

~~~bash
docker compose -f docker-compose.yml -f docker-compose.test.yml run --build --rm backend-tests
docker compose -f docker-compose.yml -f docker-compose.test.yml run --build --rm --no-deps frontend-check
~~~

Com dependências instaladas em frontend:

~~~bash
npm run lint -- --max-warnings=0
npm run build
npm run test:e2e -- --project=chromium
~~~

Playwright usa Chrome instalado e os serviços já ativos. Testes usam bancos locais e fixtures próprias; não apontar para produção. O runner do backend força NODE_ENV=test para evitar publicar comandos MQTT reais.

## Documentação

- [Produto](PRODUCT.md) e [orientações de desenvolvimento](AGENTS.md).
- [Especificação vigente](docs/especificacao-plataforma-v2.md) e [plano](docs/plano-reformulacao.md).
- [Validação da etapa 2](docs/etapa2/validacao.md), [inventário da etapa 2](docs/etapa2/inventario.json), [recuperação da auditoria](docs/usage/audit-migration.md) e [validação da etapa 1](docs/etapa1/validacao.md).
- [API](docs/api/index.md), [frontend](frontend/README.md), [testes](docs/usage/testing.md) e [Docker](docs/usage/docker.md).
O firmware e o material de hardware ficam fora de `web-platform`.
