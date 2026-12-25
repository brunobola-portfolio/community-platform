import { image } from './media';
import type { HelpTutorial } from './types';

/** The promo kit: poster, images for the networks and ready-made texts from an event or tournament. */
export const PROMO_TUTORIALS: HelpTutorial[] = [
    {
        id: 'divulgar-evento',
        category: 'eventos',
        title: 'Divulgar um evento em dois minutos',
        summary: 'Cartaz A4, imagens para as redes e texto pronto a colar, feitos a partir dos dados do evento.',
        recap: 'Em **Eventos**, carregue em **Divulgar**, escolha o que quer anunciar e use **Descarregar** e **Copiar texto**.',
        minutes: 2,
        audience: 'direcao',
        tab: 'events',
        relatedTabs: ['tournaments'],
        related: ['partilhar-evento', 'criar-evento', 'torneio-resultados'],
        keywords: ['divulgar', 'cartaz', 'redes sociais', 'whatsapp', 'facebook', 'instagram', 'história', 'imprimir', 'a4', 'qr', 'pódio', 'últimos lugares', 'publicação', 'hashtags'],
        media: [image('divulgar', 'Janela Divulgar com a escolha do anúncio, a imagem e o texto pronto a copiar')],
        steps: [
            { text: 'Em **Eventos**, carregue no megafone (**Divulgar**) na linha do evento.', tip: 'Num torneio, o botão **Divulgar** está também no cabeçalho, em **Torneios**.' },
            { text: 'Em **O que quer anunciar?**, confirme a sugestão ou escolha outra.', why: 'Só aparecem os anúncios que são verdade agora: **Últimos lugares**, por exemplo, só quando restam poucos.' },
            { text: 'Escolha a imagem: **Publicação**, **História**, **Quadrado** ou **Cartaz A4**.' },
            { text: 'Escolha o **Estilo**: **Fotografia**, **Cor da marca** ou **Claro**.', tip: 'A imagem do evento já é um cartaz com texto? Use **Usar outra fotografia** ou outro estilo.' },
            { text: 'Carregue em **Descarregar**. No telemóvel, use **Partilhar** para a enviar logo.', tip: 'Para afixar, escolha **Cartaz A4** e carregue em **Imprimir cartaz A4**. O código QR abre a página do evento.' },
            { text: 'Escolha **WhatsApp**, **Facebook** ou **Instagram**, reveja o texto e carregue em **Copiar texto**.', tip: '**Melhorar com IA** propõe outra versão. Compare as duas e confirme datas e preços antes de a usar.' },
            { text: 'Publique na rede com a imagem e o texto.', warning: 'O site prepara tudo, mas não publica nas redes por si.' },
            { text: 'Quer tudo de uma vez? **Descarregar tudo** junta as quatro imagens e os textos.', tip: '**Criar notícia com isto** abre uma notícia já preenchida, para rever e guardar.' },
        ],
    },
];
