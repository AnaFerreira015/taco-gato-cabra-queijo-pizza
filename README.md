# Taco Gato Cabra Queijo Pizza

Jogo online multiplayer para 2 a 8 pessoas, com salas por código, cartas especiais, efeitos sonoros, controles por teclado/toque e melhorias de acessibilidade POUR.

[Feito por Ana Ferreira](https://www.linkedin.com/in/anaferreira015/). Adaptação digital independente, sem afiliação ao fabricante do jogo original.

## Tecnologias e banco de dados

- React e TypeScript.
- Vinext (API de rotas compatível com Next.js, executada sobre Vite).
- Cloudflare Workers para a aplicação e API.
- **Cloudflare D1 (SQLite)** para as salas, jogadores e estado das partidas.
- Drizzle para o esquema e as migrações do banco.

Este pacote é independente da hospedagem do ChatGPT. Não contém credenciais, dados de partidas, banco de produção ou histórico Git. As versões das dependências estão fixadas no `package-lock.json`.

## Executar no computador

Instale Node.js 22.13 ou superior (Node 24 recomendado) e Git. No terminal, dentro da pasta extraída:

```bash
npm ci
npm run db:local
npm run dev
```

Abra a URL exibida no terminal (por padrão, http://localhost:5173). O banco de desenvolvimento é criado localmente em `.wrangler/state`; não é necessário autenticar na Cloudflare para esse uso. Use duas abas abertas separadamente para simular jogadores diferentes.

Não compartilhe a pasta `node_modules`, `.wrangler`, arquivos `.env` ou o conteúdo do banco. O `.gitignore` já ignora esses caminhos.

## Subir em um novo repositório no GitHub

1. Crie um repositório **vazio** no GitHub. Não marque as opções de criar README, licença ou `.gitignore` nesse passo: os arquivos do projeto já serão enviados pelo Git.
2. Abra o terminal na pasta que contém este README e o `package.json`.
3. Execute, substituindo a URL pelo endereço real do novo repositório:

```bash
git init
git add .
git commit -m "feat: adiciona jogo multiplayer Taco Gato Cabra Queijo Pizza"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
git push -u origin main
```

O commit será criado com o nome e e-mail configurados no seu Git. Se necessário, configure **neste repositório**, antes do commit:

```bash
git config user.name "Ana Ferreira"
git config user.email "SEU_EMAIL_DO_GITHUB"
```

O GitHub pode solicitar autenticação pelo navegador/Git Credential Manager. Não coloque tokens no código nem na URL do remoto.

## Publicar na sua conta Cloudflare

O multiplayer precisa de uma API e banco; GitHub Pages ou hospedagem somente estática não são suficientes.

1. Entre na Cloudflare e crie seu próprio banco:

```bash
npx wrangler login
npx wrangler d1 create taco-gato-cabra-queijo-pizza
```

2. Abra `wrangler.jsonc` e substitua o `database_id` de exemplo (`00000000-0000-4000-8000-000000000000`) pelo identificador retornado. Mantenha `binding` como `DB`. Se escolher outro nome de banco, ajuste também `database_name`.
3. Aplique as migrações e publique:

```bash
npm run db:remote
npm run deploy
```

O banco publicado começa vazio. Esta etapa cria uma instalação própria; não modifica o jogo hospedado anteriormente. O ID do banco não é uma senha; tokens de API devem ficar somente em segredos do provedor ou da automação de deploy.

## Verificações

```bash
npm run typecheck
npm test
npm run build
```

Para testar a API de uma instalação em execução:

```bash
node scripts/test-multiplayer.mjs http://localhost:5173
```

Esse teste cria uma sala de teste, simula duas pessoas e remove os jogadores ao terminar.

## Estrutura

- `app/page.tsx`: interface, conexão com a sala e preferências.
- `app/api/game/route.ts`: API das salas e validação das ações.
- `lib/game.ts`: baralho, turnos, tapas, penalidades, pausa e vitória.
- `lib/sounds.ts`: efeitos sonoros gerados no navegador.
- `components/accessible-dialog.tsx`: diálogo com gerenciamento de foco.
- `db/schema.ts` e `drizzle/`: esquema e migrações do D1.
- `wrangler.jsonc`: configuração da sua hospedagem e banco.
- `ACCESSIBILITY.md`: correções POUR, verificações e limites conhecidos.

## Comportamento e limites atuais

As cartas ficam no servidor; o navegador recebe apenas as contagens das mãos. Tokens aleatórios identificam cada jogador e ficam em `sessionStorage`. Recarregar a mesma aba preserva o acesso à sala. Abrir uma nova aba separadamente permite outro jogador.

As salas usam atualizações condicionais por revisão para evitar sobrescritas concorrentes. A sincronização consulta o servidor a cada 300 ms durante o jogo e a cada segundo no lobby. Não há WebSockets ou compensação de latência: conexões diferentes influenciam a ordem dos tapas. A modalidade é casual, sem ranking competitivo.

O anfitrião pode configurar 12, 30, 60 ou 120 segundos para reagir, ou remover o limite. Qualquer jogador pode pausar/retomar para todos. Sair ou remover alguém reinicia a mesa; fechar uma aba não remove automaticamente o jogador. O anfitrião pode remover quem perdeu a conexão.

As salas tornam-se inacessíveis após 24 horas sem ações, mas os registros não são removidos automaticamente. Esta versão não inclui limitação distribuída de requisições ou moderação para grande escala.

## Jogar contra IA

Crie uma sala e use **Adicionar IA** antes de começar. Cada clique adiciona um jogador controlado pelo servidor. São até 8 vagas no total: você e até 7 IAs, ou uma mistura de amigos e IAs. O anfitrião pode removê-las pela lista de jogadores e adicioná-las antes da revanche.

Todas as IAs usam a mesma lógica, com tempos de reação sorteados entre 1,3 e 3,2 segundos. Fazem os gestos especiais e disputam a vitória pelas mesmas regras. Não usam serviços externos, chaves de API ou modelos de linguagem. A pausa também suspende suas ações. O tempo sem limite não elimina a competição por reflexos contra elas.

As ações são processadas nas consultas à sala, com atualização atômica no D1. Mantenha uma sessão humana aberta; sem consultas a partida não avança em segundo plano. A latência pode afetar a disputa. Nenhuma migração adicional é necessária.

Validação da API com IAs (servidor local em execução): `node scripts/test-bots.mjs`.
