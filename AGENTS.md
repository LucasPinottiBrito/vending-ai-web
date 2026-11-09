# Orientações da plataforma web

## Escopo vigente

O usuário autorizou rever a arquitetura e os requisitos acadêmicos em 2 de novembro de 2026. A especificação vigente é docs/especificacao-plataforma-v2.md; a v1.0 é histórica. Siga docs/plano-reformulacao.md e entregue uma etapa executável por vez.

## Estado atual e destino

- Atual (etapas 1–3 concluídas): Next.js/React, API Express e MySQL para negócio e auditoria; JWT, carteira e pagamentos mockados; MQTT externo. São três serviços locais. A fundação visual e a navegação por perfil estão prontas; as jornadas completas serão reformuladas nas etapas 4–5.
- Backend em src/modules por funcionalidade e src/shared para infraestrutura. Frontend em features, app, components/ui, components/layout e lib. Consulte docs/etapa2/validacao.md e o inventário atual.
- Controllers finos, validação de entrada, serviços para regras de negócio e DAOs/repositórios para persistência. As interfaces abstratas e seus métodos sem uso foram removidos; não recriar contratos CRUD artificiais.
- Não adicionar microsserviços, outro banco, fila ou broker local sem necessidade demonstrada. MongoDB só está disponível no Compose legado para migração/reversão, com volume preservado; não é dependência do runtime.
- Preservar a divisão frontend atual por features. Layout, feedback e primitivas compartilhadas ficam em components. A etapa 3 estabelece identidade visual, layouts por área e navegação por perfil; seguir DESIGN.md e docs/etapa3/validacao.md nas jornadas das etapas 4–5. Não recriar navegação de conta dentro de cada feature: ela pertence a app/account/layout.tsx.

## Produto e invariantes

- Preservar catálogo por QR Code e URLs existentes, autenticação, compra de um item, estoque, acompanhamento da retirada, suporte e administração.
- Preservar imagens, JSON, XML, PDF, gráficos, histórico e saldos durante a transição.
- Preço, saldo, disponibilidade, autorização e estados financeiros são decididos pelo backend. Dinheiro é representado em centavos inteiros.
- Compra/reserva/estorno exigem transações e idempotência. Nunca duplicar uma entrega por repetição de evento ou comando.
- Máquina sem heartbeat não pode vender; não simular disponibilidade na interface. Testes podem usar cliente MQTT simulado e fixtures próprias.
- Usuário comum só acessa seus dados; rotas administrativas exigem ADMIN na API. No redesign, links administrativos aparecem apenas para ADMIN autenticado, em desktop e celular.
- A sessão no navegador deve ter snapshot inicial compatível com SSR e sincronizar login/logout entre componentes e abas.
- Pagamento direto via Mercado Pago sandbox é a direção proposta para a etapa 6. A aplicação atual permanece mockada até essa entrega; não remover carteira, confirmar cobrança por retorno de URL ou expor credenciais no frontend.
- Manter os tópicos vending/{machine_id}/actions, events e status e os identificadores esperados pelo firmware. Firmware fica fora desta entrega.

## Trabalho e verificação

- Backups locais e dependências auxiliares ficam em backups/ e .local/ na raiz, ignorados pelo Git. Não publicar dumps, sessões ou .env.
- Logs novos usam audit_logs no MySQL; preservar o contrato JSON/XML e os identificadores _id. A montagem do envelope CRUD é centralizada em LogService.recordCrud. A cópia BSON importada e seu hash não devem ser alterados.
- AUDIT_RETENTION_DAYS controla a expiração de REQUEST_ACCESS gerado pelo runtime (padrão 90 dias, lotes de 500 por hora; 0 desativa). Não aplicar retenção ao histórico importado nem aos eventos de negócio.
- Antes de migrar dados, criar backup e comprovar restauração em destino isolado. Nunca executar down -v ou apagar volumes da aplicação como parte de validação.
- Não renomear rotas/arquivos em massa nem eliminar recursos como limpeza incidental.
- Não suprimir regras de lint para obter aprovação. Verificar lint, TypeScript, build e os testes relevantes; alterações de sessão exigem teste de recarga autenticada e sincronização entre abas.
- Frontend: ler o guia relevante da versão instalada em node_modules/next/dist/docs antes de editar código, conforme frontend/AGENTS.md.
- Docker: docker compose up --build -d. Testes: consultar docs/usage/testing.md. O teste de backend exige NODE_ENV=test para simular MQTT.
- Relatar evidências e limitações. Cada mudança de comportamento deve atualizar a documentação correspondente.
