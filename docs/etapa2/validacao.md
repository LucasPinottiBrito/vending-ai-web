# Etapa 2 — estrutura e auditoria simplificadas

Concluída em 2 de novembro de 2026. A aplicação continua em http://localhost:3000, com **frontend, backend e MySQL** saudáveis. MongoDB não é dependência do runtime, e o backend de produção foi verificado sem o driver MongoDB instalado.

## Estrutura entregue

- Backend organizado em módulos: auth, catalog, machines, orders, payments, audit, admin e health. Infraestrutura, middlewares e utilitários ficam em src/shared.
- Frontend organizado em features; rotas continuam em app, e layout, feedback, primitivas e integração comum permanecem compartilhados.
- 153 arquivos realocados por responsabilidade. O [mapa de alterações](estrutura.json) registra cada origem/destino.
- Três interfaces abstratas removidas e 52 métodos sem implementação útil retirados, sem remover rotas públicas.
- Montagem repetida do envelope CRUD centralizada em LogService.recordCrud, mantendo o momento de gravação decidido pelos serviços de negócio.
- Uma única implementação do status de máquina; versão de relatórios sem consumidores removida, preservando a implementação usada pela rota.
- Dependências diretas framer-motion e @radix-ui/react-slot removidas após conferência de uso. MongoDB passou a dependência de desenvolvimento, somente para BSON, migração e reversão.
- [Inventário](inventario.json): 47 rotas API, 27 páginas e 23 consumidores frontend. Comparação com a etapa 1 confirmou métodos, URLs, níveis de acesso e páginas iguais.

## Migração e preservação dos dados

O backup anterior à mudança foi restaurado em instâncias isoladas: 12 tabelas MySQL com checksums iguais, 994 documentos MongoDB e cinco índices recuperados. O arquivo de código anterior também foi extraído por completo e conferido, incluindo a sessão corrigida da etapa 1 e a implementação antiga de logs.

Depois da validação do código, a API antiga foi parada e novos dumps capturaram o instante da troca. A importação final encontrou **1483 documentos**. Todos foram inseridos e verificados, comparando payload completo e BSON original serializado com SHA-256 canônico. IDs, datas e campos adicionais foram preservados.

A repetição conferiu os mesmos 1483 documentos e inseriu **zero duplicatas**. Checksums antes/depois das 12 tabelas de negócio foram iguais durante a migração; auditoria foi adicionada sem converter saldos, pedidos, produtos ou estoque.

A auditoria atual usa audit_logs no MySQL: colunas indexadas para busca e JSON para detalhes, antes/depois e erros. Filtros preservam sensibilidade a caixa e precisão de milissegundos. O normalizador foi corrigido para manter tempo de resposta 0 como número, em vez de convertê-lo em null. XML mantém contrato, filtros e o limite anterior de mil registros.

## Reversão comprovada

Além do histórico importado, existiam registros nativos MySQL gerados durante a validação. O caminho inverso recuperou e verificou **1842 registros** em MongoDB temporário, sem substituir documentos divergentes.

A nova importação desse destino de recuperação verificou os mesmos 1842 registros, reconheceu 359 UUIDs nativos e inseriu **zero registros**. Isso comprova o ciclo MySQL → MongoDB → MySQL sem duplicar o histórico da janela de reversão.

O volume original web-platform_mongo_data e os backups permanecem preservados. Os contêineres temporários e o contêiner legado já parado foram removidos; nenhuma exclusão do volume ou dos bancos originais foi executada. Para voltar à API antiga é necessário sincronizar a auditoria nova e restaurar o código anterior; somente ligar o serviço MongoDB não muda o destino de gravação da API atual.

[Procedimento completo de migração/reversão](../usage/audit-migration.md). Artefatos privados em backups/stage2-20261102 na raiz do workspace, incluindo código, dumps iniciais e do instante da troca, relatórios e manifest.json com hashes.

## Retenção configurada

AUDIT_RETENTION_DAYS=90 limita a elegibilidade de REQUEST_ACCESS gerado pelo runtime. A tarefa horária remove lotes de até 500; 0 desativa. Histórico importado e eventos de negócio, autenticação, erro e finanças ficam fora da limpeza automática. A retenção não foi usada para apagar o acervo migrado.

## Validação final

| Verificação | Resultado |
| --- | --- |
| Backend com histórico importado e MongoDB desligado | 15 suítes, 99 testes aprovados |
| Frontend ESLint --max-warnings=0 | Zero erros e avisos |
| TypeScript --noEmit | Aprovado |
| Build de produção Docker/Next.js | Aprovado |
| Chrome/Playwright | Sete cenários aprovados |
| Serviços em execução | Somente frontend, backend e mysql, saudáveis |
| Dependência de driver MongoDB no backend de produção | Ausente |

Os testes de backend exercitam a persistência real MySQL. A migração é testada também em tabela temporária de sessão, incluindo BSON com Decimal128/datas, retomada, dados alterados e UUIDs recuperados. A retenção é verificada com fixtures próprias, preservando histórico e eventos de negócio.

Os cenários de navegador cobrem o fluxo de autenticação/cadastro, recarga de sessão, duas abas, JSON inválido, autorização da API, busca/validação de formulário e download XML pela tela administrativa. A última prova abriu o XML baixado e confirmou conteúdo não vazio. Seis cenários passaram na rodada principal; o sétimo passou após ajustar a expectativa do nome alternativo de arquivo já previsto pelo componente quando CORS não expõe Content-Disposition.

O teste XML sem filtros foi ajustado para validar conteúdo e o limite existente, pois com mais de mil registros reais as fixtures antigas não precisam aparecer na primeira exportação. Os testes de filtro continuam verificando integralmente suas próprias fixtures.

Resultados estruturados em [evidencias.json](evidencias.json). Comandos de repetição em [testing.md](../usage/testing.md). Scripts, dumps e traces locais permanecem no workspace; o teste de cadastro pode manter usuário de demonstração com prefixo auth.frontend.*.

## Próxima etapa

A identidade visual, tipografia, layouts e navegação administrativa após login pertencem à etapa 3. Pagamento externo permanece planejado para a etapa 6. Esta entrega preservou a jornada atual com carteira, as URLs de QR Code e o contrato MQTT; não validou retirada física.

![Auditoria e exportação funcionando com MySQL](auditoria-mysql.png)
