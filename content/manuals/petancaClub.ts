import { DURATION_TABLE, GLOSSARY, WAYS_TABLE } from './petancaFormats';
import type { Manual } from './types';

/**
 * Running a petanca club for a whole season: access, page, calendar, the
 * tournament day by the courts, the ranking and the prize draws. Written for a
 * volunteer who has never opened the backoffice. The rules quoted are the
 * site's defaults, never anybody's rulebook.
 */
export const PETANCA_CLUB_MANUAL: Manual = {
    id: 'clube-petanca',
    title: 'Manual do Clube de Petanca',
    subtitle: 'Da primeira página ao pódio da época',
    audience: 'Direção e voluntários do clube',
    version: '2.0',
    chapters: [
        {
            id: 'visao-geral',
            title: 'Como funciona',
            lead: 'O site guarda a página do clube, as inscrições, os jogos e o ranking. Este manual segue a ordem em que as coisas acontecem.',
            blocks: [
                {
                    kind: 'flow',
                    steps: [
                        { title: 'Clube', text: 'Acesso para quem o gere e página no site.' },
                        { title: 'Evento', text: 'Data, preço e inscrições abertas.' },
                        { title: 'Divulgação', text: 'Cartaz, imagens e texto para o WhatsApp.' },
                        { title: 'Dia do torneio', text: 'Sorteio, chamadas para as pistas e resultados.' },
                        { title: 'Pódio', text: 'Fase final, prémios e certificados.' },
                        { title: 'Época', text: 'Ranking do ano e sorteios de prémios.' },
                    ],
                },
                {
                    kind: 'table',
                    title: 'Quem precisa de quê',
                    head: ['Quem', 'O que usa', 'O que faz'],
                    rows: [
                        ['Administrador do site', 'Computador', 'Cria o clube e dá o acesso.'],
                        ['Responsável do clube', 'Computador ou telemóvel', 'Trata da página, dos torneios e dos sorteios.'],
                        ['Quem está nas pistas', 'Telemóvel com bateria e internet', 'Chama os jogos e lança os resultados.'],
                        ['Jogadores e público', 'O próprio telemóvel, sem conta', 'Inscrevem-se e seguem os jogos.'],
                    ],
                },
                { kind: 'callout', tone: 'info', title: 'As regras são as da sua associação', text: 'Os números deste manual (13 pontos, 5 jornadas, 8 equipas na fase final) são os que o site propõe. Se o regulamento da associação disser outra coisa, vale o regulamento: mude os valores em **Regras**.' },
                { kind: 'callout', tone: 'tip', title: 'Ajuda dentro do site', text: 'Em cada separador, o botão **Como funciona** abre estes mesmos passos. Não precisa de decorar nada.' },
            ],
        },
        {
            id: 'acesso',
            title: 'Dar acesso a quem gere o clube',
            lead: 'Cada pessoa entra com o seu email e só vê a parte do site de que trata.',
            blocks: [
                { kind: 'callout', tone: 'info', title: 'Primeiro, o clube', text: 'Para limitar o acesso a um clube, ele já tem de existir. Um administrador cria-o em **Clubes** › **Novo clube**, só com o nome. O resto fica para quem o vai gerir.' },
                { kind: 'guide', id: 'dar-acesso' },
                { kind: 'image', shot: 'acesso-perfil', caption: 'Escolha «Eventos e torneios», depois «Só alguns clubes», e marque o clube.' },
                { kind: 'guide', id: 'primeiro-acesso', heading: 'Para quem recebeu o acesso: entrar pela primeira vez' },
            ],
        },
        {
            id: 'pagina',
            title: 'A página do clube',
            lead: 'É a casa do clube na internet: quando se juntam, com quem falar, o próximo torneio e os últimos resultados.',
            blocks: [
                { kind: 'guide', id: 'clube-criar' },
                { kind: 'image', shot: 'clube-pagina', caption: 'A página pública do clube, com o horário, os contactos e os torneios.' },
            ],
        },
        {
            id: 'calendario',
            title: 'O calendário e o evento',
            lead: 'Marque a época inteira de uma vez, mesmo sem todos os pormenores. Cada data é um evento, e o evento é a página onde as equipas se inscrevem.',
            blocks: [
                {
                    kind: 'table',
                    title: 'Um exemplo de época',
                    head: ['Altura', 'Evento', 'Forma de jogar'],
                    rows: [
                        ['Fevereiro', 'Torneio de abertura, uma tarde', '**Suíço**'],
                        ['Maio', 'Torneio da Primavera, o dia inteiro', '**Jornadas e fase final**'],
                        ['Setembro', 'Torneio aberto a outros clubes', '**Séries de 4 com consolação**'],
                        ['Dezembro', 'Torneio de encerramento e prémios da época', '**Eliminatória direta**'],
                    ],
                },
                { kind: 'text', text: 'Em **Clubes**, abra o clube e entre em **Eventos**. O botão **Novo torneio** já traz o clube e a modalidade preenchidos. Guarde em **Rascunho** o que ainda não está certo; o público só vê o que estiver em **Publicado**.' },
                { kind: 'guide', id: 'abrir-inscricoes', heading: 'Abrir as inscrições do torneio' },
                { kind: 'image', shot: 'evento-formulario', caption: 'O evento do torneio: por equipa, com número de equipas, preço e prazo.' },
                {
                    kind: 'table',
                    title: 'Exemplo: torneio de dupletes',
                    head: ['Campo', 'Valor', 'Porquê'],
                    rows: [
                        ['Cada inscrição é de', '**Uma equipa** · 2 jogadores', 'Uma pessoa inscreve a dupla toda.'],
                        ['Equipas disponíveis', 'O dobro das pistas', 'Assim jogam todos ao mesmo tempo.'],
                        ['Inscrições até', 'A véspera, ao fim do dia', 'Dá tempo para confirmar e preparar as pistas.'],
                    ],
                },
            ],
        },
        {
            id: 'formas',
            title: 'Escolher como se joga',
            lead: 'Conte as equipas, as pistas e as horas que tem. As tabelas dizem o resto.',
            blocks: [
                WAYS_TABLE,
                DURATION_TABLE,
                { kind: 'callout', tone: 'info', title: 'De onde vêm estes tempos', text: 'São as contas que o site faz antes do sorteio: cerca de 45 minutos por jogo a 13 pontos e 40 a 11, sem contar o almoço. Ao fazer o sorteio, vê a conta certa para as suas equipas e pode mudar **Minutos por jogo**.' },
                { kind: 'image', shot: 'petanca-formatos', caption: 'As cinco formas no site. Ao escolher uma, as regras ficam preenchidas.' },
                { kind: 'guide', id: 'petanca-formatos' },
            ],
        },
        {
            id: 'consolacao',
            title: 'Quem perde continua a jogar',
            lead: 'Ninguém gosta de viajar uma hora para jogar meia. Com a consolação, quem perde cedo ganha um quadro só seu.',
            blocks: [
                {
                    kind: 'table',
                    title: 'Os três quadros',
                    head: ['Quadro', 'Quem lá joga', 'O que se ganha'],
                    rows: [
                        ['**Principal**', 'Quem passa a série ou as jornadas', 'O torneio: 1.º, 2.º, 3.º e 4.º lugar'],
                        ['**Consolação**', 'Quem não passa, ou perde o primeiro jogo na eliminatória direta', 'Vencedor e lugares próprios'],
                        ['**Complementar**', 'Quem perde o primeiro jogo da consolação', 'Vencedor e lugares próprios'],
                    ],
                },
                { kind: 'guide', id: 'petanca-consolacao' },
                { kind: 'image', shot: 'quadros', caption: 'Os quadros no site. Cada um tem o seu vencedor.' },
                GLOSSARY,
                { kind: 'callout', tone: 'tip', title: 'Anuncie antes do sorteio', text: 'Quem vai à consolação, que prémios tem e em que pistas se joga. A folha **Imprimir** › **Como se joga** já traz a primeira parte escrita.' },
            ],
        },
        {
            id: 'divulgar',
            title: 'Divulgar o torneio',
            lead: 'O cartaz, as imagens e o texto saem feitos dos dados do evento. Só tem de os rever e enviar.',
            blocks: [
                { kind: 'guide', id: 'divulgar-evento' },
                { kind: 'image', shot: 'divulgar', caption: 'Escolha o que quer anunciar, a imagem e o estilo. O texto está ao lado, pronto a copiar.' },
                {
                    kind: 'table',
                    title: 'Quando enviar',
                    head: ['Altura', 'O que anunciar'],
                    rows: [
                        ['Um mês antes', '**Inscrições abertas**, com o cartaz afixado na sede e no café'],
                        ['Na última semana', '**Últimos lugares**, se restarem poucos'],
                        ['Depois do sorteio', '**Sorteio feito**, para cada equipa ver os seus jogos'],
                        ['No fim', '**Pódio**, com os parabéns aos vencedores'],
                    ],
                },
            ],
        },
        {
            id: 'inscricoes',
            title: 'Inscrições e pagamentos',
            lead: 'Quem se inscreve no site e quem telefona ficam na mesma lista. No dia, marca-se quem pagou.',
            blocks: [
                { kind: 'guide', id: 'gerir-inscricoes' },
                { kind: 'image', shot: 'inscricoes', caption: 'As inscrições do torneio: confirmar, acrescentar e imprimir a lista.' },
                { kind: 'guide', id: 'torneio-equipas' },
                { kind: 'image', shot: 'equipas', caption: 'As equipas com a sua letra, o clube e o pagamento. Em cima, o dinheiro recebido e em falta.' },
                { kind: 'guide', id: 'petanca-melee' },
            ],
        },
        {
            id: 'torneio',
            title: 'O torneio, do princípio ao fim',
            lead: 'A sequência completa numa só lista. Os capítulos seguintes explicam com calma o que se passa junto às pistas.',
            blocks: [
                { kind: 'guide', id: 'petanca-organizar' },
                { kind: 'image', shot: 'sorteio-resumo', caption: 'Antes do sorteio, o site diz quantos jogos são e quanto tempo devem levar.' },
            ],
        },
        {
            id: 'pistas',
            title: 'No dia, ao pé das pistas',
            lead: 'Basta um telemóvel. O site diz que jogo vai para que pista, e o resultado lança-se em dois toques.',
            blocks: [
                { kind: 'guide', id: 'petanca-pistas' },
                {
                    kind: 'gallery',
                    device: 'phone',
                    items: [
                        { shot: 'pistas-chamar', caption: '1. As pistas livres e os jogos a chamar.' },
                        { shot: 'pistas-jogo', caption: '2. O jogo acabou: «Ganhou» na equipa vencedora.' },
                        { shot: 'pistas-pontos', caption: '3. Um toque nos pontos de quem perdeu.' },
                    ],
                },
                { kind: 'callout', tone: 'tip', title: 'O relógio', text: 'Cada jogo chamado mostra há quanto tempo começou. Se definiu **Limite de tempo por jogo**, o relógio conta para trás. Avise as equipas uns minutos antes do fim.' },
                { kind: 'callout', tone: 'info', title: 'Duas pessoas ao mesmo tempo', text: 'Podem lançar resultados em dois telemóveis, cada pessoa com o seu acesso. Os dois ecrãs acertam-se sozinhos.' },
            ],
        },
        {
            id: 'televisor',
            title: 'O televisor da sede',
            lead: 'Quem está à sombra ou no bar vê as chamadas, os resultados e a classificação sem ir perguntar.',
            blocks: [
                { kind: 'guide', id: 'torneio-televisor' },
                { kind: 'image', shot: 'televisor', caption: 'Os jogos chamados aparecem em grande, com a pista de cada um.', device: 'screen' },
            ],
        },
        {
            id: 'imprevistos',
            title: 'Empates, desistências e outras surpresas',
            lead: 'Quase tudo se desfaz. Se tocou no botão errado, não apague nada: procure aqui.',
            blocks: [
                {
                    kind: 'table',
                    head: ['O que aconteceu', 'O que fazer'],
                    rows: [
                        ['Uma equipa chamada não aparece', '**Voltar à fila** e chame outro jogo. Quanto tempo esperar é o regulamento que diz.'],
                        ['Lancei os pontos errados', '**Corrigir** nesse jogo e lance de novo.'],
                        ['Lancei no jogo errado', '**Anular resultado**, confirme e lance no jogo certo.'],
                        ['Acabou o tempo e estão empatados', 'Joga-se mais uma mão. Lance o resultado já com o ponto que desempatou.'],
                        ['Número ímpar de equipas', 'Nada. Em cada jornada uma equipa fica isenta e o jogo conta como 13–7.'],
                        ['Empate total na última vaga da fase final', 'Em **Classificação**, escolha quem passa ou use **Tirar à sorte**.'],
                        ['Chegou uma equipa atrasada, já com o sorteio feito', 'Sem resultados lançados: **Refazer sorteio**, acrescente-a e sorteie de novo. Com resultados, já não entra.'],
                        ['Uma equipa perdeu e quer ir embora, mas está na consolação', '**Desistiu** nessa equipa. O adversário passa sem jogar.'],
                        ['Há poucas equipas para a consolação', 'Nada. O site só a faz com duas ou mais equipas, e a complementar com seis ou mais na consolação.'],
                        ['Sorteei a ronda cedo de mais', '**Anular o último sorteio**, antes de lançar resultados dessa ronda.'],
                        ['Começou a chover', '**Adiar** nos jogos que pararam. Quando puderem jogar, **Retomar jogo**.'],
                        ['Falhou a internet', 'Aponte os resultados nas folhas das jornadas e lance-os quando voltar.'],
                    ],
                },
                { kind: 'guide', id: 'torneio-imprevistos' },
            ],
        },
        {
            id: 'fase-final',
            title: 'Fase final, pódio e certificados',
            lead: 'Os melhores jogam a eliminar, o site mostra o pódio e imprime os certificados.',
            blocks: [
                { kind: 'guide', id: 'torneio-final' },
                { kind: 'image', shot: 'podio', caption: 'O pódio no televisor, para a entrega de prémios.', device: 'screen' },
                { kind: 'image', shot: 'certificado', caption: 'Um certificado, pronto a imprimir em papel mais grosso.' },
            ],
        },
        {
            id: 'ranking',
            title: 'O ranking da época',
            lead: 'Cada torneio terminado dá pontos aos jogadores. No fim do ano, a tabela está feita.',
            blocks: [
                { kind: 'guide', id: 'clube-ranking' },
                { kind: 'image', shot: 'ranking', caption: 'O ranking no backoffice: os pontos de cada lugar e a tabela da época.' },
            ],
        },
        {
            id: 'sorteios',
            title: 'Sorteios de prémios',
            lead: 'Um cabaz ou um presunto ajudam a pagar as bolas. O site guarda os números vendidos, o dinheiro e o resultado.',
            blocks: [
                { kind: 'callout', tone: 'warning', title: 'Antes de vender o primeiro número', text: 'Vender números para um sorteio pode precisar de autorização. Confirme com a câmara municipal antes de começar.' },
                { kind: 'guide', id: 'sorteio-organizar' },
                { kind: 'guide', id: 'sorteio-vender-sortear' },
                {
                    kind: 'gallery',
                    device: 'phone',
                    items: [
                        { shot: 'sorteio-numeros', caption: 'Toque nos números que a pessoa quer.' },
                        { shot: 'sorteio-venda', caption: 'Escreva o nome e marque **Já pagou** se recebeu o dinheiro.' },
                        { shot: 'sorteio-contas', caption: 'As contas: recebido, em falta e por vendedor.' },
                    ],
                },
                { kind: 'image', shot: 'sorteio-ecra', caption: 'No dia, o número premiado aparece no televisor.', device: 'screen' },
            ],
        },
        {
            id: 'listas',
            title: 'Listas de verificação',
            lead: 'Para imprimir e riscar.',
            blocks: [
                { kind: 'checklist', title: 'Uma semana antes', items: ['Inscrições pendentes confirmadas', 'Quem telefonou, acrescentado em **Adicionar**', 'Anúncio enviado para os grupos', 'Forma de jogar escolhida e torneio preparado', 'Pistas contadas e marcadas com um número bem visível', 'Prémios comprados, também os da consolação, e folhas para os certificados', 'Quem vai estar nas pistas já entrou com o seu acesso'] },
                { kind: 'checklist', title: 'No dia, antes do primeiro jogo', items: ['Telemóveis carregados e uma bateria de reserva', 'Equipas todas em **Equipas** e pagamentos marcados', 'Tempo previsto conferido, com a hora do almoço', 'Sorteio feito e folhas das jornadas afixadas', 'Televisor ligado em **Ecrã do pavilhão**', 'Folha **Como se joga** afixada e lida em voz alta: pontos, atrasos e quem vai à consolação', 'Fita métrica, bolas de reserva e água'] },
                { kind: 'checklist', title: 'Depois', items: ['Todos os resultados lançados e **Terminar torneio** confirmado', 'Certificados e classificação impressos', 'Dinheiro conferido com o total **Recebido**', 'Pódio partilhado nos grupos', 'Fotografias na galeria', 'Nomes e ranking conferidos em **Clubes** › **Ranking**'] },
            ],
        },
    ],
    quickCard: {
        title: 'Cartão de bolso: o dia nas pistas',
        items: [
            { label: '1. Pagamentos', text: 'Torneios › Equipas › «Pagou» em cada equipa.' },
            { label: '2. Sorteio', text: 'Jogos e resultados › Fazer o sorteio › Imprimir as folhas.' },
            { label: '3. Chamar', text: '«Chamar os próximos». As equipas vão para a pista indicada.' },
            { label: '4. Resultado', text: '«Ganhou» na equipa vencedora › pontos de quem perdeu.' },
            { label: '5. Engano', text: '«Corrigir» no jogo. Faltou uma equipa: «Voltar à fila».' },
            { label: '6. Fase final', text: 'Classificação › Gerar fase final. Se houver consolação, quem não passa joga-a.' },
            { label: '7. Fecho', text: 'Terminar torneio › Imprimir › Certificados.' },
            { label: 'Ajuda', text: '«Como funciona», em cima, em qualquer separador.' },
        ],
    },
};
