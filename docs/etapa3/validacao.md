# Etapa 3 — sistema visual e navegação por perfil

Concluída em 8 de novembro de 2026. Aplicação local: http://localhost:3000. Esta entrega estabelece a base compartilhada e a aplica à seleção de máquina e ao painel administrativo. A reformulação completa das jornadas continua nas etapas 4 e 5.

## Revisão das etapas anteriores

Foram relidos AGENTS.md, PRODUCT.md, especificação v2, plano de reformulação e evidências das etapas 1–2. A sessão continua baseada em useSyncExternalStore, com snapshot inicial compatível com SSR. A organização app/features/components foi mantida. Backend, MySQL, contratos HTTP/MQTT, carteira, histórico e migração de auditoria não foram alterados nesta entrega. Os três serviços existentes estavam saudáveis no início.

Os resultados históricos de API e migração permanecem registrados nas etapas anteriores; não foram repetidos nem tratados como resultados novos desta etapa. O navegador voltou a comprovar proteção administrativa da API, leitura da auditoria e exportação XML.

## Entrega

- **Tipografia:** a captura inicial comprovou Times New Roman no body e nos títulos. A causa era a referência circular `--font-sans: var(--font-sans)`. O mapeamento agora aponta para Geist carregada e hospedada pelo Next. A família computada foi conferida após document.fonts.ready.
- **Sistema visual:** superfícies claras, texto grafite e verde profundo. Tokens compartilhados para cores, bordas, raio, espaçamento de página, foco e estados. Botões e campos principais com 44px, números tabulares, contraste e redução de movimento.
- **Navegação pública:** início, comprar e entrar. Conta e administração não são anunciadas como destinos de visitante. O carregamento da sessão tem apresentação neutra; não mostra um perfil incorreto. A posição de Comprar no desktop é comparada entre SSR sem JavaScript e sessão recuperada.
- **Navegação autenticada:** cliente recebe conta e suas compras/carteira. Somente ADMIN autenticado recebe links administrativos no cabeçalho, menu móvel e menu do usuário. Visibilidade não substitui a autorização da API.
- **Layouts:** moldura pública compartilhada; área da conta com fundo e navegação próprios em um layout persistente; área administrativa com navegação lateral no desktop e menu recolhível no celular. Destinos filhos mantêm aria-current; menus fecham após navegação e Escape devolve o foco.
- **Catálogo de máquinas:** localização, última comunicação e disponibilidade reais; orientação de QR Code. A ação de compra continua bloqueada por can_sell=false, mesmo quando status=ONLINE. Nenhum dado online foi simulado no runtime.
- **Painel administrativo:** mesmas métricas e módulos, com hierarquia mais clara e grade compacta no celular. Não foram criadas novas métricas nem alteradas regras financeiras.
- **Home:** chamada de conta respeita a sessão; a demonstração com valores fixos recebeu indicação explícita de exemplo ilustrativo. O redesign completo da home permanece para a etapa 4.

Nenhuma URL foi removida. As URLs de QR Code /m/[slug], produto, checkout e alias /machine/[slug] conservam Comprar como destino ativo. Fotos e operações existentes permanecem disponíveis nas telas de produto.

## Evidências

- [Baseline: Times New Roman e Admin público](before/catalogo-1440.png).
- [Catálogo desktop](final/catalogo-1440.png) e [360px](final/catalogo-360.png).
- [Painel desktop](final/admin-1440.png) e [360px](final/admin-360.png).
- [Menu público móvel](final/global-menu-360.png), [menu administrativo](final/admin-menu-360.png) e [conta](final/account-360.png).
- [Medições finais](final/measurements.json): Geist em body e h1, sem overflow em 360/1440px; administração também em 768/1024px; nenhum pageerror capturado.
- [Contraste e teclado](accessibility.json): título 13,54:1, texto secundário 5,91:1, ação principal 7,32:1, estado offline 6,02:1. Tab alcança o atalho inicial, Enter transfere foco para o conteúdo. Verificação focada, não auditoria WCAG completa.

Capturas finais foram feitas com movimento reduzido, fontes carregadas e estados assentados. Telas com saldo são de contas demonstrativas existentes; não representam uma nova transação.

## Verificação e limites

**17 testes de navegador aprovados em 52,0s**, sem falhas, ignorados ou instabilidade: [resultado por caso](testes.json). Build de produção Docker/Next e TypeScript aprovados, com as rotas preservadas. ESLint aprovado com zero erros/avisos. O [detector visual](detector.json) não encontrou ocorrências nos arquivos alterados. A [revisão independente](revisao.md) aprovou a entrega após uma correção de destino ativo.

Ao encerrar, `docker compose ps` confirmou frontend, backend e MySQL saudáveis. Somente a imagem e o contêiner frontend foram recompilados/substituídos; backend e banco mantiveram sua execução.

Sistema de extensão: [DESIGN.md](../../DESIGN.md), tokens em `.impeccable/design.json` e contrato de escopo em `.impeccable/surfaces/platform-foundation.md`. Para reproduzir com Node/npm configurados:

```sh
# Em web-platform
docker compose up --build -d
# Em web-platform/frontend
npm run lint -- --max-warnings=0
npx tsc --noEmit
npm run test:e2e
```

As capturas de sessão/auditoria dos testes ficam por padrão em `.local/` na raiz do workspace. E2E_SCREENSHOT_PATH e E2E_AUDIT_SCREENSHOT_PATH permitem escolher os destinos; a suíte não sobrescreve mais a evidência histórica da etapa 2.

Os testes cobrem os três perfis em desktop e 360px, fonte computada, SSR/sessão, menus por teclado, fechamento e retorno de foco, destinos da conta/admin, URLs de QR/produto/checkout, sessão entre abas, JSON de sessão inválido, 401/403/200 da API administrativa, formulário/filtro sem gravação e leitura/XML de auditoria. Indisponibilidade, erro e vazio usam fixtures interceptadas somente no navegador de teste.

O fluxo de cadastro dos testes cria usuários demonstrativos auth.frontend.*. Não foram feitas compras, recargas, retiradas ou publicações de comandos MQTT. A máquina real continua indisponível conforme a API, sem forçar heartbeat. Pagamento externo não foi integrado: a etapa 6 continua dependente das credenciais e do ambiente de teste.

## Próxima etapa

A etapa 4 aplica este sistema à jornada completa do cliente: home, catálogo de produtos, detalhe, autenticação, confirmação, acompanhamento, conta e histórico. A etapa 5 reorganiza os fluxos administrativos; a 6 integra pagamento sandbox.
