# Auditoria no MySQL

O schema canônico é backend/src/modules/audit/schema.sql. A tabela audit_logs é adicional às 12 tabelas de negócio; não tem FK para usuários ou entidades auditadas, para preservar histórico de registros removidos. Índices cobrem timestamp, evento, usuário, nome de usuário, endpoint e retenção. JSON mantém os detalhes; Extended JSON e hash mantêm o documento legado integral.

Instalações novas recebem a tabela pelo init Docker; instalações existentes a recebem idempotentemente no bootstrap da API. Migração de conteúdo é uma operação explícita, conforme [procedimento](../usage/audit-migration.md).
