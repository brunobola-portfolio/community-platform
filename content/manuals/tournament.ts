import type { Manual } from './types';

/**
 * The tournament manual, end to end: the event, the news, registrations, the
 * tournament itself, the TV and the phones, the day and the close. Written for
 * a board volunteer who has never used the backoffice; every screen name
 * matches the site.
 */
export const TOURNAMENT_MANUAL: Manual = {
    id: 'torneios',
    title: 'Manual de Torneios',
    subtitle: 'Do evento ao pódio, passo a passo',
    audience: 'Direção e voluntários',
    version: '1.3',
    chapters: [
        {
            id: 'visao-geral',
            title: 'Como funciona',
            lead: 'Um torneio passa por seis etapas. Cada uma tem um capítulo neste manual e o backoffice diz sempre qual é a seguinte.',
            blocks: [
                {
                    kind: 'flow',
                    steps: [
                        { title: 'Evento', text: 'Data, local, preço e inscrições.' },
                        { title: 'Divulgação', text: 'Notícia e link no WhatsApp e no Facebook.' },
                        { title: 'Inscrições', text: 'Pelo site, ou pela Direção para quem liga ou passa no bar.' },
                        { title: 'Torneio', text: 'Equipas, pagamentos e sorteio das jornadas.' },
                        { title: 'No dia', text: 'Resultados mesa a mesa, televisor e telemóveis ao vivo.' },
                        { title: 'Fecho', text: 'Pódio, classificação impressa e notícia final.' },
                    ],
                },
                { kind: 'text', text: 'Tudo se faz em **{siteName}** › **Reservado** › backoffice, no computador, no tablet ou no telemóvel.' },
                {
                    kind: 'table',
                    title: 'Quem vê o quê',
                    head: ['Quem', 'Onde', 'O que faz'],
                    rows: [
                        ['Direção', 'Backoffice › **Torneios**', 'Prepara, sorteia, lança resultados e termina.'],
                        ['Jogadores e público', 'Telemóvel, pelo QR ou pelo link', 'Inscrevem-se e seguem jogos e classificação.'],
                        ['Toda a sala', 'Televisor, em **Ecrã do pavilhão**', 'Classificação, jornada em curso e pódio, sozinho.'],
                    ],
                },
                { kind: 'callout', tone: 'info', title: 'Sem enganos', text: 'Anular um resultado, registar uma desistência, refazer o sorteio e terminar o torneio pedem sempre confirmação. Um toque a mais nunca apaga nada.' },
                { kind: 'callout', tone: 'tip', title: 'Ajuda dentro do site', text: 'Em cada separador do backoffice, **Como funciona** abre estes mesmos passos. O separador **Ajuda** tem todos os guias.' },
            ],
        },
        {
            id: 'evento',
            title: 'Criar e publicar o evento',
            lead: 'O evento é a página que o público vê: quando, onde, quanto custa e o botão para inscrever a equipa.',
            blocks: [
                { kind: 'guide', id: 'criar-evento' },
                { kind: 'image', shot: 'evento-formulario', caption: 'O formulário do evento: «É um torneio», inscrição por equipa, número de equipas e preço por equipa.' },
                { kind: 'guide', id: 'abrir-inscricoes' },
                {
                    kind: 'table',
                    title: 'Exemplo: torneio de Sueca por duplas',
                    head: ['Campo', 'Valor sugerido', 'Porquê'],
                    rows: [
                        ['É um torneio', 'Marcado · modalidade «Sueca»', 'Mostra o troféu na agenda e prepara as regras certas.'],
                        ['Cada inscrição é de', 'Uma equipa · 2 jogadores', 'Quem inscreve escreve o nome do parceiro.'],
                        ['Equipas disponíveis', '16 (ou as mesas × 2)', 'Quando enche, o site mostra «Esgotado».'],
                        ['Preço por equipa', '10 € (5 € por jogador)', 'O site não cobra: paga-se no dia.'],
                        ['Inscrições até', 'Uma hora antes do início', 'Dá tempo para o sorteio e a impressão.'],
                        ['Aceitar inscrições pelo site', 'Só quando estiver tudo combinado', 'Fechado, a Direção continua a poder inscrever à mão.'],
                    ],
                },
                { kind: 'image', shot: 'evento-publico', caption: 'O evento no telemóvel de quem abre o link: lugares livres e o botão «Inscrever equipa».', device: 'phone' },
            ],
        },
        {
            id: 'divulgar',
            title: 'Divulgar: notícia e partilha',
            lead: 'Uma notícia explica o torneio com calma; o link do evento leva direto à inscrição.',
            blocks: [
                { kind: 'guide', id: 'publicar-noticia' },
                { kind: 'guide', id: 'partilhar-evento' },
                { kind: 'callout', tone: 'tip', title: 'Cartaz em minutos', text: 'No evento, **Gerar com IA** cria um cartaz com o nome da associação. Reveja sempre datas e preços antes de publicar.' },
            ],
        },
        {
            id: 'inscricoes',
            title: 'Receber e confirmar inscrições',
            lead: 'As inscrições do site chegam por confirmar. Quem prefere telefonar ou passar no bar é inscrito pela Direção, e fica tudo na mesma lista.',
            blocks: [
                {
                    kind: 'gallery',
                    device: 'phone',
                    items: [
                        { shot: 'inscricao-formulario', caption: 'O jogador escreve o seu nome, o email e o parceiro em «Jogador 2».' },
                        { shot: 'inscricao-recebida', caption: 'Logo a seguir vê «Inscrição recebida», com a equipa e o preço.' },
                    ],
                },
                { kind: 'guide', id: 'gerir-inscricoes' },
                { kind: 'image', shot: 'inscricoes-direcao', caption: 'O separador Inscrições: lotação, confirmar, adicionar, corrigir e lista para a porta.' },
                { kind: 'image', shot: 'inscricoes-adicionar', caption: '«Adicionar» para quem se inscreve de viva voz. «Guardar e outra» deixa a janela pronta para a dupla seguinte.' },
                {
                    kind: 'callout',
                    tone: 'info',
                    title: 'Para quem não usa internet',
                    text: 'Em **Inscrições** › **Adicionar**, escreva o nome, o parceiro e o telemóvel. O email é opcional e a inscrição fica logo confirmada. Funciona mesmo com as inscrições do site ainda fechadas.',
                },
            ],
        },
        {
            id: 'preparar',
            title: 'Preparar o torneio',
            lead: 'Com as inscrições a entrar, prepara-se o torneio: modalidade, formato e pontuação.',
            blocks: [
                { kind: 'guide', id: 'torneio-preparar' },
                { kind: 'image', shot: 'torneio-preparar', caption: 'Escolher a modalidade: as regras vêm preenchidas.' },
                { kind: 'guide', id: 'torneio-regras' },
            ],
        },
        {
            id: 'equipas',
            title: 'Equipas e pagamentos',
            lead: 'As inscrições confirmadas passam a equipas com uma letra. No dia, marca-se quem pagou e a caixa confere-se sozinha.',
            blocks: [
                { kind: 'guide', id: 'torneio-equipas' },
                { kind: 'image', shot: 'torneio-equipas', caption: 'Equipas com letra, estado do pagamento e os totais da caixa: recebido e em falta.' },
                { kind: 'image', shot: 'torneio-preco-aviso', caption: 'Se o preço do evento mudar depois de preparar o torneio, um aviso diz a diferença e corrige-a com um toque.' },
            ],
        },
        {
            id: 'sorteio',
            title: 'Sorteio e folhas das jornadas',
            lead: 'Um clique cria todas as jornadas, com mesas e folgas. As folhas impressas vão para a parede, com um código QR.',
            blocks: [
                { kind: 'guide', id: 'torneio-sorteio' },
                { kind: 'image', shot: 'torneio-sorteio', caption: 'O resumo do sorteio antes de confirmar: jornadas, jogos e mesas.' },
                { kind: 'image', shot: 'impressao-jornadas', caption: 'Folha da jornada: mesa, equipas, quadrados para os pontos e o QR da classificação ao vivo.' },
            ],
        },
        {
            id: 'no-dia',
            title: 'No dia: lançar resultados',
            lead: 'Cada mesa que acaba dita os pontos e quem está no backoffice escreve-os. O televisor e os telemóveis atualizam-se em segundos.',
            blocks: [
                { kind: 'guide', id: 'torneio-resultados' },
                { kind: 'image', shot: 'torneio-resultados', caption: 'Lançar resultados: escreva os pontos de uma dupla, a outra completa-se até 600.' },
                {
                    kind: 'gallery',
                    device: 'phone',
                    items: [
                        { shot: 'torneio-resultados-telemovel', caption: 'O mesmo no telemóvel, ao pé das mesas.' },
                        { shot: 'publico-classificacao', caption: 'Segundos depois, no telemóvel de quem assiste.' },
                    ],
                },
                { kind: 'image', shot: 'torneio-anular', caption: '«Anular resultado» pede confirmação e diz o resultado que vai sair. Para trocar só os números, use «Corrigir».' },
                { kind: 'guide', id: 'torneio-imprevistos' },
                { kind: 'image', shot: 'torneio-desistencia', caption: 'Registar uma desistência também pede confirmação e explica o que acontece aos jogos.' },
            ],
        },
        {
            id: 'ecras',
            title: 'No televisor e nos telemóveis',
            lead: 'O que a sala vê no televisor e o que cada pessoa vê no telemóvel, em cada momento do torneio, e como se liga.',
            blocks: [
                { kind: 'guide', id: 'torneio-televisor' },
                { kind: 'image', shot: 'ecra-boas-vindas', caption: 'Antes do sorteio: boas-vindas com a data, o local e um QR grande.', device: 'screen' },
                { kind: 'image', shot: 'torneio-ecra', caption: 'Durante o torneio: a classificação em letra grande e o QR no canto. Medalhas só para quem já jogou.', device: 'screen' },
                {
                    kind: 'gallery',
                    device: 'screen',
                    items: [
                        { shot: 'ecra-jornada', caption: 'A jornada em curso: mesas, resultados e folga.' },
                        { shot: 'ecra-telemovel', caption: 'Uma vez por volta: como seguir no telemóvel.' },
                    ],
                },
                { kind: 'image', shot: 'ecra-podio', caption: 'No fim: o pódio, com os pontos de cada equipa, para a entrega de prémios.', device: 'screen' },
                { kind: 'guide', id: 'torneio-ao-vivo' },
                {
                    kind: 'gallery',
                    device: 'phone',
                    items: [
                        { shot: 'publico-sorteio-feito', caption: 'Sorteio feito: equipas e jornadas, antes do primeiro jogo.' },
                        { shot: 'publico-jornadas', caption: 'Jornadas: a mesa de cada jogo e os resultados.' },
                        { shot: 'publico-podio', caption: 'Terminado: o pódio no topo.' },
                    ],
                },
                {
                    kind: 'table',
                    title: 'O que aparece em cada momento',
                    head: ['Momento', 'Etiqueta', 'Televisor', 'Telemóvel'],
                    rows: [
                        ['Antes do sorteio', '**Em breve**', 'Boas-vindas, data, local e QR', '«As equipas aparecem depois do sorteio»'],
                        ['Sorteio feito', '**Sorteio feito**', 'Classificação a zeros, 1.ª jornada e QR', 'Equipas e jornadas com as mesas'],
                        ['Primeiro resultado', '**Ao vivo**', 'Classificação e jornada em curso, a mudar sozinhas', 'Tudo atualiza sem tocar no ecrã'],
                        ['Torneio terminado', '**Terminado**', 'Pódio com pontos', 'Pódio no topo e classificação final'],
                    ],
                },
                { kind: 'callout', tone: 'warning', title: 'Antes de ligar o televisor', text: 'Decida se o site mostra os nomes dos jogadores (**Regras** › **Mostrar nomes dos jogadores no site**). Desligado, as equipas sem nome aparecem como «Equipa A», «Equipa B»… e cada um encontra-se pela letra das folhas.' },
            ],
        },
        {
            id: 'fecho',
            title: 'Fase final, pódio e fecho',
            lead: 'Termina-se o torneio para mostrar o pódio, imprime-se a classificação e conta-se o que aconteceu.',
            blocks: [
                { kind: 'guide', id: 'torneio-final' },
                { kind: 'image', shot: 'torneio-terminar', caption: '«Terminar torneio» pede confirmação; «Reabrir» volta atrás se faltar corrigir alguma coisa.' },
                { kind: 'image', shot: 'torneio-classificacao', caption: 'Classificação final com o pódio.' },
                { kind: 'image', shot: 'torneio-quadro', caption: 'Nos torneios com eliminatórias: o quadro, com o vencedor de cada jogo.' },
                { kind: 'guide', id: 'galeria-album', heading: 'Depois: fotografias na galeria' },
            ],
        },
        {
            id: 'listas',
            title: 'Listas de verificação',
            lead: 'Para imprimir e riscar. Ninguém se esquece da extensão para o televisor.',
            blocks: [
                { kind: 'checklist', title: 'Duas semanas antes', items: ['Evento publicado, com preço por equipa e número de equipas', 'Inscrições abertas no site, se já estiver combinado', 'Notícia publicada e link partilhado nos grupos', 'Prémios decididos e escritos no evento'] },
                { kind: 'checklist', title: 'Na véspera', items: ['Inscrições pendentes confirmadas', 'Inscrições por telefone acrescentadas em **Adicionar**', 'Torneio preparado e equipas importadas', 'Totais da caixa sem aviso de preço', 'Mesas contadas e indicadas em **Regras**', 'Decidido se o televisor mostra os nomes'] },
                { kind: 'checklist', title: 'No dia, antes de começar', items: ['Pagamentos marcados em **Equipas**', 'Sorteio feito e folhas das jornadas afixadas', 'Lista de equipas e pagamentos impressa', 'Portátil ligado à corrente e ao televisor, em **Ecrã do pavilhão**, ecrã inteiro', 'Telemóvel ou portátil com sessão iniciada e bateria', 'Link enviado com o botão **WhatsApp**'] },
                { kind: 'checklist', title: 'No fim', items: ['Todos os resultados lançados', '**Terminar torneio** confirmado (pódio no televisor e no site)', 'Classificação final impressa para os prémios', 'Notícia com os vencedores e fotografias na galeria', 'Caixa conferida com o total **Recebido**'] },
            ],
        },
        {
            id: 'modalidades',
            title: 'Modalidades e formatos',
            lead: 'O mesmo sistema serve todos os torneios da associação. Estas são as regras de partida de cada modalidade.',
            blocks: [
                {
                    kind: 'table',
                    head: ['Modalidade', 'Formato', 'Pontuação', 'Classificação'],
                    rows: [
                        ['Sueca', 'Todos contra todos', 'Encontro de 5 jogos = 600 pontos', 'Total de pontos; desempate por vitórias'],
                        ['Sueca (por vitórias)', 'Todos contra todos', '600 pontos por encontro', 'Vitória 3, empate 1, derrota 0'],
                        ['Futsal', 'Grupos e eliminatórias', 'Golos', 'Vitória 3, empate 1, derrota 0'],
                        ['Chinquilho', 'Todos contra todos', 'Pontos, sem empates', 'Vitória 3, derrota 0'],
                        ['Petanca', 'Jornadas e fase final', 'Jogos a 13 pontos; fase final a 11', 'Número de vitórias'],
                        ['Snooker', 'Eliminatória direta', 'Frames ganhos', 'Quadro até à final'],
                        ['Matraquilhos', 'Eliminatória direta', 'Golos', 'Quadro até à final'],
                        ['Outra modalidade', 'À escolha', 'Livre', 'Ajustável em Regras'],
                    ],
                },
                {
                    kind: 'table',
                    title: 'Formatos',
                    head: ['Formato', 'Como funciona', 'Bom para'],
                    rows: [
                        ['Todos contra todos (liga)', 'Cada equipa joga com todas. Com número ímpar, uma folga por jornada.', 'Até ~16 equipas numa tarde ou várias semanas.'],
                        ['Grupos e eliminatórias', 'Grupos sorteados; os melhores passam a um quadro.', 'Muitas equipas, um só dia.'],
                        ['Jornadas e fase final', 'Todos jogam o mesmo número de jornadas; os melhores passam a um quadro.', 'Petanca, com um dia inteiro.'],
                        ['Eliminatória direta', 'Quem perde sai. Isentos na 1.ª ronda quando faltam equipas.', 'Jogos rápidos e muitas inscrições.'],
                    ],
                },
                { kind: 'callout', tone: 'tip', title: 'Petanca', text: 'Tem um manual só seu, o **Manual do Clube de Petanca**: cinco formas de jogar, consolação para quem perde, chamadas para as pistas, ranking da época e sorteios de prémios.' },
            ],
        },
        {
            id: 'problemas',
            title: 'Perguntas e problemas',
            lead: 'O que costuma correr mal e como se resolve.',
            blocks: [
                {
                    kind: 'table',
                    head: ['Situação', 'O que fazer'],
                    rows: [
                        ['Uma dupla não aparece ou vai-se embora', 'Em **Equipas**, **Desistiu** e confirmar. Os jogos que faltavam ficam anulados.'],
                        ['Um jogo já não se vai jogar e não deixa terminar', 'No jogo, **Não se joga** e confirmar. Não conta para ninguém; **Repor jogo** desfaz.'],
                        ['A mesma pessoa está em duas equipas', 'Em **Equipas** aparece um aviso a amarelo com as letras. Corrija a equipa errada antes do sorteio.'],
                        ['Alguém cancelou depois de importado', 'O aviso em **Equipas** diz qual. Antes do sorteio apague a equipa; depois, **Desistiu**.'],
                        ['Escrevi os pontos na mesa errada', 'No jogo, **Anular resultado**, confirmar e lançar no jogo certo.'],
                        ['Anulei um resultado sem querer', 'Volte a escrever os pontos da folha da mesa e guarde.'],
                        ['A soma não dá 600', 'O site recusa e diz quanto soma. Confirme a folha da mesa.'],
                        ['Esqueci-me de uma equipa e já sorteei', 'Sem resultados: **Refazer sorteio**, acrescentar, sortear e imprimir as folhas de novo.'],
                        ['A caixa não bate certo com o preço', 'Em **Equipas**, se houver aviso de preço, carregue em **Usar o preço do evento**.'],
                        ['O evento não aparece em Inscrições', 'Aparecem todos os eventos futuros. Confirme a data do evento em **Eventos**.'],
                        ['O QR ou o link não mostra nada', 'Antes do sorteio é normal. Depois, em **Regras**, confirme **Classificação ao vivo no site**.'],
                        ['No televisor aparece «Equipa A»', 'Em **Regras**, ative **Mostrar nomes dos jogadores no site**, ou dê um nome a cada equipa.'],
                        ['O televisor apagou-se', 'Ligue o portátil à corrente e desligue a suspensão do ecrã. Reabra **Ecrã do pavilhão**.'],
                        ['O browser não abre a impressão', 'Permita janelas («pop-ups») para o site e tente de novo.'],
                        ['Sem internet no pavilhão', 'Use os dados do telemóvel (hotspot). Os resultados guardam-se assim que a ligação volta.'],
                    ],
                },
                { kind: 'guide', id: 'resolver-problemas' },
            ],
        },
    ],
    quickCard: {
        title: 'Cartão de bolso: o dia do torneio',
        items: [
            { label: '1. Pagamentos', text: 'Torneios › Equipas › «Pagou» em cada equipa.' },
            { label: '2. Sorteio', text: 'Jogos e resultados › Sorteio aleatório › Fazer o sorteio.' },
            { label: '3. Imprimir', text: 'Imprimir › Folhas das jornadas. Afixar.' },
            { label: '4. Televisor', text: 'Portátil à corrente › Ecrã do pavilhão › ecrã inteiro.' },
            { label: '5. Telemóveis', text: 'Botão WhatsApp › grupo. Na sala, o QR das folhas e do televisor.' },
            { label: '6. Resultados', text: 'Pontos de uma dupla › Enter. A outra completa-se.' },
            { label: '7. Imprevistos', text: 'Adiar · Corrigir · Anular resultado · Desistiu (pedem confirmação).' },
            { label: '8. Fecho', text: 'Terminar torneio › confirmar › Imprimir › Classificação.' },
        ],
    },
};
