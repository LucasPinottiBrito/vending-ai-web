# Auditoria MySQL: migração e reversão

A aplicação usa MySQL para auditoria. Os scripts de recuperação acessam uma instância MongoDB separada quando for necessário importar um backup ou voltar a uma versão anterior.

## Formato e retenção

audit_logs possui ID estável, origem, timestamp com milissegundos e colunas indexadas para tipo, usuário, endpoint e data. O payload JSON mantém o contrato da API. Documentos importados guardam também o BSON serializado em Extended JSON e SHA-256 canônico; a verificação cobre todos os campos, inclusive os não exibidos na interface.

Eventos novos recebem UUID. Documentos antigos conservam seu _id. Filtros SQL usam parâmetros e igualdade sensível a caixa para reproduzir os filtros anteriores. Exportação XML preserva o formato e o limite de mil registros já existente.

AUDIT_RETENTION_DAYS=90 torna elegíveis apenas REQUEST_ACCESS de origem runtime mais antigos que 90 dias. Uma tarefa horária remove até 500 por lote; 0 desativa. Histórico importado, autenticação, CRUD, erros e eventos financeiros não são removidos por essa tarefa. A remoção dos logs legados durante a janela de reversão não está autorizada por este procedimento.

## Importar ou retomar

Antes de importar dados existentes: criar backup, comprovar restauração e parar o backend legado para congelar suas gravações. O teste de contagem detecta crescimento da coleção e recusa finalizar uma troca não verificada.

Restaure o backup em uma instância MongoDB separada. Na pasta `web-platform/backend`, instale as dependências de desenvolvimento com `npm ci --include=dev`. Configure `MONGO_URI` com o banco de origem que contém a coleção `logs` e as variáveis `MYSQL_*` com o destino correto. Para acessar o MySQL local do Compose pela máquina hospedeira, use `MYSQL_HOST=127.0.0.1`.

~~~bash
node scripts/migrate-audit.cjs
~~~

A ferramenta insere registros ausentes, confere cada conteúdo e as contagens e preserva registros que já existem. Repetir a execução verifica a importação sem duplicar. Falhas deixam um estado retomável. Mantenha as escritas da API antiga paradas durante a migração.

O targetCount do relatório conta registros da coleção de origem reconhecidos no destino, incluindo UUIDs de runtime que tenham sido copiados para Mongo em uma reversão anterior. Outros logs nativos MySQL podem existir além desse total. A ferramenta reconhece um UUID copiado somente quando seu payload completo coincide e não muda sua origem para mongodb.

Depois da verificação, encerre a instância separada do MongoDB. Na pasta `web-platform`, inicie a plataforma:

~~~bash
docker compose up --build -d --wait
~~~

Preserve os volumes e os backups durante a migração.

## Reverter preservando registros novos

1. Parar o backend novo e criar novos dumps do estado atual. Não substituir o MySQL atual pelo snapshot antigo: ele contém saldos, estoque e pedidos posteriores.
2. Preparar uma instância MongoDB separada com os dados restaurados. Aponte `MONGO_URI` para essa instância e as variáveis `MYSQL_*` para a origem MySQL.
3. Na pasta `web-platform/backend`, copiar e verificar a auditoria nova antes de iniciar a API antiga:

~~~bash
node scripts/sync-audit-to-mongo.cjs
~~~

Essa ferramenta usa inserção idempotente, nunca substitui documentos divergentes e verifica o BSON de cada registro. Documentos importados recuperam o BSON original; logs nativos MySQL são recuperados com ID e timestamp compatíveis com a leitura antiga. Escritas devem permanecer paradas durante a cópia.

4. Extrair backups/stage2-20261102/code-before.tar.gz em pasta separada, sem sobrescrever a versão atual. O arquivo contém a API anterior, seu driver e configuração. Preservar o diretório atual de uploads em um override de volume; não trocar imagens atuais pelas do snapshot.
5. Na cópia extraída de web-platform, usar Compose com projeto explicitamente chamado web-platform, os mesmos volumes/rede, configuração local e o override de uploads atual. Reconstruir e iniciar backend/frontend somente após a sincronização acima. Não carregar seed ou importar o dump de negócio sobre o MySQL existente.
6. Conferir login, dados de negócio, listagem de auditoria e XML. O caminho completo de banco MySQL → Mongo → nova importação foi comprovado em instância temporária; a aplicação antiga não foi colocada em produção durante essa prova.

Para avançar novamente, parar as escritas antigas e repetir a migração: os UUIDs provenientes da reversão são reconhecidos, e eventos posteriores da API antiga são importados normalmente.

## Evidências e backups

Backups privados ficam na raiz, em backups/stage2-20261102. Há código anterior, dumps iniciais/restaurados e dumps do instante da troca, relatórios de primeira importação/retomada/reversão e checksums das tabelas de negócio. Os dados originais não foram apagados.

Consulte [validação da etapa 2](../etapa2/validacao.md). Para instalações novas, o Compose monta schema.sql, seed.sql e o schema canônico backend/src/modules/audit/schema.sql no init do MySQL; o servidor também garante essa tabela idempotentemente.
