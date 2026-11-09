---
name: Vending AI
description: Sinalização de campus para compra móvel e operação de máquinas conectadas.
colors:
  primary: "#146247"
  primary-foreground: "#ffffff"
  background: "#f7f9f6"
  foreground: "#202d26"
  card: "#ffffff"
  secondary: "#e4efe7"
  secondary-foreground: "#174d39"
  muted: "#eef2ed"
  muted-foreground: "#54645c"
  border: "#d8e1d8"
  input: "#b7c7bc"
  account-surface: "#edf4ee"
  sidebar: "#153e32"
  sidebar-foreground: "#edf5ef"
  sidebar-accent: "#295444"
  sidebar-border: "#416252"
  sidebar-ring: "#b7dec1"
  success: "#146247"
  success-surface: "#e4efe7"
  warning: "#86510c"
  warning-surface: "#fff4dc"
  destructive: "#b13535"
typography:
  display:
    fontFamily: "Geist, Geist Fallback, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: "2.5rem"
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Geist, Geist Fallback, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: "2.25rem"
    letterSpacing: "-0.025em"
  page-title:
    fontFamily: "Geist, Geist Fallback, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: "2rem"
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, Geist Fallback, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: "1.75rem"
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, Geist Fallback, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  body-small:
    fontFamily: "Geist, Geist Fallback, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  label:
    fontFamily: "Geist, Geist Fallback, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: "1.25rem"
  caption:
    fontFamily: "Geist, Geist Fallback, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "1.25rem"
rounded:
  md: "0.6rem"
  lg: "0.75rem"
  xl: "1.05rem"
  4xl: "1.95rem"
spacing:
  1: "0.25rem"
  1.5: "0.375rem"
  2: "0.5rem"
  3: "0.75rem"
  4: "1rem"
  5: "1.25rem"
  6: "1.5rem"
  8: "2rem"
  page: "clamp(1.5rem, 4vw, 3rem)"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 1rem"
    height: "2.75rem"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 1rem"
    height: "2.75rem"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 1rem"
    height: "2.75rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 1rem"
    height: "2.75rem"
  button-destructive:
    backgroundColor: "color-mix(in oklab, #b13535 10%, transparent)"
    textColor: "{colors.destructive}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 1rem"
    height: "2.75rem"
  button-link:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 1rem"
    height: "2.75rem"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "0.5rem 0.75rem"
    height: "2.75rem"
    width: "100%"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "1.25rem"
  machine-status-offline:
    backgroundColor: "{colors.warning-surface}"
    textColor: "{colors.warning}"
    rounded: "{rounded.4xl}"
    padding: "0.25rem 0.625rem"
    height: "1.25rem"
---

# Design System: Vending AI

## Overview

**Creative North Star: "Sinalização de campus"**

Uma interface clara para encontrar uma máquina, reconhecer seu estado e escolher o próximo destino. Superfícies claras, texto grafite, verde profundo e títulos moderados dão à compra móvel e à administração uma linguagem comum. A marca aparece de forma contida; localização, dados e ações conduzem a leitura.

Este registro descreve a implementação concluída da etapa 3: sistema compartilhado, moldura e navegação por perfil, seleção de máquinas, navegação da conta e painel administrativo exemplar. A fonte de verdade é o código construído, confrontado com as oito capturas finais em `docs/etapa3/final/` e suas medições. Não existe composição aprovada nem QUALITY BAR externo. As jornadas completas do cliente ficam para a etapa 4, a arquitetura administrativa para a etapa 5 e o pagamento sandbox para a etapa 6.

**Key Characteristics:**
- Superfícies claras e verde de orientação.
- Geist sem serifa com escala moderada e números tabulares.
- Destinos ativos persistentes, inclusive nas rotas filhas.
- Disponibilidade textual e ação coerente com os dados da API.
- Bordas finas, cantos suaves e profundidade reservada aos menus.

## Colors

A paleta tem um verde principal, neutros levemente verdes e cores semânticas para disponibilidade e falhas. Os valores normativos da versão clara estão no frontmatter.

