# Manuais impressos

Os manuais são guias passo a passo para a Direção de uma associação, prontos a ler no ecrã ou a
imprimir em A4. São gerados a partir de dados, com a marca de cada instância.

```bash
npm run manual                       # lista os manuais
npm run manual -- torneios           # marca fictícia da demo, sem capturas
npm run manual -- torneios --brand ../<instancia>/brand/manual.json --shots <pasta> --out <ficheiro.html>
npm run manual -- torneios-jogadores --brand ../<instancia>/brand/manual.json --shots <pasta> --out <ficheiro.html>
```

| Manual | Para quem | O que cobre |
|---|---|---|
| `torneios` | Direção e voluntários | Evento, divulgação, inscrições, equipas e pagamentos, sorteio, resultados, televisor e telemóveis, fecho, listas de verificação e problemas. |
| `torneios-jogadores` | Jogadores, sócios e público | Inscrever a equipa, o dia do torneio, seguir no telemóvel (QR) e o que o televisor mostra. Curto para partilhar no WhatsApp. |
| `clube-petanca` | Direção e voluntários do clube | Acesso, página do clube, calendário, formas de jogar com tempos, inscrições, divulgação, o dia nas pistas, imprevistos, fase final, consolação e complementar, ranking e sorteios de prémios. |
| `petanca-tarefas` | Quem ajuda no dia | Uma folha A4 por tarefa (responsável, divulgação, mesa das inscrições, mesa dos sorteios, pistas, televisor, prémios), com passos para riscar e o que fazer quando algo corre mal. Entrega-se só a folha de cada pessoa. |

O resultado é um único ficheiro HTML (imagens e logótipo embutidos; só as fontes vêm do Google
Fonts). Para PDF: abrir no Chrome ou no Edge › **Imprimir** › **Guardar como PDF**, papel A4,
margens predefinidas e **Gráficos de fundo** ligado. A capa sai sem margens, as páginas seguintes
levam rodapé com o nome da associação e o número da página.

## Uma fonte só

Os passos dos manuais **não se escrevem duas vezes**. Um manual junta guias do centro de ajuda
(`content/help/`, os mesmos do separador **Ajuda** e do botão **Como funciona**) com conteúdo
próprio: capítulos, tabelas, listas de verificação, avisos e capturas. Quando um botão muda de
nome, corrige-se o guia e todos os manuais que o usam ficam certos na próxima geração.

| Peça | Onde | O que faz |
|---|---|---|
| Guias | `content/help/*.ts` | Passos curtos com dicas, «porquê» e avisos. |
| Manuais | `content/manuals/<id>.ts` | Capítulos que combinam guias e blocos próprios. |
| Registo | `content/manuals/index.ts` | Lista dos manuais disponíveis. |
| Desenho | `content/manuals/render.ts` + `styles.ts` | HTML e CSS A4, puros e testados. |
| Gerador | `scripts/manual.mjs` | Lê a marca e as capturas e escreve o ficheiro. |

## Acrescentar um manual

1. Crie `content/manuals/<id>.ts` com um objeto `Manual` (ver `types.ts`).
2. Cada capítulo tem `title`, `lead` (uma ou duas frases) e `blocks`:
   - `{ kind: 'guide', id }`: um guia do centro de ajuda, por id;
   - `{ kind: 'text', text }`, `{ kind: 'callout', tone, title, text }`;
   - `{ kind: 'table', head, rows }`, `{ kind: 'checklist', title, items }`;
   - `{ kind: 'flow', steps }`: etapas numeradas em grelha;
   - `{ kind: 'image', shot, caption, device }`: captura por nome (`desktop`, `phone`, `screen`);
   - `{ kind: 'gallery', device, items: [{ shot, caption }] }`: duas a quatro capturas lado a lado
     (por exemplo, o mesmo momento em três telemóveis).
   Fichas para entregar em mão levam `handout: true` no manual: letra maior, uma folha por
   capítulo e «Ficha» em vez de «Capítulo».
3. Acrescente-o a `MANUALS` em `content/manuals/index.ts`.
4. Se precisar de passos novos, escreva-os como guia em `content/help/` (aparecem também no site).
5. `npm test` confirma que todos os guias referidos existem e que nenhum manual nomeia um cliente.

