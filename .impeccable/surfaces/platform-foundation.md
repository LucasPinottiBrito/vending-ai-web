# Fundação visual — etapa 3

Modo: Operate. Construção em código. O usuário delegou a direção própria em 08/11/2026; não há referência de marca a seguir. O contrato cobre o sistema compartilhado, catálogo de máquinas e painel administrativo. Jornadas completas ficam nas etapas 4–5.

## Direção

Sete sistemas considerados, ordenados por ressonância: sinalização de estações; etiquetas de prateleira; recibo de compra; quadro de operações; sinalização de campus; painel de seleção de máquina; aplicativo de comércio de bairro. Famílias: orientação espacial, comércio e informação operacional. A atribuição `3c9cced2`, índice 5, corresponde a **sinalização de campus**. A delegação expressa do usuário substitui uma nova rodada de aprovação de direção. Nenhum mockup foi aprovado.

Superfícies claras para uso no celular em ambientes iluminados; grafite para leitura; verde profundo para destinos e ações. Geist sem serifa, títulos moderados, números tabulares, bordas finas e raio 12px. Ponto de decisão antes de cada ação. Marca contida, localização evidente, estado textual além da cor.

Desafiantes avaliados em identificação do público e clareza do produto: espécime bitmap (declinado, identificação baixa e leitura pior; incorporar disciplina de escala); manual com abas (declinado, identificação baixa e informação escondida; incorporar destinos persistentes); catálogo de personagens (declinado, identificação baixa e prioridade errada; incorporar consistência de estados); atlas estelar (declinado, identificação baixa e compra distante; incorporar hierarquia de dados); sinalização aeroportuária (competitivo na clareza, identificação inferior ao campus; manter como referência de orientação, não copiar amarelo); campo de códigos (declinado, identificação baixa e leitura pior; incorporar alinhamento de números). Esses aumentos de disciplina pertencem à direção escolhida, sem importar seus materiais.

## Primeiro viewport

Catálogo: cabeçalho estável, título e orientação de QR em uma faixa ampla, lista real de máquinas com localização, disponibilidade e ação. Sem saldos ou produtos inventados. A área vazia pertence à lista real. Desktop 1440px, coluna de conteúdo 1152px; celular 360px, margem 16px. Admin: barra global, navegação verde à esquerda, título e dados reais em uma grade de leitura; no celular o menu administrativo abre sob demanda e o conteúdo começa imediatamente.

## Interação e movimento

Assinatura: o destino ativo permanece marcado em cada navegação por perfil e se mantém ao acessar rotas filhas; menus móveis fecham ao escolher um destino. Transições curtas de cor e revelação do menu; sem animação em dados ou disponibilidade. Respeitar redução de movimento. Foco visível, Escape e retorno do foco nos menus. Alvos principais de 44px.

## Invariantes e verificação

Admin apenas para ADMIN autenticado em desktop, menu móvel e dropdown. Snapshot inicial de sessão preservado; nenhuma leitura de localStorage durante SSR. API continua decidindo autorização, dinheiro e can_sell. Não publicar comandos MQTT, cobrar ou alterar dados de negócio. Nenhuma URL removida. Comparar capturas antes/depois, fonte computada, teclado, overflow em 360px e estados visitante/cliente/admin. Executar lint, TypeScript, build e Playwright. Sistema final documentado em DESIGN.md e design.json.