### Primary
- **Verde de orientação** (`primary`): ações principais, marca e destino ativo da conta; também fornece o foco geral e o estado de sucesso.
- **Verde suave** (`secondary` / `secondary-foreground`): destino ativo no cabeçalho, orientação de QR e ação secundária. Não constitui uma segunda cor de marca.
- **Verde de operação** (`sidebar`): navegação administrativa, com texto claro, realce suave no destino atual e verde intermediário no hover.

### Neutral
- **Fundo claro** (`background`): plano contínuo da aplicação.
- **Superfície branca** (`card`): cabeçalho, campos, cartões e agrupamento de métricas.
- **Grafite** (`foreground`): títulos e leitura principal.
- **Verde acinzentado** (`muted-foreground`): localização, apoio, descrições e metadados.
- **Superfície discreta** (`muted`): hover neutro e carregamento de sessão.
- **Linha de separação** (`border`): contornos e divisórias. `input` reforça o limite dos campos.
- **Fundo da conta** (`account-surface`): identifica a área autenticada sem criar uma identidade separada.

Estados semânticos usam `success` com `success-surface`, `warning` com `warning-surface` e `destructive`. Offline, manutenção e falta de comunicação aparecem em âmbar; falhas administrativas usam vermelho. Ícone e texto sempre acompanham a cor. Cores de gráficos ainda presentes no CSS não definem uma paleta adicional para novos componentes da etapa 3.

**The Availability Rule.** A cor e a ação de compra seguem `can_sell`; um status nominal ONLINE não autoriza uma aparência de compra disponível.

A aplicação inicia em tema claro, sem acompanhar automaticamente o sistema. A classe `.dark` mantém tokens de compatibilidade herdados, com ajustes de sucesso e aviso. Essa versão não passou por uma reformulação nem auditoria visual completa nesta etapa; os tokens claros aqui registrados não são promessa de paridade escura.

## Typography

**Display Font:** Geist, com fallback Geist e a pilha sem serifa do sistema.
**Body Font:** a mesma Geist carregada por `next/font/google` e mapeada por `--font-geist-sans`.
**Label/Mono Font:** rótulos usam Geist; Geist Mono está disponível em `--font-geist-mono`, sem substituir números tabulares do painel.

**Character:** uma única família sem serifa sustenta orientação e dados. Peso e tamanho criam hierarquia; não há fonte ornamental ou caixa alta como convenção de navegação.

### Hierarchy
- **Display:** título do catálogo em telas a partir de 640px; usa o token `display`.
- **Headline:** título do catálogo no celular e título administrativo a partir de 640px; usa `headline`.
- **Page title:** título administrativo no celular e valores das métricas; usa `page-title`. Métricas acrescentam números tabulares.
- **Title:** nome da máquina; usa `title`. Títulos de seção do painel usam 18px/28px e peso 600.
- **Body:** base geral; a introdução do catálogo usa 16px/28px, enquanto descrições compactas usam `body-small`.
- **Label:** botões e navegação usam `label`; títulos de módulos usam o mesmo tamanho com peso 600.
- **Caption:** última comunicação e detalhe das métricas usam `caption`. O selo usa 12px/16px com peso 500.

Descrições de página têm limite de 70ch, a introdução do catálogo 58ch e a explicação da máquina 65ch. Títulos têm balanceamento de linhas. A correção da antiga referência circular de fonte faz parte da fundação: preserve o mapeamento para a variável real carregada pelo Next.

**The Single Typeface Rule.** Títulos, corpo e navegação usam a mesma família Geist; os números da operação ganham alinhamento tabular, sem mudar para uma família de exibição.

## Layout

A moldura global é uma coluna com altura mínima de viewport. O cabeçalho branco é fixo durante a rolagem, mede 72px e tem conteúdo centralizado de até 1152px com margens internas de 16px. O catálogo e a administração compartilham essa largura; a conta tem limite de 1024px. Em 1440px, a faixa útil do catálogo fica entre x=160 e x=1280. Em 360px, a margem útil é 16px.

O ritmo usa passos de 4px, com intervalos recorrentes de 8, 12, 16, 20, 24 e 32px. O catálogo usa espaçamento vertical de página fluido (`spacing.page`), sem transformar a tipografia em escala monumental. A lista de máquinas permanece vertical; não preenche o vazio com máquinas ou conteúdo fictício.

