import type { Manual } from './types';

/**
 * The players' and spectators' guide: short enough to send in a WhatsApp group
 * or pin up at the bar. Inscribe the team, what happens on the day, follow it
 * on the phone, and what the TV in the room shows.
 */
export const TOURNAMENT_PLAYERS_MANUAL: Manual = {
    id: 'torneios-jogadores',
    title: 'Guia do Jogador',
    subtitle: 'Inscrever a equipa e seguir o torneio no telemóvel',
    audience: 'Jogadores, sócios e público',
    version: '1.0',
    chapters: [
        {
            id: 'inscrever',
            title: 'Inscrever a sua equipa',
            lead: 'Uma pessoa inscreve a equipa toda, em um minuto, sem precisar de conta. Paga-se no dia.',
            blocks: [
                { kind: 'guide', id: 'inscrever-equipa-torneio' },
                {
                    kind: 'gallery',
                    device: 'phone',
                    items: [
                        { shot: 'evento-publico', caption: '1. Abra o link do torneio e carregue em «Inscrever equipa».' },
                        { shot: 'inscricao-formulario', caption: '2. O seu nome, o email e o parceiro em «Jogador 2».' },
                        { shot: 'inscricao-recebida', caption: '3. «Inscrição recebida». A organização confirma depois.' },
                    ],
                },
                { kind: 'callout', tone: 'info', title: 'Sem internet?', text: 'Inscreva-se junto da Direção de **{siteName}**, ao telefone ou no bar. Fica na mesma lista que as inscrições do site.' },
            ],
        },
        {
            id: 'no-dia',
            title: 'No dia do torneio',
            lead: 'Chegue um pouco antes, pague na mesa da organização e procure a letra da sua equipa nas folhas afixadas.',
            blocks: [
                {
                    kind: 'flow',
                    steps: [
                        { title: 'Chegar', text: 'Uns minutos antes da hora marcada.' },
                        { title: 'Pagar', text: 'Na mesa da organização.' },
                        { title: 'A sua letra', text: 'Cada equipa tem uma letra: A, B, C…' },
                        { title: 'A sua mesa', text: 'Na folha da jornada, ao lado da sua letra.' },
                        { title: 'Jogar', text: 'No fim, diga os pontos à organização.' },
                        { title: 'Seguir', text: 'No telemóvel ou no televisor da sala.' },
                    ],
                },
                { kind: 'image', shot: 'impressao-jornadas', caption: 'A folha de cada jornada: a mesa, as duas equipas, o quadrado para os pontos e o código QR.' },
                { kind: 'callout', tone: 'tip', title: 'Sueca', text: 'Cada encontro tem 5 jogos e soma sempre 600 pontos. Ganha o torneio quem juntar mais pontos no total.' },
            ],
        },
        {
            id: 'telemovel',
            title: 'Seguir no telemóvel',
            lead: 'Jogos, mesas e classificação ao vivo, sem atualizar a página e sem instalar nada.',
            blocks: [
                { kind: 'guide', id: 'seguir-torneio' },
                {
                    kind: 'gallery',
                    device: 'phone',
                    items: [
                        { shot: 'publico-classificacao', caption: 'Classificação: medalhas para os três primeiros.' },
                        { shot: 'publico-jornadas', caption: 'Jornadas: a mesa de cada jogo e os resultados.' },
                        { shot: 'publico-podio', caption: 'No fim, o pódio no topo da página.' },
                    ],
                },
            ],
        },
        {
            id: 'televisor',
            title: 'O televisor da sala',
            lead: 'O televisor muda sozinho entre a classificação, a jornada em curso e o código para o telemóvel.',
            blocks: [
                {
                    kind: 'gallery',
                    device: 'screen',
                    items: [
                        { shot: 'ecra-boas-vindas', caption: 'Antes de começar: boas-vindas e QR.' },
                        { shot: 'torneio-ecra', caption: 'Durante: a classificação ao vivo.' },
                    ],
                },
                {
                    kind: 'gallery',
                    device: 'screen',
                    items: [
                        { shot: 'ecra-jornada', caption: 'A jornada em curso, mesa a mesa.' },
                        { shot: 'ecra-podio', caption: 'No fim: o pódio.' },
                    ],
                },
                {
                    kind: 'table',
                    title: 'A etiqueta no topo diz em que ponto está',
                    head: ['Etiqueta', 'Quer dizer'],
                    rows: [
                        ['**Em breve**', 'O sorteio ainda não foi feito.'],
                        ['**Sorteio feito**', 'As mesas já estão definidas; ainda não há resultados.'],
                        ['**Ao vivo**', 'Já há resultados. Cada novo resultado aparece em segundos.'],
                        ['**Terminado**', 'Classificação final e pódio.'],
                    ],
                },
            ],
        },
        {
            id: 'perguntas',
            title: 'Perguntas frequentes',
            lead: 'As dúvidas mais comuns, numa linha cada.',
            blocks: [
                {
                    kind: 'table',
                    head: ['Pergunta', 'Resposta'],
                    rows: [
                        ['Preciso de ser sócio?', 'Não. Qualquer pessoa pode inscrever uma equipa, salvo indicação no evento.'],
                        ['Paga-se no site?', 'Não. Paga-se no dia, na mesa da organização.'],
                        ['Não aparece o botão para me inscrever', 'As inscrições estão fechadas no site: fale com a Direção.'],
                        ['O meu parceiro mudou', 'Avise a organização; a inscrição corrige-se num minuto.'],
                        ['Porque aparece «Equipa A» e não o meu nome?', 'Os nomes só aparecem no site se a Direção o decidir. A letra é a das folhas.'],
                        ['A página não muda', 'Não precisa de atualizar: muda sozinha a cada resultado. Confirme que tem rede.'],
                        ['O código QR não abre', 'Abra a câmara normal do telemóvel e aponte; ou abra o link do evento e carregue em «Classificação».'],
                    ],
                },
            ],
        },
    ],
    quickCard: {
        title: 'O torneio no telemóvel, em 3 passos',
        items: [
            { label: '1. Câmara', text: 'Abra a câmara do telemóvel.' },
            { label: '2. Código', text: 'Aponte ao código QR da folha ou do televisor.' },
            { label: '3. Link', text: 'Toque no link: classificação e jornadas ao vivo.' },
            { label: 'A sua equipa', text: 'Procure a sua letra (A, B, C…) nas folhas e na tabela.' },
            { label: 'Inscrições', text: 'No link do evento, «Inscrever equipa», ou junto da Direção.' },
        ],
    },
};