Regras de escrita: as do centro de ajuda (passos de uma ação, até 20 palavras, nomes de botões
entre `**`). `{siteName}` é substituído pelo nome da associação.

## Marca de cada instância

A marca vive no repositório da instância, nunca aqui: `brand/manual.json`.

```json
{
  "name": "Nome curto",
  "fullName": "Nome completo da associação",
  "logo": "public/logo.svg",
  "colors": { "primary": "#df3d32", "primaryDeep": "#9a2820", "accent": "#fbbf24", "ink": "#1c0d0b" },
  "fonts": { "heading": "\"Playfair Display\", Georgia, serif", "body": "Geist, system-ui, sans-serif", "googleFontsUrl": "https://fonts.googleapis.com/css2?family=..." },
  "website": "exemplo.pt",
  "contact": { "email": "geral@exemplo.pt", "phone": "+351 ..." }
}
```

- Só `name` e `colors.primary` são obrigatórios; os tons claros saem da cor principal.
- `logo` é relativo ao próprio JSON e é embutido (SVG, PNG, JPG ou WebP). Na capa aparece a branco.
- Cores que não sejam `#rrggbb` e fontes com caracteres estranhos são ignoradas.
- Sem `--brand`, o gerador usa `.brand/manual.json` se existir; senão, a associação fictícia.

## Capturas

As capturas também são da instância. Guarde-as numa pasta com os nomes que o manual pede
(`torneio-equipas.png`, `torneio-ecra.png`…) e passe-a em `--shots`. Uma captura em falta não
parte nada: a figura fica de fora e o gerador avisa. Capturas para o repositório público só da
instância demo fictícia (como as de `public/help/`).

Nomes usados pelos dois manuais de torneios:

| Momento | Capturas |
|---|---|
| Evento e inscrições | `evento-formulario`, `evento-publico` (telemóvel), `inscricao-formulario`, `inscricao-recebida` (telemóvel), `inscricoes-direcao`, `inscricoes-adicionar` |
| Preparar, equipas, sorteio | `torneio-preparar`, `torneio-equipas`, `torneio-preco-aviso`, `torneio-sorteio`, `impressao-jornadas` |
| No dia | `torneio-resultados`, `torneio-resultados-telemovel`, `torneio-anular`, `torneio-desistencia` |
| Televisor (1920×1080) | `ecra-boas-vindas`, `torneio-ecra`, `ecra-jornada`, `ecra-telemovel`, `ecra-podio` |
| Telemóvel do público (390×844) | `publico-sorteio-feito`, `publico-classificacao`, `publico-jornadas`, `publico-podio` |
| Fecho | `torneio-terminar`, `torneio-classificacao`, `torneio-quadro` |

Nomes usados pelo manual `clube-petanca` (computador a 1200×760, telemóvel a 390×844, televisor a 1920×1080):

| Momento | Capturas |
|---|---|
| Clube e acesso | `acesso-perfil`, `clube-pagina`, `ranking` |
| Quadros e parceiros à sorte | `quadros`, `melee` |
| Evento e divulgação | `evento-formulario`, `petanca-formatos`, `divulgar`, `inscricoes`, `equipas`, `sorteio-resumo` |
| Nas pistas (telemóvel) | `pistas-chamar`, `pistas-jogo`, `pistas-pontos` |
| Televisor | `televisor`, `podio`, `sorteio-ecra` |
| Fecho | `certificado` |
| Sorteio de prémios (telemóvel) | `sorteio-numeros`, `sorteio-venda`, `sorteio-contas` |

As fichas `petanca-tarefas` usam as mesmas capturas. Alguns nomes coincidem com os do manual de torneios: use uma pasta de capturas por manual.
As durações da tabela de formas de jogar vêm de `convex/lib/tournament/estimate.ts`, a mesma conta
que o backoffice mostra antes do sorteio (`content/manuals/petancaFormats.ts`).

O gerador procura as capturas das imagens e das galerias (`manualShotNames`) e avisa das que faltam.
