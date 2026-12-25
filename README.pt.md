<div align="center">

# Community Platform

### A casa digital autogerida para associações, comunidades e instituições

<img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white&labelColor=0f172a" alt="React 19" />
<img src="https://img.shields.io/badge/TypeScript-5%20strict-3178C6?logo=typescript&logoColor=white&labelColor=0f172a" alt="TypeScript 5" />
<img src="https://img.shields.io/badge/Vite-8%20(Rolldown)-646CFF?logo=vite&logoColor=white&labelColor=0f172a" alt="Vite 8" />
<img src="https://img.shields.io/badge/Convex-realtime-EE342F?labelColor=0f172a" alt="Convex" />
<img src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white&labelColor=0f172a" alt="Tailwind CSS" />
<img src="https://img.shields.io/badge/Gemini_AI-multi--provedor-4285F4?logo=google&logoColor=white&labelColor=0f172a" alt="Gemini AI" />
<img src="https://img.shields.io/badge/licen%C3%A7a-MIT-7fc528?labelColor=0f172a" alt="MIT" />
<a href="https://github.com/brunobola-portfolio/community-platform/actions/workflows/ci.yml"><img src="https://github.com/brunobola-portfolio/community-platform/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>

Plataforma comunitária white-label para associações, clubes, juntas de freguesia, IPSS e
outras instituições locais: backend serverless em tempo real, assistente IA que responde
com o conteúdo publicado da própria organização (RAG) e um backoffice completo para a
direção gerir tudo — eventos, notícias, sócios, quotas, galerias — sem programador.

