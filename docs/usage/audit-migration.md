# Auditoria MySQL: migração e reversão

O runtime atual usa três serviços. MongoDB está desligado e seu volume original permanece preservado. O arquivo docker-compose.legacy.yml é opcional e contém o banco legado e um contêiner temporário de ferramentas; incluí-lo não faz a API nova voltar a gravar em MongoDB.

## Formato e retenção

audit_logs possui ID estável, origem, timestamp com milissegundos e colunas indexadas para tipo, usuário, endpoint e data. O payload JSON mantém o contrato da API. Documentos importados guardam também o BSON serializado em Extended JSON e SHA-256 canônico; a verificação cobre todos os campos, inclusive os não exibidos na interface.

Eventos novos recebem UUID. Documentos antigos conservam seu _id. Filtros SQL usam parâmetros e igualdade sensível a caixa para reproduzir os filtros anteriores. Exportação XML preserva o formato e o limite de mil registros já existente.

AUDIT_RETENTION_DAYS=90 torna elegíveis apenas REQUEST_ACCESS de origem runtime mais antigos que 90 dias. Uma tarefa horária remove até 500 por lote; 0 desativa. Histórico importado, autenticação, CRUD, erros e eventos financeiros não são removidos por essa tarefa. A remoção dos logs legados durante a janela de reversão não está autorizada por este procedimento.

## Importar ou retomar

Antes de importar dados existentes: criar backup, comprovar restauração e parar o backend legado para congelar suas gravações. O teste de contagem detecta crescimento da coleção e recusa finalizar uma troca não verificada.

Na pasta web-platform:

~~~bash
docker compose -f docker-compose.yml -f docker-compose.legacy.yml up -d mongodb
docker compose -f docker-compose.yml -f docker-compose.legacy.yml run --rm --no-deps audit-tools
~~~

O primeiro comando é necessário somente para o banco legado. A ferramenta padrão executa backend/scripts/migrate-audit.cjs. Ela insere registros ausentes, confere cada conteúdo e contagens, e não sobrescreve conflitos. Repetir a execução verifica o que já foi importado sem duplicar. Falhas deixam um estado retomável; não reativar a API antiga e a nova simultaneamente como autoridades de escrita.

O targetCount do relatório conta registros da coleção de origem reconhecidos no destino, incluindo UUIDs de runtime que tenham sido copiados para Mongo em uma reversão anterior. Outros logs nativos MySQL podem existir além desse total. A ferramenta reconhece um UUID copiado somente quando seu payload completo coincide e não muda sua origem para mongodb.

Depois da verificação, desligar o legado e usar somente a configuração principal:

~~~bash
docker compose -f docker-compose.yml -f docker-compose.legacy.yml stop mongodb
docker compose up --build -d --wait
~~~

Não usar --remove-orphans ou down -v para limpar a migração. O contêiner legado pode aparecer parado junto do projeto; isso não representa uma dependência ativa.

## Reverter preservando registros novos

1. Parar o backend novo e criar novos dumps do estado atual. Não substituir o MySQL atual pelo snapshot antigo: ele contém saldos, estoque e pedidos posteriores.
2. Iniciar somente o MongoDB legado com o comando acima, usando seu volume preservado.
3. Copiar e verificar a auditoria nova antes de iniciar a API antiga:

~~~bash
docker compose -f docker-compose.yml -f docker-compose.legacy.yml run --rm --no-deps audit-tools scripts/sync-audit-to-mongo.cjs
~~~

Essa ferramenta usa inserção idempotente, nunca substitui documentos divergentes e verifica o BSON de cada registro. Documentos importados recuperam o BSON original; logs nativos MySQL são recuperados com ID e timestamp compatíveis com a leitura antiga. Escritas devem permanecer paradas durante a cópia.

4. Extrair backups/stage2-20261102/code-before.tar.gz em pasta separada, sem sobrescrever a versão atual. O arquivo contém a API anterior, seu driver e configuração. Preservar o diretório atual de uploads em um override de volume; não trocar imagens atuais pelas do snapshot.
5. Na cópia extraída de web-platform, usar Compose com projeto explicitamente chamado web-platform, os mesmos volumes/rede, configuração local e o override de uploads atual. Reconstruir e iniciar backend/frontend somente após a sincronização acima. Não carregar seed ou importar o dump de negócio sobre o MySQL existente.
6. Conferir login, dados de negócio, listagem de auditoria e XML. O caminho completo de banco MySQL → Mongo → nova importação foi comprovado em instância temporária; a aplicação antiga não foi colocada em produção durante essa prova.

Para avançar novamente, parar as escritas antigas e repetir a migração: os UUIDs provenientes da reversão são reconhecidos, e eventos posteriores da API antiga são importados normalmente.

## Evidências e backups

Backups privados ficam na raiz, em backups/stage2-20261102. Há código anterior, dumps iniciais/restaurados e dumps do instante da troca, relatórios de primeira importação/retomada/reversão e checksums das tabelas de negócio. Os dados originais não foram apagados.

Consulte [validação da etapa 2](../etapa2/validacao.md). Para instalações novas, o Compose monta schema.sql, seed.sql e o schema canônico backend/src/modules/audit/schema.sql no init do MySQL; o servidor também garante essa tabela idempotentemente.
