# API Express

O backend usa MySQL para dados de negócio e auditoria. O runtime não depende de MongoDB. O driver legado é uma dependência de desenvolvimento usada apenas pelos testes BSON e pelas ferramentas de migração/reversão.

## Estrutura

~~~text
src/
  app.js                    # HTTP, CORS, arquivos estáticos e roteador
  server.js                 # conexões, auditoria e tarefas periódicas
  modules/
    auth/                   # autenticação e usuários
    catalog/                # produtos e imagens
    machines/               # máquinas, slots, estoque, eventos e MQTT
    orders/                 # checkout, vendas e comandos de dispensa
    payments/               # carteira, recarga mockada e Stripe Checkout em sandbox
    audit/                  # logs, filtros SQL, XML, schema e retenção
    admin/                  # dashboard, relatórios, gráficos e JSON
    health/                 # saúde da API
    router.js
  shared/
    config/                 # ambiente, MySQL e MQTT
    middlewares/            # autenticação, validação, auditoria e erros
    utils/
  uploads/products/
scripts/                    # ferramentas opcionais de migração/reversão
tests/
~~~

Cada módulo reúne seus controllers, services, DAOs, normalizadores e validadores realmente usados. Classes abstratas e métodos 501 sem rotas foram retirados. Não há um framework genérico de CRUD.

## Executar e verificar

Na pasta web-platform:

~~~bash
docker compose up --build -d
docker compose -f docker-compose.yml -f docker-compose.test.yml run --build --rm backend-tests
~~~

Localmente, instalar dependências e configurar MYSQL_HOST=127.0.0.1. Executar npm test; o Jest força o modo de teste quando NODE_ENV não está definido. No Docker, o runner define NODE_ENV=test explicitamente e não publica comandos reais no MQTT.

O schema audit_logs é criado de forma idempotente no início do servidor e antes dos testes. Também é montado no init do MySQL para instalações novas. Configuração de retenção: AUDIT_RETENTION_DAYS=90; 0 desativa. Somente REQUEST_ACCESS gerado pelo runtime é elegível, em lotes de 500 por hora. Eventos de negócio e documentos importados não expiram automaticamente.

## Compatibilidade

Os aliases históricos sem `/api` foram preservados. Novos consumidores devem usar `/api`. O backend é responsável por JWT, valores em centavos, reservas e estornos. A [integração Stripe em sandbox](../docs/usage/stripe-test.md) usa o fluxo MQTT da ESP32.

Consultar [inventário](../docs/etapa2/inventario.json), [arquitetura](../docs/api/backend-architecture.md), [migração e reversão](../docs/usage/audit-migration.md) e [especificação](../docs/especificacao-plataforma-v2.md).
