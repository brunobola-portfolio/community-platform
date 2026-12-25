# AGENTS.md — Community Platform

Plataforma white-label para associações, comunidades e instituições (associações culturais
e recreativas, clubes desportivos, juntas de freguesia, IPSS), construída pela
[BolaLabs](https://bolalabs.pt), titular do código. A **ARCVA** ([arcva.pt](https://arcva.pt)) é
cliente de referência e parceira (não titular) e corre a sua própria instância; o repositório não
tem conteúdo dela — o seed é uma associação fictícia e a identidade em runtime vem das settings
da BD (ver `docs/WHITE-LABEL.md`).

UI em Português (pt-PT), código e comentários em inglês.

## Comandos

```bash
npm run dev          # Frontend em http://localhost:3000 (deteta porta ocupada e pergunta)
npm run dev:kill     # Igual, mas mata logo o processo que estiver na porta
npx convex dev       # Backend Convex (terminal separado) — regenera convex/_generated
npm run dist         # build + validação + community-platform-dist.zip pronto para o servidor
npm test             # Vitest (lógica pura: rate limit, excertos, CSP, release, torneios, manuais)
npm run manual       # Manuais A4 com a marca de uma instância (docs/MANUALS.md)
```

- **Testes: só lógica pura e subtil** (`npm test`, Vitest, em `tests/`). Cobrem o token
  bucket do rate limit, o excerto das listas públicas, a CSP gerada, os helpers de texto, os
  tokens `ERR_*` e o guarda da release. Não há testes de componentes nem de Convex — o que
  depende de BD ou de render valida-se a correr a app. Ao mexer nessa lógica, o teste
  acompanha; para o resto, não inventar cobertura. A verificação mínima antes de dar por
  terminado: `npm run type-check` + `npm run lint` + `npm test` (+ `npm run build` para
  mudanças de build/config).
- `convex/_generated/` está **commitado** (recomendação oficial do Convex — sem ele o
  typecheck falharia num clone fresco). Nunca editar à mão; regenera-se com
  `npx convex codegen` ou automaticamente durante `npx convex dev`.

## Arquitetura (o que não é óbvio a ler um ficheiro)

- **Tudo é DB-first e o repo é genérico.** `settings` (tabela única) alimenta identidade
  (nome, nome completo, localidade, ano, hero, sede, textos da História), contactos,
  coordenadas, quotas, Sobre, redes e toda a config de IA. Hierarquia de fallback:
  BD (admin) → `process.env` (servidor) → `VITE_*` (build) → defaults em
  `utils/defaultSettings.ts`, que são uma associação FICTÍCIA ("ACR Vila Nova"). Nenhum
  ficheiro versionado nomeia a ARCVA ou pessoas reais; a instância real vive em três
  camadas gitignored: BD, `.env.production` (meta tags via `%VITE_*%` no `index.html`,
  plugin `siteMeta` do `vite.config.ts`) e `.brand/public/` (overlay de logos/fotos/OG,
  servido em dev pelo plugin `brandOverlay` e copiado para `dist/` pelo `npm run dist`).
  Única exceção, deliberada: a ARCVA é nomeada como cliente de referência no README,
  CHANGELOG, `metadata.json` e aqui — nunca em código, testes, seed, docs técnicas nem na
  LICENSE. O contacto público do projeto é sempre `bruno@bolalabs.pt`.
  Ver `docs/WHITE-LABEL.md`. Campo de identidade novo = schema + `settings.*` +
  `seedHelpers.updateSettings` + `types.ts` + defaults + `AdminIdentitySection`.
  Instâncias reais vivem em repositórios privados próprios (padrão e template em
  `docs/INSTANCE-REPO.md` + `templates/instance/`) — nunca commitar camadas de uma
  instância neste repositório.
- **A marca é dinâmica**: `settings.brandColor`/`accentColor`/`fontHeading`/`fontBody`/
  `fontMono`/`brandGuideUrl` (Admin > Definições > Marca). A partir da cor, em OKLCH
  (`utils/oklch.ts`, `colorScale.ts`): `brandPalette.ts` gera `brand-50…950` com AA corrigido e
  o token `brand-display` (títulos grandes, 3:1), `brandNeutrals.ts` os neutros tingidos que
  substituem **todo o `slate-*` e `dark-bg/surface`** (mesma luminância do slate, matiz da marca),
  `brandAccent.ts` a escala `accent-*` (vazia = dourado automático). `utils/brandTheme.ts` junta
  tudo; `components/BrandTheme.tsx` (acima do router) escreve as variáveis no `<html>` e carrega
  as fontes da lista curada `utils/brandFonts.ts`; os defaults do `index.css` cobrem o primeiro
  paint (teste falha se divergirem). Nunca escrever um hex de marca em código: usar `brand-*`,
  `accent-*` ou `rgb(var(--brand-600)/0.3)` em arbitrários; palavras de destaque em títulos
  grandes usam `text-brand-display`, gradientes `from-brand-display to-accent-600
  dark:to-accent-400`. `amber-*` e `accent-gold` ficam só para semântica (avisos, «Destaque»).
- **Modelos IA têm fonte única**: `convex/lib/aiDefaults.ts`. Tanto o frontend
  (`utils/defaultSettings.ts`) como as actions (`convex/ai.ts`) importam de lá — não
  duplicar strings de modelo em mais lado nenhum. Em OpenRouter o chat percorre
  `OPENROUTER_FALLBACK_MODELS` a cada falha (slug retirado, 429, 5xx) e só desiste em erro
  de credenciais (`isAuthError`), caindo depois para Gemini se houver `GEMINI_API_KEY`.
- **Tailwind 4, configurado em CSS** (`index.css`: `@theme`, `@custom-variant dark`,
  `@source`; plugin `@tailwindcss/vite`, sem `tailwind.config.ts` nem PostCSS). As cores de
  categoria vêm da BD como classe (`bg-*-500`, rótulo `bg-*-700`): a paleta autorizada vive em
  `utils/categoryColors.ts` e os tons gerados têm de estar na linha `@source inline(...)` do
  `index.css` — o teste `categoryColors` falha se faltar algum. Num `leading-*` explícito, o
  v4 respeita-o mesmo com `md:text-*` (o v3 deixava o tamanho responsivo sobrepor-se).
- **Identidade do assistente IA é dinâmica**: `convex/ai.ts` constrói o system prompt com
  `settings.siteName`/`address` (via `settings.getForAI`, que é um subconjunto explícito de
  campos — ao precisar de um campo novo numa action, adicioná-lo lá, não usar `getAdmin`).
- **Ações públicas de IA têm dois orçamentos**: bucket por utilizador ou por `sessionId` do
  browser mais um teto global anónimo (`ai:*:anonymous` em `convex/lib/rateLimit.ts`); o
  cliente nunca escolhe o modelo e `enableChatbot` é verificado no servidor, não só na UI. Dados de
  pagamento das quotas saem de `settings.getPaymentDetails` (requer sessão), nunca de `getPublic`.
- **Chaves de provedor são write-only**: aceites em `settings.update`, removidas de
  `getPublic`/`getAdmin` (substituídas por flags `has*ApiKey`). Nunca devolver segredos
  em queries. `GEMINI_API_KEY` vive só no deployment Convex, nunca em `.env`/bundle.
- **O chat é uma só chamada com consultas** (`convex/lib/aiChat/`): `run.ts` junta o prompt, o pedido
  em contínuo (`request.ts`, `sse.ts`) e até 3 voltas de ferramentas (`tools.ts` declara-as, `data.ts`
  lê a BD, sempre só o que é público; conteúdo de sócio decide-se pela sessão). Rota HTTP
  `POST /assistant/chat` (`route.ts`): só responde à origem `SITE_URL`, com ou sem `www` (ou `localhost` quando `SITE_URL`
  é local), e a CSP precisa de `https://*.convex.site`. O histórico que vem do browser é entrada não
  confiável. Não há classificador: pré-filtro regex de injection + regras no prompt. Dado novo para o
  assistente = ferramenta ou campo em `data.ts` + `shape.ts`, com teste.
- **`chatQuality`** (`fast|balanced|quality`) escolhe modelo e esforço em `OPENROUTER_CHAT_TIERS`/
  `GEMINI_CHAT_TIERS` (`aiDefaults.ts`); mudar uma opção mede-se antes com `node scripts/ai-bench.mjs`
  (perguntas fictícias em `scripts/ai-bench-data.mjs`). Erros de provider viram tokens estáveis `ERR_*`
  que o cliente traduz (`components/ai/assistantCopy.ts`): mensagens cruas nunca chegam ao cliente.
- **Multi-provedor** em `convex/lib/aiProvider.ts`: chat e enhanceText correm em gemini | openrouter |
  custom (OpenAI-compatível; `https` obrigatório, `http` só em `localhost`). A chave guardada só segue
  para o endereço para o qual foi gravada. TTS, imagem e geo são SEMPRE Gemini.
- **Permissões têm uma tabela só** (`convex/lib/permissions.ts`): `role` admin | staff | user; staff tem
  `profile` e, em `eventos`, `clubIds` opcional. `accessProblem` é a regra única por trás de
  `requireArea`, `requireAdmin` e do que as actions perguntam antes de agir. Uma pessoa limitada a
  clubes filtra-se com `inClubScope`: `undefined` é sem limite, lista vazia é nenhum clube.
  `mustChangePassword` fecha tudo menos o ecrã que troca a palavra-passe.
- **Clubes**: regras em `convex/lib/clubs/` (`ranking`, `season`, `similarNames`, `input`, `store`). O
  que o público vê no ranking passa sempre por `selectSeason(…, 'public', …)`.
- **Sorteios**: só há linha em `raffleTickets` para números vendidos. Regras puras em
  `convex/lib/raffles/`; o resultado nasce só em `raffleDraws.ts`, no servidor. Qualquer escrita num
  bilhete vendido passa por `amendTickets`. A página pública nunca recebe nomes nem telefones.
- **Divulgar** (`components/promo/`): cartaz, imagens e textos nascem no browser a partir do evento;
  nada é publicado nem enviado para fora.
- **`DataContext` é só o provider**: tipos em `context/data/types.ts`, wrappers de mutation
  em `context/data/use<Entidade>Actions.ts` (um hook por domínio, devolve `ActionResult`).
  Actions IA: `convex/ai.ts` (chat), `aiMedia.ts` (TTS, imagem), `aiText.ts` (geo,
  enhance), helpers em `lib/aiShared.ts`.
- **Listas públicas vs backoffice**: `DataContext` expõe `events`/`posts`/`sponsors` (só
  publicados/ativos) e `adminEvents`/`adminPosts`/`adminSponsors` (tudo, via `listAll`). Não misturar.
- **Email tem tabela e separador próprios** (`emailSettings`, `emailLogs`, Admin › Email):
  Brevo/Resend/Postmark por HTTP, Microsoft 365 por Graph (token client-credentials + `sendMail`)
  e SMTP via Nodemailer em `convex/emailDelivery.ts` (`"use node"`). Cada entrega leva um
  `deliveryToken`: só a corrida com o token atual envia, e `recoverStuck` (cron 15 min) retoma
  linhas presas em `sending`. Enviar = `queueEmail` (`convex/lib/email/queue.ts`) dentro da mutation que causa o
  email: renderiza o modelo, regista e agenda a entrega; nunca falha a mutation. Os momentos
  vivem em `lib/email/notify.ts`; modelos puros e testados em `lib/email/templates.ts` +
  `layout.ts` (HTML em tabelas, tudo escapado). Configuração: BD → env (`resolveEmailConfig`);
  chaves só de escrita (`has*`). Email novo = `kinds.ts` + modelo + chamada em `notify.ts` +
  guia em `content/help/email.ts`.
- **Inscrições têm uma porta só**: `insertRegistration` (`convex/lib/registrationRules.ts`) serve
  sócios, convidados e a Direção (`addByAdmin`: confirmada, email opcional, ignora fecho/prazo mas
  não a lotação). Equipas (`teamSize` ≥ 2) contam como uma vaga; prazo em `registrationDeadline`.
  O cliente decide botões com `utils/registrationState.ts`, que espelha `closedReason`.
- **Torneios vivem por cima de um evento** (`tournaments`, `tournamentTeams`, `tournamentMatches`;
  um por evento). Regras, sorteio, quadro e classificação são lógica pura em
  `convex/lib/tournament/` (`engine` sobre um `TournamentState`; o servidor aplica as diferenças com
  `change` em `store.ts`; formatos em `presets`, desempates em `tieBreaks`), partilhada pelo servidor,
  pelo backoffice (`pages/admin/tournaments/`), pela página pública `/events/:slug/torneio`
  (`pages/Tournament.tsx`, modo `?ecra=1`) e pelas impressões (`utils/tournamentPrint.ts`); as
  derivações de vista estão em `utils/tournamentView.ts`. A Sueca da ARCVA ordena pelo total de
  pontos e cada encontro soma jogos × 120 (`fixedTotal`). Formato e pontuação só mudam antes do
  sorteio; `generate` só corre com o calendário vazio e `reset` exige `discardResults` se houver
  resultados. Corrigir no quadro recusa-se se a ronda seguinte já tiver resultado (`propagate`).
  As equipas importam-se das inscrições confirmadas (`registrationId`); `registrationEdits`
  corrige uma inscrição e a equipa ligada. O público só vê nomes de jogadores com `showPlayers`.
  O ecrã do pavilhão e as folhas das jornadas levam um QR da página ao vivo (`utils/qr.ts`, um
  só `<path>` SVG, sem imagens); a etiqueta pública vem de `publicPhase` (só fica «Ao vivo» com o
  primeiro resultado). Anular, desistência, refazer sorteio e terminar pedem `ConfirmAction`.
  Um isento é `status: "bye"` com vencedor; o texto do passo seguinte vem de `phaseOf`; o pódio de
  `finalPlacings` (empatados partilham o lugar); empate absoluto na última vaga exige `picks` em
  `startKnockout`. Mexer no motor = correr as simulações de `tests/support/tournamentSim.ts`.
- **Quadros de quem perde** são `stage: "consolation" | "complementary"` (`SIDE_STAGES`, `consolation.ts`):
  a consolação recebe quem não passa (ou perde o 1.º jogo na eliminatória direta), a complementar quem
  perde o 1.º jogo da consolação. `phaseOf(...).draws` diz quais já se podem sortear; corrigir um
  resultado que muda quem perdeu desfaz o sorteio seguinte. Nomes ao utilizador: **Principal**,
  **Consolação**, **Complementar**, e **Série** (`poolName`) nos grupos com barragem. As regras em
  palavras simples nascem só em `utils/tournamentHowTo.ts` (página pública, televisor, folha, assistente).
  Parceiros à sorte: `lib/tournament/melee.ts`; a equipa guarda de quem veio, para se desfazer.
- **Manuais impressos são dados**: `content/manuals/` junta guias de `content/help/` por id com
  capítulos próprios; `npm run manual -- <id> --brand <json> --shots <pasta>` gera HTML A4 com a
  marca da instância (`brand/manual.json` no repositório da instância). Ver `docs/MANUALS.md`.
- **Os filmes do produto são código**: `media/src` captura a instância demo com Playwright (`stages.mjs`,
  uma etapa por momento), compõe em HTML (`film.html`, `timeline.mjs`) e sintetiza a música
  (`audio.mjs`). O filme dos torneios vive na raiz, o do clube de petanca em `petanca/`, o da consolação
  em `consolacao/` (cenas 3D em three.js, uma renderização de cada vez), com o desenho
  comum em `shared/` e a lista em `films.mjs`; `square.mjs` corta o clipe quadrado para as redes. Só com
  a associação fictícia e um deployment dev: a primeira etapa apaga o evento do filme. Ver `media/src/README.md`.
- **Datas de eventos** guardam-se sem fuso (hora da sede). No servidor lêem-se com
  `parseEventDate` (`convex/lib/time.ts`, `Europe/Lisbon`); no cliente, "próximo/realizado"
  vem só de `utils/eventTime.ts`. Nunca `new Date(event.date)` para decidir prazos no servidor.
- **Metadados por página**: cada página pública usa `components/PageMeta.tsx` (título,
  canonical, og). O `index.html` não declara canonical nem `og:url`.
- **Motor de imagem** (`convex/lib/aiImage.ts`): sem escolha do admin, NanoBanana (Gemini)
  sempre que há `GEMINI_API_KEY` — ~0,07 $ e ~10 s por cartaz, contra ~0,23 $ e ~2 min do GPT
  Image 2; GPT Image via OpenRouter só é o default quando é o único motor com chave
  (`preferredImageEngine`, regra repetida em `aiStudioInfo.capabilities`); o outro é o
  fallback automático e `fallbackReason` explica a troca (sem saldo, limite, timeout). O
  prompt do cartaz assina com `siteName` e proíbe nomes, brasões e slogans inventados.
- **Custo de cada chamada de IA** fica em `aiUsageLogs.costUsd` (+ `feature`, nome visível no
  painel): OpenRouter devolve o preço real (`usage: { include: true }` → `usage.cost`); Gemini
  direto estima-se a partir de `usageMetadata` com `GEMINI_PRICES` (`aiDefaults.ts`, com data).
  Matemática pura em `convex/lib/aiCost.ts`, agregados em `lib/aiUsageStats.ts`; logar sempre
  via `logAiUsage` (`lib/aiShared.ts`). Linhas antigas sem custo mostram "—", nunca 0.
  `settings.aiMonthlyBudgetUsd` só avisa (0 limpa o campo), nunca bloqueia.
- **Catálogo de modelos Gemini** (`GEMINI_*_MODELS` em `convex/lib/aiDefaults.ts`) alimenta
  os selects do admin, o Media Studio e `aiProviderTools.listModels` — uma lista, três ecrãs.
- **O seed é a demonstração do produto**: `convex/mockData.ts` gera datas de eventos relativas
  ao dia em que corre (`inDays`), inclui formulários de inscrição e álbuns, e a identidade é a
  associação fictícia "ACR Vila Nova" — capturas, vídeo e README usam esta instância, nunca um
  cliente. Não há registo livre: as contas nascem em Acessos (`access.grant`, sempre
  com `role`) ou no `/setup` enquanto não houver admin; o callback `afterUserCreatedOrUpdated`
  em `convex/auth.ts` recusa qualquer outro sign-up. O nome da conta alimenta o cartão de sócio
  e a saudação do backoffice.
- **Dados reais de uma instância nunca entram aqui**: as migrações com conteúdo real
  (`migrations.ts`) vivem no repositório privado da instância, não em `convex/`.
- **Erros de mutation chegam ao utilizador**: os wrappers devolvem `ActionResult`; o
  `Admin.tsx` traduz o texto com `pages/admin/errors.ts` (`describeActionError`) em vez de
  mostrar "erro de validação" ou o dump do validador.
- **Centro de ajuda é conteúdo em dados**: guias em `content/help/` (tipados, `{siteName}` resolvido
  no render), lidos pelo separador Ajuda do backoffice, pelo "Como funciona" de cada separador
  (campo `tab`/`relatedTabs`) e pela página pública `/ajuda` (audience `socio`). Ao mudar um
  botão, separador ou fluxo, atualizar o guia no mesmo commit; capturas/vídeos em `public/help/`
  vêm só da instância demo fictícia (o teste `helpSearch` falha se um ficheiro referido faltar).
- **Upload de imagens**: sempre Convex storage (`files.generateUploadUrl` + `files.getUrl`)
  via MediaStudio — nunca base64 em documentos. O MediaStudio devolve um URL (vai para o
  campo `external*`), mas as queries preferem o id de storage (`photo`, `image`, `logo`…)
  quando existe. Por isso todo o `update` com imagem passa por `reconcileImageUpdate`
  (`convex/lib/cascade.ts`): um URL novo, ou `''` para remover, liberta o ficheiro guardado.
  Sem isso, a gravação passa e a imagem antiga continua a aparecer. O formulário reenvia os
  campos em bruto que carregou, e valores iguais aos guardados contam como intocados.
- **Registo de uploads** (`uploads`, `convex/lib/uploads.ts`): `files.getUrl` e a imagem da IA
  registam cada ficheiro com o seu URL. Os `create` chamam `retainUrl`, o `update` troca via
  `reconcileImageUpdate` e os deletes libertam (`cleanupStorageOnDelete(..., [external*])`).
  O ficheiro só é apagado quando nenhum registo o usa, por isso um duplicado conta como segunda
  referência. Uploads nunca gravados saem no cron diário ao fim de 48 h. Entidade nova com
  imagem = os três pontos (create, update, delete); sem eles, um ficheiro substituído fica no
  storage para sempre.
- **Admin sem comandos**: BD sem admin redireciona qualquer acesso para o wizard `/setup`.
  Depois disso, acessos geridos no backoffice (separador Acessos, `convex/access.ts`): conta nova
  com palavra-passe temporária mostrada uma vez, mudar tipo, repor palavra-passe, remover;
  cada pessoa muda a sua em "Alterar palavra-passe". Palavras-passe nunca seguem por email.
  Fallback CLI: `npx convex run --prod access:grantFromCli '{"email":"…","role":"admin"}'`; para
  remover (ex.: uma conta temporária de verificação), `access:removeFromCli '{"email":"…"}'`.

## Regras Convex (obrigatórias)

- Mutations do backoffice: primeira linha `await requireArea(ctx, area)` (ou `requireEventAccess`
  quando pendem de um evento); `requireAdmin(ctx)` só para chaves, acessos e definições. Mutations de
  user: `await requireAuth(ctx)`. Queries públicas sem guard; queries "soft" usam
  `getAccess(ctx, area)` e devolvem `[]`/`null` a quem não tem acesso, em vez de throw.
- `.withIndex()` em vez de `.filter()`; `v.union(v.literal(...))` para enums.
- `??` para defaults booleanos, nunca `||`.
- Inputs validados com `validateMaxLength()`/`validateEmail()` de `convex/lib/validation.ts`;
  rate limiting em mutations públicas via `convex/lib/rateLimit.ts` (token bucket).
- Cascade delete + storage cleanup via `convex/lib/cascade.ts`
  (`cleanupStorageOnDelete`/`reconcileImageUpdate`) ao apagar/atualizar entidades pai. Tabela nova com
  ficheiro entra em `FILE_TABLES` (`lib/fileUse.ts`) e usa `claimUpload`/`retainUrl` no `create`.

## Standards de código

- Function components only, PascalCase, props interface `{ComponentName}Props`.
- Nunca `any` — preferir `unknown` ou inferência. Type imports: `import type { X }`.
- Interfaces partilhadas em `types.ts`; `.tsx` para componentes, `.ts` para utilitários.
- Ordem de imports: React → terceiros → componentes locais → hooks/context → types.
- Ficheiros < 300 linhas, funções < 50 linhas; ordem: imports → constantes → helpers → export.
- Proibido: inline `style={{}}`, class components, mutação direta de estado, componentes
  aninhados, hooks condicionais, comentários conversacionais.

## Styling

- Tailwind exclusivamente; `cn()` de `utils/cn.ts` para classes condicionais.
- Tema claro + escuro (`darkMode: 'class'`, default escuro em `hooks/useTheme.ts`),
  estética glassmorphism. Toda a cor que assume fundo escuro precisa de par light:
  `bg-white dark:bg-dark-surface`, `text-slate-900 dark:text-white`.
- Exceções dark-only nos dois temas: texto sobre fotos com overlay, cartão de sócio,
  backoffice `/admin` e `/setup`.
- Radius: `rounded-xl`/`rounded-2xl`/`rounded-3xl`. Foco visível:
  `focus-visible:ring-2 focus-visible:ring-brand-500` em todos os interativos.
- Lightbox partilhado: `components/ui/Lightbox.tsx` (controlado por index).
- Diálogos: SEMPRE `components/ui/Modal.tsx` com os slots `icon`/`eyebrow`/`title`/
  `description`/`footer` — nunca recriar cabeçalho, banner informativo ou barra de ações
  dentro do corpo; o submit de um formulário vive no footer via `<form id>` + `form=`.

## Acessibilidade e performance

- Debounce 500ms em pesquisa; lazy load de modais/páginas pesadas; paginação em datasets
  grandes; `React.memo`/`useMemo` com moderação.

## Comentários

- Explicar PORQUÊ, não O QUÊ. Sem emojis, sem pontos de exclamação, sem tom de LLM.
- JSDoc apenas para tipos complexos.

## Ficheiros e artefactos

- NUNCA criar mocks/stubs, nem PNGs/JPGs/temporários na raiz do projeto.
- Screenshots → `.artifacts/screenshots/` · docs de agentes → `.artifacts/docs/` ·
  logs → `.artifacts/logs/` (tudo gitignored).
- **Entregáveis longos não vão para o chat.** Guias, runbooks, relatórios ou planos com
  mais de ~60 linhas escrevem-se num ficheiro em `.artifacts/docs/` (e, em agentes que o
  suportem, publicam-se como página/Artifact); a resposta leva o link e um resumo curto.
  Textos pequenos e decisões ficam na conversa.
- Perguntar antes de mudanças arquiteturais.
- NUNCA commitar `.env`, `.env.local` ou ficheiros com segredos.

## Documentação

- [README.md](README.md) (EN) / [README.pt.md](README.pt.md) — visão geral e setup
- [DEPLOY.md](DEPLOY.md) (IIS/Windows) / [DEPLOY-VPS.md](DEPLOY-VPS.md) (Linux/nginx)
- [docs/WHITE-LABEL.md](docs/WHITE-LABEL.md) — checklist para lançar uma nova associação
- [docs/INSTANCE-REPO.md](docs/INSTANCE-REPO.md) — lançar e operar uma instância (repo privado + deploy automático)
- [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) — tokens, tipografia, padrões de UI
- [docs/MANUALS.md](docs/MANUALS.md) — gerar manuais impressos e acrescentar novos
- [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CHANGELOG.md](CHANGELOG.md)
