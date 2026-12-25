import type { Manual, ManualBlock, ManualChapter } from './types';

/**
 * One sheet per job, to hand out before the tournament: whoever is at the
 * registrations table never needs to read about the TV. Short on purpose; the
 * whys are in the club manual and in the guides of the help center.
 */

interface Task {
    id: string;
    title: string;
    lead: string;
    /** Where it is done, with what, and when. */
    facts: [string, string][];
    steps: string[];
    trouble: [string, string][];
}

const sheet = ({ id, title, lead, facts, steps, trouble }: Task): ManualChapter => {
    const blocks: ManualBlock[] = [
        { kind: 'table', head: ['Antes de começar', ''], rows: facts.map(([k, v]) => [`**${k}**`, v]) },
        { kind: 'checklist', title: 'Passo a passo', items: steps },
        { kind: 'table', title: 'E se…', head: ['Acontece isto', 'Faça isto'], rows: trouble },
    ];
    return { id, title, lead, blocks };
};

const TASKS: Task[] = [
    {
        id: 'responsavel', title: 'Responsável do torneio',
        lead: 'Decide como se joga, distribui as tarefas e responde às dúvidas. Não precisa de estar ao computador.',
        facts: [['Quando', 'Começa duas semanas antes e acaba na entrega de prémios.'], ['Precisa de', 'O seu acesso ao site, com **Eventos** e **Torneios**.']],
        steps: [
            'Crie o evento em **Clubes** › o clube › **Eventos** › **Novo torneio** e publique-o.',
            'Em **Torneios**, escolha como se joga, diga quantas pistas há e carregue em **Preparar o torneio**.',
            'Joga sempre da mesma maneira? Basta **Usar as mesmas regras**.',
            'Em **Regras** › **E quem perde?**, ligue a consolação e a complementar. Carregue em **Guardar regras**.',
            'Decida os prémios de cada quadro.',
            'Peça a um administrador que dê acesso, em **Acessos**, a quem vai ajudar.',
            'Dê a cada pessoa a ficha da sua tarefa.',
            'No dia, leia a folha **Como se joga** em voz alta antes do sorteio.',
            'No fim, confira a classificação e só depois autorize **Terminar torneio**.',
        ],
        trouble: [
            ['Inscreveram-se equipas a mais para o dia', 'Leia a previsão de tempo em **Jogos e resultados**. Escolha **Eliminatória direta** ou menos jornadas.'],
            ['Discussão sobre uma regra', 'Vale o regulamento da associação. O que está em **Regras** é o que o site aplica.'],
        ],
    },
    {
        id: 'divulgacao', title: 'Divulgação',
        lead: 'Faz chegar o torneio às pessoas: o cartaz no café, a imagem no grupo, o pódio no fim.',
        facts: [['Quando', 'Um mês antes, na última semana, depois do sorteio e no fim.'], ['Precisa de', 'Telemóvel ou computador. Está tudo no botão **Divulgar** do evento.']],
        steps: [
            'Em **Eventos**, na linha do torneio, carregue no megafone (**Divulgar**).',
            'Em **O que quer anunciar?**, escolha **Inscrições abertas**.',
            'Escolha o formato: **Cartaz A4** para imprimir, **Quadrado** ou **História** para as redes.',
            'Confirme a data, a hora, o local e o preço na imagem.',
            'Carregue em **Descarregar** e em **Copiar texto**, e envie para os grupos.',
            'Repita com **Últimos lugares**, **Sorteio feito** e, no fim, **Pódio**.',
        ],
        trouble: [
            ['A data ou o preço estão errados', 'Corrija no evento, em **Eventos**. A imagem muda sozinha.'],
            ['Quer mostrar nomes ou fotografias de jogadores', 'Peça primeiro autorização às pessoas.'],
        ],
    },
    {
        id: 'inscricoes', title: 'Mesa das inscrições',
        lead: 'Recebe as equipas, confirma os nomes e o dinheiro. É a primeira cara que as pessoas veem.',
        facts: [['Quando', 'Na véspera e na hora antes do primeiro jogo.'], ['Precisa de', 'Computador ou telemóvel com internet, trocos e uma caixa.']],
        steps: [
            'Na véspera, em **Inscrições**, confirme as que estão pendentes.',
            'No dia, em **Torneios** › **Equipas**, carregue em **Importar inscrições**.',
            'Acrescente quem chegou sem se inscrever, em **Adicionar equipa**.',
            'Escreva o clube de cada equipa, se vierem de vários.',
            'Ao receber o dinheiro, carregue em **Pagou** nessa equipa.',
            'Parceiros à sorte? Carregue em **Formar equipas à sorte** quando estiverem todos.',
            'Leia os avisos a amarelo e resolva-os.',
            'Avise a mesa dos sorteios: «equipas fechadas».',
        ],
        trouble: [
            ['Falta o parceiro a uma equipa', 'Carregue no lápis (**Editar**) e escreva o nome de quem o substitui.'],
            ['Chegou uma equipa depois do sorteio', 'Fale com a mesa dos sorteios. Só entra se ainda não houver resultados.'],
            ['O dinheiro não bate certo', 'Compare com **Recebido**, em cima, e filtre por **Por pagar**.'],
        ],
    },
    {
        id: 'resultados', title: 'Mesa dos sorteios',
        lead: 'Faz o sorteio, gera a fase final e a consolação, e imprime. Trabalha sentado, com calma.',
        facts: [['Quando', 'Do fecho das equipas até ao pódio.'], ['Precisa de', 'Computador, impressora e a página **Torneios** › **Jogos e resultados**.']],
        steps: [
            'Leia o resumo antes do sorteio: jogos, pistas e tempo previsto.',
            'Imprima e afixe **Como se joga**.',
            'Carregue em **Fazer o sorteio** e imprima as **Folhas das jornadas**.',
            'Diga a cada equipa a sua letra. É assim que aparece no televisor.',
            'Acabada a primeira fase, em **Classificação**, carregue em **Gerar fase final**.',
            'Quando aparecer **Sortear a consolação** ou **Sortear a complementar**, carregue.',
            'Se cada ronda for sorteada, carregue em **Sortear** no fim da anterior.',
            'Imprima os quadros em **Imprimir** e afixe-os.',
            'Com todos os jogos lançados, carregue em **Terminar torneio**.',
        ],
        trouble: [
            ['Sorteei cedo de mais', 'No primeiro sorteio, **Refazer sorteio**. Nos seguintes, **Anular o último sorteio**. Sempre antes de lançar resultados.'],
            ['A folha diz «A definir»', 'Nas séries, só o 1.º jogo se sabe logo. Escreva os outros à mão ou imprima de novo.'],
            ['Empate na última vaga', 'Em **Classificação**, escolha quem passa ou use **Tirar à sorte**.'],
            ['Uma equipa foi-se embora', 'Em **Equipas**, **Desistiu**. Os jogos que faltam resolvem-se sozinhos.'],
            ['Não aparece **Terminar torneio**', 'Falta um jogo ou um sorteio. A frase no cimo da página diz qual.'],
        ],
    },
    {
        id: 'pistas', title: 'Nas pistas',
        lead: 'Chama as equipas, vê quem ganhou e lança os pontos no telemóvel. Dois toques por jogo.',
        facts: [['Quando', 'Durante todos os jogos. Podem ser duas pessoas, cada uma com o seu telemóvel.'], ['Precisa de', 'Telemóvel carregado, com o seu acesso, e pistas numeradas.']],
        steps: [
            'Abra **Torneios** › **Jogos e resultados** no telemóvel.',
            'Carregue em **Chamar os próximos** e diga as pistas em voz alta.',
            'Quando um jogo acabar, carregue em **Ganhou** na equipa vencedora.',
            'Toque nos pontos de quem perdeu. A pista fica livre.',
            'Diga a quem perdeu se ainda joga: veja se vai à consolação.',
            'Chame o jogo seguinte.',
        ],
        trouble: [
            ['Enganou-se nos pontos', '**Corrigir** nesse jogo. Se já houver resultado no jogo seguinte, anule esse primeiro.'],
            ['Uma equipa não aparece', '**Voltar à fila** e chame outro jogo.'],
            ['Acabou o tempo', 'Só com limite de tempo em **Regras**: escolha primeiro os pontos de quem ganhou.'],
            ['Ficou sem internet', 'Aponte na folha da jornada e lance depois.'],
        ],
    },
    {
        id: 'televisor', title: 'Televisor',
        lead: 'Põe as chamadas e a classificação à vista de todos. Depois de ligado, trabalha sozinho.',
        facts: [['Quando', 'Uma hora antes do primeiro jogo.'], ['Precisa de', 'Portátil com carregador, cabo HDMI e internet. Não precisa de sessão iniciada.']],
        steps: [
            'Ligue o portátil ao televisor e à corrente.',
            'Abra no site a página do torneio e carregue em **Modo ecrã**.',
            'Carregue no botão de ecrã inteiro, no canto de cima.',
            'Desligue a suspensão do ecrã no portátil.',
            'Aponte um telemóvel ao código QR e confirme que abre a página do torneio.',
            'Depois do sorteio, veja aparecer o primeiro jogo chamado.',
        ],
        trouble: [
            ['O ecrã parou de mudar', 'Confirme a internet e atualize a página (F5).'],
            ['Quer parar num ecrã', 'Carregue no botão de pausa, em cima. Outra vez para continuar.'],
            ['Aparecem só letras em vez de nomes', 'É de propósito. Para mostrar nomes, ligue a opção em **Regras**.'],
        ],
    },
    {
        id: 'premios', title: 'Entrega de prémios',
        lead: 'Fecha o dia em festa: pódio de cada quadro, certificados e fotografia.',
        facts: [['Quando', 'Da última meia-final até ao fim.'], ['Precisa de', 'Prémios separados por quadro, papel mais grosso e impressora.']],
        steps: [
            'Separe os prémios: principal, consolação e complementar.',
            'Depois de **Terminar torneio**, veja os lugares em **Classificação**.',
            'Em **Imprimir** › **Certificados…**, escolha **Pódio** e imprima na horizontal.',
            'Comece pela complementar, depois a consolação, e acabe no principal.',
            'Para a fotografia, pare o televisor no pódio com o botão de pausa.',
            'Peça à **Divulgação** que envie o pódio para os grupos.',
        ],
        trouble: [
            ['Há dois terceiros lugares', 'Está certo: sem jogo do 3.º lugar, partilham-no as duas equipas.'],
            ['Um nome está mal escrito', 'Em **Equipas**, carregue no lápis (**Editar**), corrija e imprima de novo.'],
        ],
    },
];