**Cliente de referência e parceira:** [arcva.pt](https://arcva.pt), o portal da ARCVA,
associação cultural e recreativa portuguesa, corre a sua própria instância desta plataforma.
**Página do produto:** [bolalabs.pt/pt/community-platform](https://bolalabs.pt/pt/community-platform).

[Funcionalidades](#funcionalidades) · [Instalação](#instalação) · [Arquitetura](#arquitetura) · [Assistente IA](#assistente-ia) · [White-Label](#lançar-o-teu-portal) · [Deploy](#deploy-para-produção)

[English](README.md) · **Português**

</div>

---

### Formas de a usar

Isto não é SaaS: não há registo, não há tenant e não há plano de subscrição. Ou corres a
plataforma tu próprio, ou pedes à BolaLabs para a correr por ti.

| Opção | O que significa |
| --- | --- |
| **Autoalojamento** | Clonar o repositório e fazer deploy no teu projeto Convex e no teu servidor. Gratuito e MIT, sem contrato com ninguém. |
| **Alojamento gerido pela BolaLabs** | A pedido, a [BolaLabs](https://bolalabs.pt) instala, aloja e opera a tua instância — deploys, atualizações e backups incluídos. |
| **Desenvolvimento à medida** | Funcionalidades, integrações ou design específicos da tua organização, sobre o mesmo código. |

### Quem deve ler o quê

| Se és… | Começa aqui |
| --- | --- |
| Qualquer pessoa — técnica ou não | Esta página, de cima a baixo (~5 minutos) |
| Developer a configurar localmente | [Instalação](#instalação) → [Comandos](#comandos) |
| A lançar o portal de outra organização | [White-Label](#lançar-o-teu-portal) → **[docs/WHITE-LABEL.md](docs/WHITE-LABEL.md)** |
| A operar instâncias para clientes (repo privado + deploy automático) | **[docs/INSTANCE-REPO.md](docs/INSTANCE-REPO.md)** + [templates/instance/](templates/instance/) |
| A fazer release ou deploy | [Deploy](#deploy-para-produção) → **[DEPLOY.md](DEPLOY.md)** (IIS) / **[DEPLOY-VPS.md](DEPLOY-VPS.md)** (nginx) |
| A alterar UI / design visual | **[docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)** |
| Um agente de IA | **[AGENTS.md](AGENTS.md)** (guia canónico) + [CLAUDE.md](CLAUDE.md) |

## Veja: um torneio do evento ao pódio

[![Community Platform: veja o filme, do evento ao pódio](media/poster.png)](https://youtu.be/A_gjFSsVBX4)

[Ver o filme no YouTube](https://youtu.be/A_gjFSsVBX4) (2 minutos, com som; ou
[descarregar o MP4](media/community-platform-film.mp4)). Um torneio do princípio ao
fim: a Direção cria o evento e a notícia, um convidado inscreve a dupla no telemóvel, a Direção
confirma, acrescenta uma dupla que se inscreveu por telefone e marca quem pagou, escolhe o formato,
sorteia, imprime as folhas, lança os resultados, e o televisor do pavilhão e os telemóveis seguem a
classificação até ao pódio. Cada imagem é a plataforma verdadeira com a associação fictícia da
demonstração; a música é sintetizada de raiz. Gera-se de novo com os scripts em
[`media/src`](media/src/README.md).

### A vida de um clube de petanca

[![Community Platform: um clube de petanca, dos treinos ao pódio](media/petanca-poster.png)](media/community-platform-petanca.mp4)

[Descarregar o segundo filme](media/community-platform-petanca.mp4) (78 segundos): a página do clube,
o acesso de quem o gere, um torneio de petanca, cartazes para as redes, resultados em dois toques, o
televisor, o sorteio de prémios e o ranking da época.

### Todos jogam até ao fim

[![Community Platform: principal, consolação e complementar](media/consolacao-poster.png)](media/community-platform-consolacao.mp4)

[Descarregar o terceiro filme](media/community-platform-consolacao.mp4) (72 segundos): o que acontece a
quem perde. Dezasseis bolas na terra batida separam-se no quadro principal, na **consolação** e na
**complementar**; depois a plataforma conduz os três, no telemóvel, no televisor e nos diplomas. As
cenas de petanca são 3D feitas por código; os ecrãs são a plataforma verdadeira.

## Screenshots

Todos os ecrãs abaixo são da associação de demonstração que vem no repositório (`npx convex
run seed:seed`), sem marca de nenhum cliente. A visita guiada de um minuto está na
[página do produto](https://bolalabs.pt/pt/community-platform).

| Portal público (escuro) | Eventos com inscrições |
|:---:|:---:|
| ![Home, tema escuro](docs/assets/home-dark.png) | ![Página de eventos](docs/assets/events.png) |

| Inscrição sem conta | Inscrições: confirmar, lista para a porta, Excel |
|:---:|:---:|
| ![Formulário de inscrição](docs/assets/event-registration.png) | ![Separador Inscrições](docs/assets/admin-registrations.png) |

| Assistente IA com base no conteúdo do portal | Área de sócio: cartão digital e quotas |
|:---:|:---:|
| ![Assistente IA](docs/assets/ai-assistant.png) | ![Área de sócio](docs/assets/member-area.png) |

| Dashboard do backoffice | Lista de eventos: pesquisa, filtros, ordenação |
|:---:|:---:|
| ![Dashboard admin](docs/assets/admin-dashboard.png) | ![Eventos no admin](docs/assets/admin-events.png) |

| Estúdio de IA: uma frase dá o evento com cartaz | Ajuda no próprio site: guias, vídeos, "Como funciona" |
|:---:|:---:|
| ![Estúdio de IA](docs/assets/ai-studio.png) | ![Centro de ajuda](docs/assets/admin-help.png) |

## Sobre

Associações culturais e recreativas, clubes desportivos, juntas de freguesia, IPSS e outras
instituições locais dependem quase sempre de um voluntário com conhecimentos técnicos — e
param quando essa pessoa sai. Esta plataforma elimina a dependência: depois do deploy
inicial, **tudo se gere no painel de administração**. Eventos com formulários de inscrição
dinâmicos, notícias com editor rich text, equipa, galerias, quotas de sócios, documentos,
notificações, definições do site e o próprio assistente IA — tudo DB-first, tudo editável
pela direção.

**Nada neste repositório nomeia uma organização real.** O seed demo é um clube fictício;
uma instância real vive em três camadas privadas que nunca chegam ao git — a base de dados
(painel admin), um `.env.production` gitignored para as meta tags de build, e um overlay
`.brand/` gitignored para logos, fotos e OG image. Um deployment novo torna-se a *tua*
organização preenchendo as definições no admin, não fazendo fork do código. Ver
[docs/WHITE-LABEL.md](docs/WHITE-LABEL.md).

### Nasceu de uma necessidade real

A plataforma começou como o novo portal da **ARCVA** — uma associação recreativa e
cultural portuguesa — construído pela [BolaLabs](https://bolalabs.pt) para substituir um
site estático que ninguém conseguia atualizar. Cresceu para produto genérico, ao serviço de
qualquer organização comunitária, e a ARCVA continua a ser a sua **parceira fundadora e
cliente de referência**: cada funcionalidade corre primeiro em produção para uma comunidade
real.

## Funcionalidades

### Portal público

| Página | Destaques |
|--------|-----------|
| **Home** | Hero animado, stats em tempo real, action areas, bento grid de notícias, carousel de eventos, marquee de parceiros |
| **História** | Timeline vertical editável (milestones geridos no admin), galeria de fotos históricas, sócios fundadores |
| **Sobre** | Geo-assistente IA, mapa interativo, pilares de valores, formulário de contacto |
| **Equipa** | Corpos sociais por tabs, fotos, hierarquia |
| **Eventos** | Página própria por evento com o cartaz inteiro; inscrição **sem conta**, por pessoa ou **por equipa**, com lugares, preço, prazo e perguntas do evento; confirmação **por email**; partilha no WhatsApp/Facebook com o cartaz na pré-visualização; export de calendário (Google + ICS); **página do torneio ao vivo** (classificação, jornadas, quadro, pódio) com modo ecrã para o televisor do pavilhão e um **código QR** no televisor e nas folhas impressas que a abre em qualquer telemóvel |
| **Clubes** | Página por clube ou secção (petanca, teatro, futsal…): horário dos treinos, local, contactos, regulamento, eventos e torneios, e um **ranking da época** opcional |
| **Sorteios** | Prémios, números por vender e o resultado de cada sorteio; os nomes de quem comprou nunca saem do backoffice |
| **Blog** | Artigo destaque, filtros por categoria com contagem, pesquisa |
| **Post** | Leitura imersiva, TTS "Ouvir Artigo", tags, bio do autor, recomendados |
| **Galeria** | Álbuns com lightbox, navegação por setas/teclado |
| **Área Sócio** | Cartão digital 3D, estado da quota, instruções de pagamento (MB WAY/IBAN/Multibanco), **as minhas inscrições** (estado, «Não posso ir»), documentos privados, notificações |
| **404** | Página estilizada com navegação de retorno |

### Assistente IA

- **A resposta aparece enquanto é escrita**, quase sempre em menos de um segundo, com parar, repetir e sugestões
- **Vai procurar**: o modelo pede ao servidor a agenda, um evento, os resultados de um torneio, os
  clubes, as notícias ou os guias de ajuda, por isso responde com o que está publicado agora
- **Três opções em vez de uma lista de modelos**: Rápido, Equilibrado e Qualidade, cada uma com o
  custo por mil perguntas e um botão **Testar** que funciona antes de guardar. As opções foram
  escolhidas a medir modelos com `scripts/ai-bench.mjs`
- Fica nos assuntos da associação: um filtro trava quem tenta mudar-lhe as regras e o modelo
  recusa o resto; os links das respostas só levam a páginas do site
- TTS em português (Gemini TTS); temas, instruções extra e modelos definidos pela direção
- **Identidade dinâmica**: o assistente apresenta-se com o nome do site vindo das settings

### Painel de administração — 22 separadores, com os nomes que uma direção usa

Todas as listas têm pesquisa (`/`), filtros com contagens ao vivo, ordenação e contador de resultados.

Início (o que está por tratar) · Página inicial · Eventos (editor visual, cartaz otimizado no
browser, inscrições por pessoa ou por equipa, prazo, torneios) · **Inscrições** (confirmar todas
as pendentes de uma vez, acrescentar quem ligou, abrir ou fechar inscrições, lista para a porta
pronta a imprimir, Excel com as equipas e as perguntas do evento, copiar emails, corrigir uma
inscrição) · **Clubes** (página, calendário, contactos, ranking da época) · **Torneios** (Sueca,
futsal, chinquilho, petanca, snooker, matraquilhos ou outro: liga, grupos e eliminatórias ou
eliminatória direta; na petanca também jornadas com fase final, séries com barragem, suíço e quadros
para quem perde: consolação e complementar, cada um com o seu 3.º lugar; parceiros à sorte no dia
para quem vem sozinho; as regras do último torneio num toque; equipas a partir das inscrições confirmadas num clique, pagamentos, sorteio, chamada
para as pistas com relógio, resultados em dois toques, adiamentos, desistências, desempates pela
ordem que a direção quiser, folhas das jornadas, certificados e classificação ao vivo) ·
**Sorteios** (números vendidos no telemóvel, quem deve, contas por vendedor, bilhetes impressos e
o sorteio no televisor) · Notícias ·
Membros · Parceiros · Galeria (upload múltiplo por arrastar, legendas, ordenação, capa, apagar
em lote) · História · Mensagens recebidas (responder por email) · Sócios & Quotas · Documentos ·
Avisos aos sócios · Categorias · Níveis de Parceria · Acessos (acesso por perfil, com
limite a alguns clubes; convite por WhatsApp; registo de atividade) · **Email** (serviço, remetente, o que se envia, teste ao vivo, histórico de envios)
· Assistente virtual (uma chave, três opções, custos, chat de teste) · Definições
(identidade, marca, fotografia da página inicial, contactos, quotas, Sobre, redes sociais)

**Dar o acesso certo num minuto.** Administrador, Direção, Eventos e torneios, Comunicação e
Tesouraria abrem só os seus separadores; quem gere o clube de petanca pode ficar limitado a esse
clube. A palavra-passe temporária tem de ser trocada antes de o backoffice abrir.

**Divulgar**: a partir de um evento ou torneio, cartaz A4, imagens à medida do Instagram, Facebook
e WhatsApp e textos prontos a colar, com as cores da associação e código QR. Nada se publica
sozinho: a direção descarrega, copia ou partilha.

Feito para voluntários: aviso de privacidade em `/privacidade` escrito a partir das
definições, dados de convidados apagados 90 dias depois do evento, e contraste WCAG AA nos dois
temas, verificado com axe.

### Email — confirmações e avisos, configurados no backoffice

A direção escolhe o serviço em **Email** e cola uma chave; não há nada a instalar. **Brevo**,
**Resend** e **Postmark** usam as APIs HTTP, **Microsoft 365** usa o Microsoft Graph (uma
aplicação do Entra com `Mail.Send`, a enviar da caixa Exchange da própria associação, sem encher
os Itens Enviados) e **SMTP** (Gmail, Outlook.com, a caixa do alojamento) usa o Nodemailer numa
action Node. O que se envia: *inscrição recebida*, *confirmada* e
*cancelada* a quem se inscreve (com link para o calendário), avisos à direção de nova inscrição,
desistência de um sócio, mensagem de contacto ou pedido de patrocínio, e respostas a mensagens
escritas no backoffice.

- HTML com a marca (cor e logótipo do site) e parte em texto simples; tudo o que um visitante
  escreveu é escapado e só links http(s) chegam a uma mensagem
- Posto na fila pela mutation que o origina e entregue em segundo plano: uma falha do serviço
  nunca impede uma inscrição. Falhas passageiras repetem-se duas vezes (1 min, 10 min); as
  outras são explicadas em português («a chave foi recusada», «verifique o domínio do remetente»)
- Cada modelo pode ser pré-visualizado com a identidade do site antes de ser ligado, em largura
  de computador e de telemóvel; o email de teste responde «Enviado» ou o motivo do provedor
- Histórico de envios com estado, motivo, pré-visualização do email exato e «Reenviar»; guardado
  90 dias. Os visitantes provocam no máximo 150 emails por hora; os envios da própria direção
  nunca ficam retidos. Um envio que morra a meio é retomado em 15 minutos
- Chaves só de escrita (o backoffice mostra «Guardada», nunca o valor) e podem ficar no
  deployment (`RESEND_API_KEY`, `BREVO_API_KEY`, `POSTMARK_SERVER_TOKEN`, `MS_GRAPH_*`, `SMTP_*`)

### Centro de ajuda — ninguém precisa de ligar ao programador

Um separador **Ajuda** no backoffice com guias passo a passo para todas as tarefas (pesquisa,
"Comece por aqui", capturas e vídeos curtos sem som, botão "Ir para" que abre o separador
certo), um botão **Como funciona** em cada separador que abre os guias dessa secção, e uma
página pública `/ajuda` para sócios e visitantes (inscrever-se num evento, área de sócio,
quotas, palavra-passe). Os guias são dados tipados em `content/help/` e nomeiam a associação a
partir das definições.

Os mesmos guias alimentam **manuais para imprimir** (`npm run manual`): documentos A4 com capa,
índice, capítulos, listas de verificação e cartão de bolso, com a marca de cada instância
(logótipo, cores, letra) e as capturas dessa instância. A plataforma traz quatro: o **manual de
torneios** para a Direção, do evento ao pódio, incluindo o que o televisor do pavilhão e os
telemóveis mostram em cada momento; o **manual do clube de petanca**, do acesso ao ranking da
época e ao sorteio de prémios; as **fichas do torneio de petanca**, uma folha por tarefa para dar a
quem ajuda (inscrições, sorteios, pistas, televisor, prémios); e o **guia do jogador**, curto para enviar num grupo de WhatsApp — ver [docs/MANUALS.md](docs/MANUALS.md).

### Media Studio

Geração de imagens (modelos de imagem Gemini, 1K–4K), melhoria de texto com tom configurável,
narração TTS — uploads vão para o Convex storage, nunca base64.

## Stack Tecnológica

| Camada | Tecnologia | Versão |
|--------|-----------|--------|
| Frontend | React + TypeScript | 19.3 + 5.9 |
| Build | Vite (Rolldown) | 8.3 |
| Styling | Tailwind CSS (CSS-first, `@tailwindcss/vite`) + clsx + tailwind-merge | 4.3 |
| Backend | Convex (serverless, tempo real) | 1.47 |
| Auth | @convex-dev/auth (password) | 0.0.101 |
| IA | Google Gemini (@google/genai), camada multi-provedor | 1.52 |
| Sanitização | DOMPurify (cliente) + server-side | 3.4 |

## Arquitetura

```
Browser (React 19 + Vite)
    │
    ├── React Context (DataContext)    ← estado global + mapeamento Convex→frontend
    ├── Convex Client (WebSocket)      ← sync em tempo real, queries reativas
    │
    └── Convex Backend (cloud)
         ├── Queries (públicas)        ← list, getById, getPublic
         ├── Mutations (auth guards)   ← requireArea / requireAdmin / requireAuth
         ├── Actions (IA server-side)  ← GEMINI_API_KEY nunca sai do servidor
         │    ├── tts · geoQuery · generateImage · enhanceText
         ├── Rota HTTP                 ← /assistant/chat: respostas em contínuo, com consultas
         └── Crons                     ← cleanupRateLimits (hora a hora), cleanupOldLogs (diário)
```

### Padrões de segurança

- **Auth guards**: `requireArea(ctx, area)` na primeira linha das mutations do backoffice (`requireAdmin(ctx)` para chaves, acessos e definições), `requireAuth(ctx)` nas de user; a tabela dos perfis é um só ficheiro testado, `convex/lib/permissions.ts`
- **Soft auth**: `getAccess(ctx, area)` em queries que devolvem `[]` a quem não tem essa área (sem throw)
- **Rate limiting**: token bucket por ação e por utilizador
- **Sanitização**: server-side + DOMPurify no cliente; CSP restritiva gerada em build
  (`vite.config.ts`), injetada no HTML final e replicada como header de resposta em
  `public/web.config`
- **Segredos write-only**: chaves de provedor aceites em `settings.update`, nunca devolvidas (`has*ApiKey`)
- **`GEMINI_API_KEY`**: apenas variável de ambiente Convex — nunca no código, `.env` ou bundle

### Hierarquia de configuração

```
Base de dados (admin)  →  process.env (servidor)  →  VITE_* (build)  →  defaults hardcoded
```

Os modelos de IA têm fonte única: [convex/lib/aiDefaults.ts](convex/lib/aiDefaults.ts) —
frontend e actions importam ambos de lá.

## Instalação

### Pré-requisitos

- Node.js ^20.19 ou >= 22.12 (requisito do Vite 8), npm >= 9
- Conta [Convex](https://convex.dev) (grátis)
- [Chave API do Google Gemini](https://aistudio.google.com/apikey) (grátis)

### Setup rápido

> Alternativa automatizada: `bash scripts/setup.sh` (Linux/macOS) ou
> `powershell -ExecutionPolicy Bypass -File scripts/setup.ps1` (Windows) executa os passos 1–3.

```bash
# 1. Clonar e instalar
git clone https://github.com/brunobola-portfolio/community-platform.git
cd community-platform
npm install

# 2. Configurar Convex (cria o projeto e define VITE_CONVEX_URL)
cp .env.example .env.local
npx convex dev --once

# 3. Chave Gemini (apenas server-side)
npx convex env set GEMINI_API_KEY "AIza..."

# 4. Autenticação (gera SITE_URL, JWT_PRIVATE_KEY, JWKS)
npx @convex-dev/auth --web-server-url http://localhost:3000 \
    --skip-git-check

# 5. Popular a base de dados com dados demo
npx convex run seed:seed

# 6. Arrancar (2 terminais)
npx convex dev          # Terminal 1 — backend
npm run dev             # Terminal 2 — frontend (http://localhost:3000)
```

### Criar a conta admin

Sem comandos. Enquanto a base de dados não tem admin, qualquer acesso redireciona para o
**wizard `/setup`**: cria email + password (10+ caracteres, com maiúscula, minúscula e
dígito) e entras no `/admin`.

> Reset (raro): apaga o campo `role` do utilizador no Convex Dashboard, ou usa o fallback
> CLI `npx convex run access:grantFromCli '{"email":"...","role":"admin"}'`.

## Comandos

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | Frontend em http://localhost:3000 (deteta porta ocupada e pergunta) |
| `npm run dev:kill` | Igual, mas mata logo quem estiver na porta |
| `npx convex dev` | Backend Convex (terminal separado) — regenera `convex/_generated` |
| `npm run build` | Build de produção (`tsc && vite build`) |
| `npm run dist` | Build + validação + zip pronto para deploy |
| `npm run type-check` | Verificação TypeScript |
| `npm run lint` | ESLint (zero warnings) |
| `npm run preview` | Preview do build local |
| `npm test` | Vitest: a lógica pura e subtil (rate limit, CSP, sorteios e classificações, manuais) |
| `npm run manual` | Manuais para imprimir com a marca de uma instância ([docs/MANUALS.md](docs/MANUALS.md)) |

`type-check` + `lint` + `test` (+ `build`) são os gates de verificação.

## Assistente IA

### Multi-provedor

Chat e melhoria de texto podem correr em qualquer provedor
OpenAI-compatível, configurado em **Admin > Assistente virtual** (chaves são write-only —
guardadas no servidor, nunca devolvidas ao browser):

| Provedor | Configuração | Notas |
|----------|--------------|-------|
| `gemini` (padrão) | `GEMINI_API_KEY` | Único com grounding (pesquisa/mapas) |
| `openrouter` (recomendado) | Uma chave + Rápido, Equilibrado ou Qualidade | Se um modelo falhar, responde outro |
| `custom` | URL base + modelo (ex: `https://ia.exemplo.pt/v1` + `llama3.1`) | Ollama, LM Studio, vLLM; exige `https`, `http` só em `localhost` |

**TTS, geração de imagens e geo-queries usam sempre Gemini**, independentemente do provedor de chat.

O botão **Testar** faz uma pergunta real com o que está no ecrã, antes de guardar. Uma chave
guardada só segue para o endereço para o qual foi gravada. Em **Avançado** continua o catálogo de
modelos ao vivo, para quem quer um modelo específico.

### Modelos default

Configuráveis por instância em Admin > Assistente virtual; defaults em
[convex/lib/aiDefaults.ts](convex/lib/aiDefaults.ts):

| Função | Modelo default | Fallback |
|--------|---------------|----------|
| Chat | `gemini-3.5-flash` | `gemini-3.5-flash-lite` |
| TTS | `gemini-2.5-flash-preview-tts` | — |
| Imagem | `gemini-3.1-flash-image` | Placeholder Unsplash |

### Rate limits (token bucket)

| Ação | Max tokens | Refill/min |
|------|-----------|------------|
| ai:chat / ai:geoQuery / ai:enhanceText | 10 | 10 |
| ai:tts | 5 | 5 |
| ai:generateImage | 3 | 3 |
| content:create / content:update | 20 / 30 | 10 / 15 |
| registration:create | 5 | 5 |
| contact:create / sponsorship:create (per email) | 3 | 1 |
| contact:create:global / sponsorship:create:global | 30 / 20 | 10 / 5 |
| ai:chat:anonymous / ai:tts:anonymous / ai:geoQuery:anonymous (global) | 120 / 30 / 60 | 60 / 15 / 30 |

### Degradação graceful

Sem chave API, as funcionalidades IA mostram mensagens de indisponibilidade; o portal
funciona normalmente sem IA.

## Lançar o Teu Portal

A versão curta — checklist completa em **[docs/WHITE-LABEL.md](docs/WHITE-LABEL.md)**:

1. Deploy do backend + frontend (abaixo) com o teu próprio projeto Convex
2. Abrir `/setup`, criar a conta admin
3. Preencher **Admin > Definições**: nome, contactos, morada, coordenadas, redes, quotas
4. Substituir o branding estático: meta tags do `index.html`, logos e OG image em
   `public/` (a cor e as letras da marca escolhem-se em **Admin > Definições > Marca**)
5. Substituir o conteúdo demo (eventos, milestones da história, equipa) no painel admin

## Deploy para Produção

Guias passo-a-passo: **[DEPLOY.md](DEPLOY.md)** (IIS/Windows) e
**[DEPLOY-VPS.md](DEPLOY-VPS.md)** (VPS Linux + nginx).

```bash
# Backend
npx convex deploy
npx convex env set GEMINI_API_KEY "AIza..." --prod
npx @convex-dev/auth --prod --web-server-url https://o-teu-dominio.exemplo \
    --skip-git-check

# Frontend (valida .env.production, faz o build e cria o zip)
cp .env.production.example .env.production
npm run dist
```

O resultado é uma pasta estática — qualquer servidor web com fallback de SPA serve. A
instância do cliente de referência corre em IIS com rollback em <60s (trocar o Physical
Path de volta).

## Design System

Referência completa em [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md).

| Propriedade | Valor |
|-------------|-------|
| Tema | Claro + escuro (`darkMode: 'class'`, default escuro), glassmorphism |
| Cor brand | Por instância, em Admin > Definições > Marca (por omissão índigo #4f46e5); `brand-50…950` gerada em runtime com contraste AA garantido |
| Accent | Gold #fbbf24 · Neutrals: slate (dark bg #020617, surface #0f172a) |
| Fontes | Por instância, de uma lista curada do Google Fonts (por omissão Geist + Playfair Display) |
| Radius | `rounded-xl` 12px · `rounded-2xl` 16px · `rounded-3xl` 24px |

## Contribuição

Ver [CONTRIBUTING.md](CONTRIBUTING.md). Destaques: function components only, TypeScript
strict (sem `any`), Tailwind exclusivamente, `requireArea(ctx, area)` na primeira linha das
mutations admin, ficheiros < 300 linhas.

Reportes de segurança: [SECURITY.md](SECURITY.md). Histórico de versões: [CHANGELOG.md](CHANGELOG.md). Trabalho planeado: [ROADMAP.md](ROADMAP.md).

## Apoiar o projeto

A plataforma é gratuita e MIT. Se poupa um programador à tua organização, podes ajudar a
mantê-la em andamento:

[![Ko-fi](https://img.shields.io/badge/Ko--fi-brunobola-FF5E5B?logo=ko-fi&logoColor=white&labelColor=0f172a)](https://ko-fi.com/brunobola)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-brunobola-FFDD00?logo=buymeacoffee&logoColor=black&labelColor=0f172a)](https://buymeacoffee.com/brunobola)

Alojamento gerido pela BolaLabs, consultoria e desenvolvimento à medida para associações,
comunidades e instituições: [bolalabs.pt](https://bolalabs.pt).

## Licença

O código é MIT — ver [LICENSE](LICENSE).

**Os ativos de marca não estão cobertos pela licença MIT.** O repositório não inclui o
nome, logo ou fotografias de nenhuma organização real; a instância de um cliente guarda-os
num overlay privado (ver [docs/WHITE-LABEL.md](docs/WHITE-LABEL.md)). O código é da BolaLabs; a
ARCVA é parceira, não titular, e o seu nome e logo pertencem à associação. Material de terceiros usado pela plataforma:

- Imagens do seed demo alojadas no [Unsplash](https://unsplash.com/license) (Unsplash License)
- Fontes Geist e Playfair Display servidas pelo Google Fonts (SIL Open Font License)
- Ícones [Lucide](https://lucide.dev) (ISC); todas as dependências npm são MIT/Apache-2.0/ISC
- Google Gemini e OpenRouter usam-se sob os respetivos termos; a plataforma nunca inclui uma chave API

Guia de contribuição: [CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Contacto

- **Plataforma / técnico**: [bruno@bolalabs.pt](mailto:bruno@bolalabs.pt) · [bolalabs.pt](https://bolalabs.pt)
- Cada associação responde pela sua instância, através dos contactos do seu próprio site.

---

<div align="center">

Construída pela **[BolaLabs](https://bolalabs.pt)** · Em produção desde 2026 em [arcva.pt](https://arcva.pt), o nosso cliente de referência

</div>
