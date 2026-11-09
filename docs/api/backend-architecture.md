# Arquitetura atual da API

Desde a etapa 2, a API Express está organizada em src/modules por funcionalidade. Auth/usuários, catálogo, máquinas/estoque, pedidos, pagamentos, auditoria, administração e saúde têm seus próprios arquivos de rota, validação, controller, serviço e persistência quando necessários. Não são exigidos métodos CRUD sem uso nem interfaces abstratas artificiais.

Fluxo: middleware → rota/validação/autorização → controller → serviço → DAO/repositório → MySQL. Serviços continuam coordenando transações, reserva, saldo, publicação de comandos e estados. A infraestrutura compartilhada fica em src/shared; uploads continuam em src/uploads/products para preservar o volume existente.

MySQL é a persistência de negócio e auditoria. LogService normaliza registros e monta o envelope CRUD compartilhado; LogDAO faz gravação e filtros parametrizados no audit_logs. JSON de detalhes, antes/depois e erros permanece estruturado. Os IDs legados e o formato JSON/XML foram preservados. Comparações de evento, usuário e endpoint mantêm igualdade sensível a maiúsculas/minúsculas, como antes.

O servidor garante o schema da auditoria antes de ouvir HTTP. Tarefas periódicas de heartbeat e retenção são executadas no mesmo processo, sem serviço adicional. Retenção é limitada a acesso HTTP do runtime; logs importados e eventos de negócio são preservados.

Não há conexão MongoDB no servidor ou nos módulos de execução. As ferramentas opcionais em backend/scripts usam o driver de desenvolvimento e o Compose legado. Consulte [migração/reversão](../usage/audit-migration.md), [inventário](../etapa2/inventario.json) e [relatório](../etapa2/validacao.md).