- **640px:** o título do catálogo aumenta; cada máquina passa a duas colunas, com uma área de estado/ação de 272px e divisória à esquerda. O cartão passa de 20px para 24px de padding. A navegação da conta deixa as três colunas de largura total e passa a uma faixa de largura ajustada; módulos do painel passam a duas colunas.
- **768px:** a introdução do catálogo alinha texto e bloco QR de 288px. A administração mostra a lateral de 216px, gap de 32px e conteúdo flexível com largura mínima zero. A lateral adere a 96px do topo. Abaixo disso, aparece o botão de menu administrativo e o conteúdo começa imediatamente.
- **1024px:** os destinos globais ficam visíveis no cabeçalho; abaixo disso, são acessados pelo menu lateral móvel.
- **1280px:** o resumo administrativo passa de duas para três colunas. No celular, mantém duas colunas; descrições e valores podem quebrar linhas.

Os menus móveis abrem pela esquerda, com fundo de página atenuado. As capturas finais de 360px mostram painel de 270px (75% da largura); o componente base limita a 384px a partir de 640px. Existe uma classe local que tenta limitar a largura a `min(20rem, calc(100% - 2rem))`, mas a evidência final não comprova esse valor como largura efetiva: não a adote como medida visual validada.

Medições finais confirmam Geist no corpo e no título e ausência de overflow no catálogo/admin em 360 e 1440px; o admin também foi medido em 768 e 1024px. Isso é verificação dessas superfícies e larguras, não garantia de todas as jornadas herdadas.

## Elevation & Depth

Conteúdo fica plano: superfícies brancas, linhas e mudanças de tom criam agrupamento. Cartões de máquina, métricas e navegação lateral não precisam de sombras para serem reconhecidos. Menus sobrepostos usam sombra ambiente e overlay; não promovem essa profundidade a cartões comuns.

### Shadow Vocabulary
- **Menu elevado:** `0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)` no painel Sheet. O overlay usa preto a 10% e desfoque de 4px quando suportado.
- **Foco de controle:** borda de foco e anel de 3px; botões usam 50% da cor de foco e campos 30%. Links e botões também recebem outline de 2px com afastamento de 3px pela regra global. Isso comunica interação, não elevação permanente.

**The Flat Content Rule.** Use bordas e superfícies para agrupar conteúdo; reserve a sombra de menu para elementos que realmente se sobrepõem à página.

## Shapes

O raio base real é 12px (`rounded.lg`). O tema calcula outros raios a partir dele: `rounded.md` é 9,6px, `rounded.xl` é 16,8px e `rounded.4xl` é 31,2px. Esses valores prevalecem sobre a declaração anterior do tema e os padrões do Tailwind. Botões, campos e destinos ativos usam o raio base; cartões, QR, resumo e moldura da conta usam o raio maior. O raio do selo, em uma altura de 20px, produz uma cápsula compacta. Bordas comuns medem 1px.

## Components

### Buttons

Claros e legíveis, com o próximo passo expresso em palavras. O controle padrão mede 44px de altura, tem padding horizontal de 16px, gap de 8px e texto `label`. O tamanho pequeno mede 40px e o grande 48px. Ícones principais têm 16px; a marca usa 20px.

Primário usa verde e texto branco; hover reduz o fundo a 80%. Outline usa fundo da página, borda neutra e hover `muted`. Secundário usa verde suave, e ghost ganha superfície apenas em hover/expansão. Destrutivo usa vermelho sobre um tom translúcido de 10%, passando a 20% em hover. Link mantém a cor primária e ganha sublinhado em hover. Pressionar desloca 1px para baixo, exceto em controles com `aria-haspopup`. Disabled reduz opacidade a 50% e bloqueia interação.

As transições comuns duram 150ms. Em ponteiro coarse, botões, inputs, select triggers e itens do menu têm altura mínima de 44px; botões de ícone também ganham largura mínima de 44px. Respeite `prefers-reduced-motion`: animações e transições ficam em 0,01ms e a rolagem deixa de animar.

### Chips

