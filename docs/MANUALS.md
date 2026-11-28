# Manuais impressos

Os manuais são guias passo a passo para a Direção de uma associação, prontos a ler no ecrã ou a
imprimir em A4. São gerados a partir de dados, com a marca de cada instância.

```bash
npm run manual                       # lista os manuais
npm run manual -- torneios           # marca fictícia da demo, sem capturas
npm run manual -- torneios --brand ../<instancia>/brand/manual.json --shots <pasta> --out <ficheiro.html>
```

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
   - `{ kind: 'image', shot, caption, device }`: captura por nome (`desktop`, `phone`, `screen`).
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

Manual de Torneios, nomes usados: `evento-formulario`, `evento-publico`, `inscricao-formulario`,
`inscricoes-direcao`, `torneio-preparar`, `torneio-equipas`, `torneio-sorteio`,
`impressao-jornadas`, `torneio-resultados`, `torneio-resultados-telemovel`, `torneio-ecra`,
`publico-classificacao`, `torneio-classificacao`, `torneio-quadro`.