export const PETANCA_TASKS_MANUAL: Manual = {
    id: 'petanca-tarefas',
    title: 'Fichas do Torneio de Petanca',
    subtitle: 'Uma folha por tarefa, para entregar a quem ajuda',
    audience: 'Voluntários e Direção',
    version: '1.0',
    handout: true,
    chapters: [
        {
            id: 'equipa',
            title: 'Quem faz o quê',
            lead: 'Imprima, escreva os nomes e entregue a cada pessoa só a folha da sua tarefa. Num torneio pequeno, a mesma pessoa faz várias.',
            blocks: [
                { kind: 'table', head: ['Tarefa', 'O que faz', 'Nome e telemóvel'], rows: TASKS.map((t) => [`**${t.title}**`, t.lead.split('. ')[0].replace(/\.$/, '') + '.', '']) },
                {
                    kind: 'flow',
                    steps: [
                        { title: 'Antes', text: 'Responsável e Divulgação.' },
                        { title: 'À chegada', text: 'Mesa das inscrições e Televisor.' },
                        { title: 'Sorteio', text: 'Mesa dos sorteios.' },
                        { title: 'Jogos', text: 'Nas pistas.' },
                        { title: 'Quadros', text: 'Principal, consolação e complementar.' },
                        { title: 'Fim', text: 'Entrega de prémios.' },
                    ],
                },
                { kind: 'callout', tone: 'tip', title: 'Não sabe um passo?', text: 'No site, o botão **Como funciona** abre os guias do ecrã em que está, alguns com vídeo.' },
            ],
        },
        ...TASKS.map(sheet),
    ],
};