O selo de máquina é informativo, com ícone e texto de 12px, altura de 20px, padding horizontal de 10px e fundo semântico suave. Disponibilidade usa sucesso; offline, manutenção ou falta de comunicação usam aviso. Não transforme o selo estático em botão nem invente hover para ele.

### Cards / Containers

O Card compartilhado tem superfície branca, borda fina, raio maior e espaçamento de 20px; a versão pequena usa 12px. Títulos base do Card usam 16px, peso 500 e entrelinha 1,375; não herdam automaticamente o título de 20px da máquina. O cartão de máquina usa sua composição própria com padding responsivo, sem sombra. O resumo administrativo é uma única superfície com divisórias e células, preservando leitura conjunta em vez de repetir um cartão independente para cada número.

### Inputs / Fields

Campos usam superfície branca, borda `input`, raio base e altura de 44px, com padding de 8px por 12px. A fonte mede 16px no celular e 14px a partir de 768px. Placeholder usa `muted-foreground` com opacidade integral. Foco muda borda e anel; `aria-invalid` usa borda destrutiva e anel de 20%. Disabled reduz a opacidade e muda o fundo, preservando rótulo e contexto.

### Navigation

O cabeçalho mostra Início e Comprar; uma sessão autenticada acrescenta Minha conta e ADMIN acrescenta Administração. Enquanto a sessão carrega, aparece um bloco neutro com descrição acessível. O destino atual é marcado com `aria-current="page"` e fundo suave; Comprar continua ativo em `/m/` e `/machine/`, incluindo produto e checkout.

A lateral administrativa tem texto claro sobre verde de operação. Hover usa `sidebar-accent`; destino ativo usa `secondary` com texto `sidebar`, inclusive em rotas filhas. No celular, o menu administrativo reutiliza os mesmos destinos e cores. A conta tem três destinos persistentes: Resumo, Carteira e Compras; o ativo usa fundo primário com texto branco. O menu do usuário permite acesso à conta e carteira e acrescenta Administração para ADMIN.

Os menus são baseados em Radix: têm título acessível, foco contido, fechamento por Escape e retorno do foco. Escolher um destino fecha o menu móvel. O atalho inicial Pular para o conteúdo fica visível ao receber foco e aponta para `#conteudo`. Visibilidade de destino não substitui autorização da API.

### Machine selector and dashboard

Cada máquina apresenta nome, localização, explicação, última comunicação quando disponível, selo e ação. Sem `can_sell`, a ação secundária fica desabilitada com Compra indisponível; a API decide disponibilidade. Estados de erro oferecem tentar novamente e a lista vazia explica a ausência de máquinas.

O painel combina um resumo tabular de seis medidas com uma lista de módulos, ícones de traço e setas discretas. Estado de estoque baixo usa superfície de aviso e falha recente usa vermelho suave; valores zero não recebem destaque de alerta. Esses são padrões construídos do exemplar, não uma nova arquitetura para todos os módulos administrativos.

## Do's and Don'ts

### Do:
- **Do** reutilizar Geist, os tokens semânticos e a escala existente antes de criar uma variação.
- **Do** preservar destinos ativos nas rotas filhas e fechar menus móveis após a navegação.
- **Do** mostrar estado com texto e ícone, mantendo a ação coerente com `can_sell`.
- **Do** verificar foco, redução de movimento, alvos de toque e quebra de linhas ao estender a fundação.
- **Do** aplicar a fundação às jornadas da etapa 4 e aos módulos da etapa 5 com evidência própria de cada superfície.

### Don't:
- **Don't** criar disponibilidade, métricas ou dados para preencher espaço visual.
- **Don't** trocar a família sem serifa por uma fonte ornamental ou reintroduzir a referência circular de fonte.
- **Don't** usar sombras de menu como padrão de cartões e métricas.
- **Don't** tratar a carteira herdada, a home ilustrativa ou o tema escuro como redesign completo ou modelo definitivo das próximas etapas.
- **Don't** assumir que os limites medidos nas superfícies da etapa 3 comprovam paridade de todas as páginas.

Não canonizado nem reparado nesta documentação: o limite de largura local dos Sheets diverge da largura observada; as jornadas herdadas e os tokens escuros ainda exigem revisão própria. São limites do artefato atual, não novas regras de identidade.
