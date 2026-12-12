# Acessibilidade — revisão POUR

Referência: WCAG 2.2, níveis A e AA. Este registro descreve as correções e seu escopo; não é uma declaração de conformidade integral.

## Perceptível

- Cartas expõem um único nome acessível. Ilustrações decorativas não são anunciadas.
- Uma região de status comunica carta, palavra, turno, pilha, mão, resultados e pausa. O contador não interrompe a leitura a cada segundo.
- Gestos selecionados usam nome, estado pressionado e marca de seleção; turnos também têm texto.
- Textos usam unidades relativas; campos e botões têm bordas reforçadas. Layout inclui telas estreitas e cores forçadas.
- Efeitos sonoros podem ser desligados e não são a única forma de comunicar eventos.

## Operável

- Link para pular ao conteúdo; navegação nativa de teclado, foco visível e botões com áreas de pelo menos 44 px.
- Enter e Espaço ativam o botão focado. Atalhos rápidos são opcionais, desligados inicialmente e limitados ao foco na própria mesa.
- Diálogos nativos isolam o fundo, mantêm o ciclo de Tab, fecham com Escape e restauram o foco ao acionador.
- Ações de jogo preservam o foco enquanto aguardam resposta. Mudanças de tela direcionam o foco ao título.
- Tempo de reação configurável antes da partida: 12, 30, 60, 120 segundos ou sem limite. Qualquer jogador pode pausar/retomar; o servidor congela o prazo e bloqueia jogadas durante a pausa.
- Preferência de movimento reduzido é respeitada.

## Compreensível

- Nome e código têm rótulos, instruções de formato e erros associados ao campo com foco para correção.
- Regras explicam tempo, pausa, atalhos e as consequências de sair/remover jogadores.
- Preferências são salvas por navegador; a mudança de tempo é compartilhada com a sala.

## Robusto

- HTML semântico: cabeçalho, navegação, conteúdo principal, rodapé, listas, fieldset/legend, controles nativos e dialog.
- Estados de botão e regiões de status são expostos por ARIA. Não há dependência de emojis para identificar uma carta.
- Salas antigas sem as novas propriedades continuam funcionando com o tempo padrão.

## Validação e limites

- TypeScript e testes de regras, inclusive ampliação/desligamento do prazo, pausa, retomada e compatibilidade com salas existentes.
- Verificação manual no Chrome: diálogo com ciclo de Tab e retorno de foco, erros de formulário, teclado, atalhos opcionais e pausa compartilhada em duas sessões.
- Início, lobby, partida e diálogo verificados em viewport de 320 px (305 px úteis com barra de rolagem), com texto a 200% e espaçamento de 1,5 entre linhas, 0,12 em entre letras e 0,16 em entre palavras. Após os ajustes, a largura de rolagem ficou igual à largura útil. A carta ampliada também não apresentou transbordamento interno.
- Inspeção de controles visíveis: nenhum alvo menor que 24 × 24 px na tela de partida; botões principais têm no mínimo 44 px. Cálculo de contraste a partir dos estilos da tela de partida não encontrou texto ativo abaixo de 4,5:1 (3:1 para texto grande). Não equivale a auditoria automatizada completa de todas as telas.
- A verificação da árvore de acessibilidade não substitui testes com NVDA, JAWS, VoiceOver, controle por voz e usuários. Esses testes ainda são necessários para uma avaliação completa de conformidade.
- A disputa pelo último tapa continua essencial à modalidade atual. Remover o prazo não elimina diferenças de reflexo, tecnologia assistiva ou conexão. Não há modalidade alternativa sem competição por velocidade nesta versão.

Referências: https://www.w3.org/TR/WCAG22/ ; https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html ; https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html ; https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html

## Jogadores controlados pelo computador

O botão Adicionar IA é operável por teclado. Cada IA aparece com o rótulo textual Computador. As IAs respeitam a pausa e as regras de gesto e vitória; continuam disputando por reflexos mesmo quando o limite de tempo é desligado. Os tempos de reação variam entre 1,3 e 3,2 segundos, sem modos de dificuldade.

## Tema e telas pequenas

O seletor Tema no cabeçalho permite escolher “Seguir o sistema”, “Claro” ou “Escuro”. A primeira opção acompanha o tema do dispositivo. A escolha fica no navegador e pode ser alterada durante a partida. Em telas pequenas, a lista de jogadores pode ser expandida e recolhida pelo botão que informa a quantidade de participantes e de cartas do usuário. A partida mantém os controles de gesto e de ação próximos à carta central.
