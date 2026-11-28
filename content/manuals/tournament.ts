import type { Manual } from './types';

/**
 * The tournament manual, end to end: the event, the news, registrations, the
 * tournament itself, the day and the close. Written for a board volunteer who
 * has never used the backoffice; every screen name matches the site.
 */
export const TOURNAMENT_MANUAL: Manual = {
    id: 'torneios',
    title: 'Manual de Torneios',
    subtitle: 'Do evento ao pódio, passo a passo',
    audience: 'Direção e voluntários',
    version: '1.0',
    chapters: [
        {
            id: 'visao-geral',
            title: 'Como funciona',
            lead: 'Um torneio passa por seis etapas. Cada uma tem um capítulo neste manual; o backoffice diz sempre qual é a seguinte.',
            blocks: [
                {
                    kind: 'flow',
                    steps: [
                        { title: 'Evento', text: 'Data, local, preço e inscrições abertas no site.' },
                        { title: 'Divulgação', text: 'Notícia e partilha no WhatsApp e no Facebook.' },
                        { title: 'Inscrições', text: 'Pelo site ou pela Direção, para quem liga ou aparece no bar.' },
                        { title: 'Torneio', text: 'Equipas, pagamentos e sorteio das jornadas.' },
                        { title: 'No dia', text: 'Resultados mesa a mesa e classificação ao vivo.' },
                        { title: 'Fecho', text: 'Pódio, classificação impressa e notícia final.' },
                    ],
                },
                { kind: 'text', text: 'Tudo se faz em **{siteName}** › **Reservado** › backoffice. Funciona no computador, no tablet e no telemóvel.' },
                { kind: 'callout', tone: 'info', title: 'Ajuda dentro do site', text: 'Em cada separador do backoffice, o botão **Como funciona** abre estes mesmos passos. O separador **Ajuda** tem todos os guias.' },
            ],
        },
        {
            id: 'evento',
            title: 'Criar e publicar o evento',
            lead: 'O evento é a página que o público vê: quando, onde, quanto custa e o botão para se inscrever.',
            blocks: [
                { kind: 'guide', id: 'criar-evento' },
                { kind: 'image', shot: 'evento-formulario', caption: 'O formulário do evento, com «É um torneio» e as inscrições por equipa.' },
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
                        ['Quem se pode inscrever', 'Qualquer pessoa', 'Quem abre o link no WhatsApp inscreve-se sem conta.'],
                    ],
                },
                { kind: 'image', shot: 'evento-publico', caption: 'O evento no site, como o vê quem abre o link no telemóvel.', device: 'phone' },
            ],
        },
        {
            id: 'divulgar',
            title: 'Divulgar: notícia e partilha',
            lead: 'Uma notícia explica o torneio com mais calma; o link do evento leva direto à inscrição.',
            blocks: [
                { kind: 'guide', id: 'publicar-noticia' },
                { kind: 'guide', id: 'partilhar-evento' },
                { kind: 'callout', tone: 'tip', title: 'Cartaz em minutos', text: 'No evento, **Gerar com IA** cria um cartaz com o nome da associação. Reveja sempre datas e preços antes de publicar.' },
            ],
        },
        {
            id: 'inscricoes',
            title: 'Receber e confirmar inscrições',
            lead: 'As inscrições do site chegam por confirmar. Quem prefere telefonar ou passar no bar é inscrito pela Direção: fica tudo na mesma lista.',
            blocks: [
                { kind: 'image', shot: 'inscricao-formulario', caption: 'O formulário de inscrição no telemóvel: nome, email, telemóvel e o parceiro.', device: 'phone' },
                { kind: 'guide', id: 'gerir-inscricoes' },
                { kind: 'image', shot: 'inscricoes-direcao', caption: 'O separador Inscrições: confirmar, adicionar, corrigir, lista para a porta.' },
                {
                    kind: 'callout',
                    tone: 'info',
                    title: 'Para quem não usa internet',
                    text: 'Muitos jogadores inscrevem-se de viva voz. Em **Inscrições** › **Adicionar**, escreva o nome, o parceiro e o telemóvel. O email é opcional e a inscrição fica logo confirmada.',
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
            lead: 'As inscrições confirmadas passam a equipas com uma letra. No dia, marca-se quem pagou.',
            blocks: [
                { kind: 'guide', id: 'torneio-equipas' },
                { kind: 'image', shot: 'torneio-equipas', caption: 'Equipas com letra, estado do pagamento e totais da caixa.' },
            ],
        },
        {
            id: 'sorteio',
            title: 'Sorteio e folhas das jornadas',
            lead: 'Um clique cria todas as jornadas, com mesas e folgas. As folhas impressas vão para a parede.',
            blocks: [
                { kind: 'guide', id: 'torneio-sorteio' },
                { kind: 'image', shot: 'torneio-sorteio', caption: 'O resumo do sorteio antes de confirmar.' },
                { kind: 'image', shot: 'impressao-jornadas', caption: 'Folha de jornada impressa: mesa, equipas e quadrados para os pontos.' },
            ],
        },
        {
            id: 'no-dia',
            title: 'No dia: resultados e classificação ao vivo',
            lead: 'Cada mesa que acaba dita os pontos; quem está no backoffice escreve-os. A classificação atualiza-se sozinha no site e no televisor.',
            blocks: [
                { kind: 'guide', id: 'torneio-resultados' },
                { kind: 'image', shot: 'torneio-resultados', caption: 'Lançar resultados: escreva os pontos de uma dupla, a outra completa-se.' },
                { kind: 'image', shot: 'torneio-resultados-telemovel', caption: 'O mesmo no telemóvel, ao pé das mesas.', device: 'phone' },
                { kind: 'guide', id: 'torneio-ao-vivo' },
                { kind: 'callout', tone: 'warning', title: 'Antes de ligar o televisor', text: 'Decida se o site mostra os nomes dos jogadores (**Regras** › **Mostrar nomes dos jogadores no site**). Desligado, as equipas sem nome aparecem como «Equipa A», «Equipa B»…' },
                { kind: 'image', shot: 'torneio-ecra', caption: 'Ecrã do pavilhão: classificação em letra grande no televisor.', device: 'screen' },
                { kind: 'image', shot: 'publico-classificacao', caption: 'A classificação ao vivo no telemóvel de quem assiste.', device: 'phone' },
                { kind: 'guide', id: 'torneio-imprevistos' },
            ],
        },
        {
            id: 'fecho',
            title: 'Fase final, pódio e fecho',
            lead: 'Termina-se o torneio para mostrar o pódio, imprime-se a classificação e conta-se o que aconteceu.',
            blocks: [
                { kind: 'guide', id: 'torneio-final' },
                { kind: 'image', shot: 'torneio-classificacao', caption: 'Classificação final com o pódio.' },
                { kind: 'image', shot: 'torneio-quadro', caption: 'Quadro das eliminatórias, com o vencedor de cada jogo.' },
                { kind: 'guide', id: 'galeria-album', heading: 'Depois: fotografias na galeria' },
            ],
        },
        {
            id: 'listas',
            title: 'Listas de verificação',
            lead: 'Para imprimir e riscar. Ninguém se esquece da extensão para o televisor.',
            blocks: [
                { kind: 'checklist', title: 'Duas semanas antes', items: ['Evento publicado com inscrições abertas e prazo definido', 'Notícia publicada e link partilhado nos grupos', 'Preço e prémios decididos e escritos no evento'] },
                { kind: 'checklist', title: 'Na véspera', items: ['Inscrições pendentes confirmadas', 'Inscrições por telefone acrescentadas em Adicionar', 'Torneio preparado e equipas importadas', 'Mesas contadas e indicadas em Regras'] },
                { kind: 'checklist', title: 'No dia, antes de começar', items: ['Pagamentos marcados em Equipas', 'Sorteio feito', 'Folhas das jornadas e lista de equipas impressas', 'Televisor ligado em Ecrã do pavilhão', 'Telemóvel ou portátil com sessão iniciada e bateria', 'Link da classificação partilhado no WhatsApp'] },
                { kind: 'checklist', title: 'No fim', items: ['Todos os resultados lançados', 'Torneio terminado (pódio visível no site)', 'Classificação final impressa para os prémios', 'Notícia com os vencedores e fotografias na galeria', 'Caixa conferida com o total «Recebido»'] },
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
                        ['Petanca', 'Grupos e eliminatórias', 'Jogos a 13 pontos', 'Vitória 3, derrota 0'],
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
                        ['Eliminatória direta', 'Quem perde sai. Isentos na 1.ª ronda quando faltam equipas.', 'Jogos rápidos e muitas inscrições.'],
                    ],
                },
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
                        ['Uma dupla não aparece', 'Em Equipas, «Desistiu». Os jogos que faltavam ficam anulados.'],
                        ['Escrevi os pontos na mesa errada', 'No jogo, «Anular resultado» e lançar de novo no jogo certo.'],
                        ['A soma não dá 600', 'O site recusa e diz quanto soma. Confirme a folha da mesa.'],
                        ['Esqueci-me de uma equipa e já sorteei', 'Sem resultados: «Refazer sorteio», acrescentar e sortear de novo.'],
                        ['A página pública não mostra nada', 'Antes do sorteio é normal. Depois, em Regras, confirme «Classificação ao vivo no site».'],
                        ['No televisor aparece «Equipa A» em vez dos nomes', 'Em Regras, ative «Mostrar nomes dos jogadores no site», ou dê um nome a cada equipa.'],
                        ['O browser não abre a impressão', 'Permita janelas («pop-ups») para o site e tente de novo.'],
                        ['Sem internet no pavilhão', 'Use os dados do telemóvel. Os resultados guardam-se assim que a ligação volta.'],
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
            { label: '4. Televisor', text: 'Ecrã do pavilhão › ecrã inteiro.' },
            { label: '5. Resultados', text: 'Pontos de uma dupla › Enter. A outra completa-se.' },
            { label: '6. Imprevistos', text: 'Adiar · Corrigir · Anular resultado · Desistiu.' },
            { label: '7. Fecho', text: 'Terminar torneio › Imprimir › Classificação.' },
        ],
    },
};
