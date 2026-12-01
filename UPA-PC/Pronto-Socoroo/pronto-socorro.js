/* ==========================================================
   SUS INTELIGENTE - PRONTO-SOCORRO
   Triagem assistida por IA a partir de sintomas e relato.

   COMO FUNCIONA
   - A análise roda no navegador, com regras clínicas explícitas
     (auditáveis e sem "alucinação"). Priorização inspirada no
     Protocolo de Manchester.
   - Para usar um modelo de IA de verdade, defina API_URL abaixo.
     A chave da API NUNCA deve ficar neste arquivo: crie um
     servidor (back-end) que receba os dados, chame o modelo e
     devolva um JSON no mesmo formato do objeto retornado por
     analisar(). Se o servidor falhar, a análise local assume.

   AVISO: ferramenta de apoio. Não substitui profissional de saúde.
   ========================================================== */

(function () {
    'use strict';

    const API_URL = null;          // ex.: "/api/triagem"
    const ATRASO_SIMULADO_MS = 900;

    const $ = (id) => document.getElementById(id);

    /* ------------------------------------------------------
       UTILITÁRIOS
       ------------------------------------------------------ */

    function normalizar(texto) {
        return (texto || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    function el(tag, classe, texto) {
        const e = document.createElement(tag);
        if (classe) e.className = classe;
        if (texto !== undefined) e.textContent = texto;
        return e;
    }

    function esperar(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    /* ------------------------------------------------------
       NÍVEIS DE PRIORIDADE (inspirados em Manchester)
       ------------------------------------------------------ */

    const NIVEIS = {
        'nao-urgente':   { ordem: 0, rotulo: 'Não urgente',   cor: 'azul',     prazo: 'até 240 minutos' },
        'pouco-urgente': { ordem: 1, rotulo: 'Pouco urgente', cor: 'verde',    prazo: 'até 120 minutos' },
        'urgente':       { ordem: 2, rotulo: 'Urgente',       cor: 'amarelo',  prazo: 'até 60 minutos' },
        'muito-urgente': { ordem: 3, rotulo: 'Muito urgente', cor: 'laranja',  prazo: 'até 10 minutos' },
        'emergencia':    { ordem: 4, rotulo: 'Emergência',    cor: 'vermelho', prazo: 'atendimento imediato' }
    };

    const PROTOCOLO_BASE = {
        'emergencia': [
            'Acionar a equipe médica imediatamente e encaminhar à sala de emergência.',
            'Iniciar monitorização contínua (ECG, saturação e pressão) e obter acesso venoso.',
            'Se o paciente estiver fora da unidade, ligar para o SAMU (192) e não deslocá-lo por conta própria.'
        ],
        'muito-urgente': [
            'Avaliação médica em até 10 minutos.',
            'Aferir todos os sinais vitais e repetir a cada 15 minutos.',
            'Manter o paciente em observação direta até ser avaliado.'
        ],
        'urgente': [
            'Avaliação médica em até 60 minutos.',
            'Aferir os sinais vitais e reavaliar se houver piora.',
            'Orientar o paciente a avisar a equipe se surgirem novos sintomas.'
        ],
        'pouco-urgente': [
            'Atendimento em até 120 minutos.',
            'Aferir os sinais vitais na triagem e reavaliar se houver piora.'
        ],
        'nao-urgente': [
            'Atendimento em até 240 minutos ou encaminhamento à Unidade Básica de Saúde (UBS).',
            'Orientar os sinais de alerta que exigem retorno imediato ao pronto-socorro.'
        ]
    };

    const NOMES_VITAIS = {
        pa: 'Pressão arterial',
        fc: 'Frequência cardíaca',
        sat: 'Saturação de oxigênio',
        temp: 'Temperatura'
    };

    /* ------------------------------------------------------
       SINTOMAS: padrões de texto (já sem acentos), peso no
       score, nível mínimo, alerta, aferições e conduta.
       ------------------------------------------------------ */

    const SINTOMAS = {
        'dor-peito': {
            rotulo: 'Dor ou aperto no peito',
            re: /dor (no|do|em) (o )?peito|dor toracica|aperto (no|do) peito|pressao (no|do) peito|peito (apertado|doendo)/,
            peso: 4, nivelMin: 'muito-urgente', aferir: ['pa', 'fc', 'sat'],
            alerta: { cor: 'vermelho', titulo: 'Dor ou aperto no peito', texto: 'Pode indicar infarto, embolia pulmonar ou outra causa grave. Exige ECG e avaliação médica prioritária.', tag: 'Alta prioridade' },
            passo: 'ECG de 12 derivações em até 10 minutos e monitorização cardíaca.'
        },
        'falta-ar': {
            rotulo: 'Falta de ar',
            re: /falta de ar|sem ar|dificuldade (para|de|em) respirar|nao consegue respirar|respirando mal|ofegan|respiracao (rapida|dificil)/,
            peso: 4, nivelMin: 'muito-urgente', aferir: ['sat', 'fc'],
            alerta: { cor: 'vermelho', titulo: 'Dificuldade para respirar', texto: 'Pode indicar insuficiência respiratória, crise de asma, pneumonia ou embolia. Verificar a saturação imediatamente.', tag: 'Alta prioridade' },
            passo: 'Oximetria imediata, manter o paciente sentado e avaliar necessidade de oxigênio.'
        },
        'desmaio': {
            rotulo: 'Desmaio ou perda de consciência',
            re: /desmai|perdeu (a )?consciencia|apagou|inconsciente|nao responde|sincope/,
            peso: 4, nivelMin: 'muito-urgente', aferir: ['pa', 'fc'],
            alerta: { cor: 'vermelho', titulo: 'Perda de consciência', texto: 'Pode ter causa cardíaca, neurológica ou metabólica. Precisa de avaliação médica prioritária.', tag: 'Alta prioridade' },
            passo: 'ECG, glicemia capilar e pressão arterial deitado e em pé.'
        },
        'convulsao': {
            rotulo: 'Convulsão',
            re: /convuls|ataque epilep|crise epilep/,
            peso: 6, nivelMin: 'emergencia', aferir: ['sat', 'temp'],
            alerta: { cor: 'vermelho', titulo: 'Convulsão', texto: 'Proteger o paciente e as vias aéreas. Investigar febre, glicemia, trauma e uso de medicamentos.', tag: 'Emergência' },
            passo: 'Proteger a cabeça, deitar de lado, não colocar nada na boca, anotar a duração e medir a glicemia.'
        },
        'avc': {
            rotulo: 'Sinais neurológicos (rosto torto, fala alterada, fraqueza de um lado)',
            re: /rosto (torto|caido)|boca (torta|caida)|fala (enrolada|arrastada|alterada)|dificuldade (para|de) falar|nao consegue falar|fraqueza (de um lado|no braco|na perna|em um lado)|perdeu a forca|formigamento (de um lado|no rosto|no braco)|perda (subita )?de visao|\bavc\b|derrame/,
            peso: 6, nivelMin: 'emergencia', aferir: ['pa'],
            alerta: { cor: 'vermelho', titulo: 'Sinais de AVC', texto: 'Fraqueza de um lado, rosto torto ou fala alterada: cada minuto conta. Registrar o horário em que os sintomas começaram.', tag: 'Tempo crítico' },
            passo: 'Acionar o protocolo de AVC: registrar o horário de início, medir a glicemia e solicitar avaliação médica e tomografia.'
        },
        'sangramento': {
            rotulo: 'Sangramento',
            re: /sangramento|hemorragia|muito sangue|sangrando|vomit\w* sangue|sangue (nas|na) (fezes|urina)|tosse com sangue|escarro com sangue/,
            peso: 4, nivelMin: 'urgente', aferir: ['pa', 'fc'],
            alerta: { cor: 'amarelo', titulo: 'Sangramento', texto: 'Avaliar volume e origem. Sangramento intenso pode levar a choque.', tag: 'Atenção' },
            passo: 'Compressão direta no local, acesso venoso e avaliação de sinais de choque.'
        },
        'rigidez-nuca': {
            rotulo: 'Rigidez na nuca',
            re: /rigidez (na|de) nuca|pescoco (duro|rigido|travado)|nuca (dura|rigida)/,
            peso: 4, nivelMin: 'muito-urgente', aferir: ['temp', 'pa'],
            alerta: { cor: 'vermelho', titulo: 'Rigidez na nuca', texto: 'Principalmente com febre ou dor de cabeça, pode indicar meningite. Avaliação médica imediata.', tag: 'Alta prioridade' },
            passo: 'Precaução respiratória (gotículas) até a avaliação médica.'
        },
        'suicidio': {
            rotulo: 'Risco de autolesão ou suicídio',
            re: /suicid|quero morrer|vontade de morrer|tirar (a )?minha vida|me matar|acabar com (a )?minha vida|automutil|me cortar/,
            peso: 6, nivelMin: 'muito-urgente', aferir: [],
            alerta: { cor: 'vermelho', titulo: 'Risco de autolesão', texto: 'Acolher, não deixar o paciente sozinho e retirar objetos de risco. CVV: 188 (24 h, gratuito).', tag: 'Prioridade máxima' },
            passo: 'Manter acompanhamento contínuo, acolhimento e avaliação psiquiátrica urgente.'
        },
        'intoxicacao': {
            rotulo: 'Possível intoxicação',
            re: /intoxica|overdose|ingeriu (veneno|produto|remedio)|tomou (muito|muitos) (remedio|comprimido)|envenen/,
            peso: 4, nivelMin: 'muito-urgente', aferir: ['pa', 'fc', 'sat'],
            alerta: { cor: 'vermelho', titulo: 'Possível intoxicação', texto: 'Identificar a substância, a quantidade e o horário. Disque-Intoxicação: 0800 722 6001.', tag: 'Alta prioridade' },
            passo: 'Guardar a embalagem da substância e contatar o centro de informação toxicológica.'
        },
        'confusao': {
            rotulo: 'Confusão ou sonolência excessiva',
            re: /confus|desorient|muito sonolent|sonolencia|agitad|delirio|fala (sem sentido|incoerente)|nao reconhece/,
            peso: 4, nivelMin: 'muito-urgente', aferir: ['pa', 'sat', 'temp'],
            alerta: { cor: 'vermelho', titulo: 'Alteração do estado mental', texto: 'Confusão ou sonolência podem indicar infecção grave, AVC, hipoglicemia ou intoxicação.', tag: 'Alta prioridade' },
            passo: 'Medir a glicemia capilar e avaliar o nível de consciência.'
        },
        'alergia': {
            rotulo: 'Reação alérgica',
            re: /alergi|urticaria|inchaco (no|na|em) (rosto|labio|lingua|garganta)|garganta fechando|labio inchado|lingua inchada|coceira (pelo corpo|generalizada)/,
            peso: 3, nivelMin: 'urgente', aferir: ['sat', 'pa'],
            alerta: { cor: 'amarelo', titulo: 'Reação alérgica', texto: 'Observar inchaço de lábios, língua ou garganta e falta de ar: pode evoluir para anafilaxia.', tag: 'Observar' },
            passo: 'Remover o alérgeno e observar as vias aéreas; seguir o protocolo de anafilaxia se houver falta de ar.'
        },
        'trauma': {
            rotulo: 'Queda, pancada ou ferimento',
            re: /\b(queda|caiu|acidente|bateu|pancada|atropel\w*|trauma\w*|fratura|quebrou|corte|ferimento|facada|tiro|queimadura|torceu)\b/,
            peso: 3, aferir: ['pa', 'fc'],
            alerta: { cor: 'amarelo', titulo: 'Trauma ou lesão', texto: 'Avaliar mecanismo, dor, deformidades e sinais de lesão interna.', tag: 'Avaliar' },
            passo: 'Imobilizar o segmento afetado e avaliar o mecanismo do trauma.'
        },
        'dor-intensa': {
            rotulo: 'Dor intensa',
            re: /dor (muito )?(forte|intensa|insuportavel|terrivel)|pior dor|muita dor/,
            peso: 3, aferir: ['pa', 'fc'],
            alerta: { cor: 'amarelo', titulo: 'Dor intensa', texto: 'Dor forte precisa de avaliação e de analgesia conforme prescrição médica.', tag: 'Avaliar' },
            passo: 'Reavaliar a dor periodicamente usando a escala de 0 a 10.'
        },
        'febre': {
            rotulo: 'Febre',
            re: /febre|febril|calafrio|temperatura alta/,
            peso: 2, aferir: ['temp'],
            passo: 'Controle de temperatura e hidratação conforme orientação médica.'
        },
        'tontura': {
            rotulo: 'Tontura',
            re: /tontur|vertigem|zonz|cabeca (rodando|girando)|tudo girando/,
            peso: 2, aferir: ['pa']
        },
        'dor-cabeca': {
            rotulo: 'Dor de cabeça',
            re: /dor de cabeca|cefaleia|enxaqueca|dor na cabeca/,
            peso: 2, aferir: ['pa']
        },
        'dor-abdominal': {
            rotulo: 'Dor abdominal',
            re: /dor (na|de|no) (barriga|abdom\w*|estomago|ventre)|barriga doendo|colica|dor abdominal|boca do estomago/,
            peso: 2, aferir: ['pa', 'fc', 'temp'],
            passo: 'Avaliação médica com exame abdominal; evitar comer e beber até ser avaliado se a dor for intensa.'
        },
        'sudorese': {
            rotulo: 'Suor frio',
            re: /suor frio|sudorese|suando (muito|frio)|muito suor/,
            peso: 2, aferir: ['pa', 'fc']
        },
        'palpitacao': {
            rotulo: 'Palpitação',
            re: /palpita|coracao (acelerado|disparado)|batedeira|taquicardia/,
            peso: 2, aferir: ['fc', 'pa']
        },
        'vomito': {
            rotulo: 'Vômito ou enjoo',
            re: /vomit|enjoo|nausea/,
            peso: 1, aferir: [],
            passo: 'Avaliar hidratação e a capacidade de ingerir líquidos.'
        },
        'diarreia': {
            rotulo: 'Diarreia',
            re: /diarrei|fezes (liquidas|soltas)|intestino solto/,
            peso: 1, aferir: [],
            passo: 'Avaliar sinais de desidratação (boca seca, urina escura, tontura ao levantar).'
        },
        'tosse': {
            rotulo: 'Tosse',
            re: /tosse|tossindo|catarro|chiado/,
            peso: 1, aferir: ['sat']
        },
        'dor-corpo': {
            rotulo: 'Dor no corpo',
            re: /dor (no|pelo) corpo|dores (musculares|no corpo)|mialgia|dor atras dos olhos|manchas vermelhas|corpo (todo )?doendo/,
            peso: 1, aferir: ['temp']
        }
    };

    const ROTULOS_CONDICOES = {
        diabetes: 'Diabetes',
        hipertensao: 'Hipertensão',
        cardiopatia: 'Doença do coração',
        respiratoria: 'Asma ou DPOC',
        imunossuprimido: 'Imunossupressão ou câncer',
        anticoagulante: 'Uso de anticoagulante',
        gestante: 'Gestação'
    };

    const ROTULOS = Object.assign(
        {},
        Object.fromEntries(Object.entries(SINTOMAS).map(([id, s]) => [id, s.rotulo])),
        ROTULOS_CONDICOES
    );

    /* ------------------------------------------------------
       COMBINAÇÕES DE ALTO RISCO
       ------------------------------------------------------ */

    const COMBINACOES = [
        {
            cond: (s) => s.has('dor-peito') && (s.has('sudorese') || s.has('falta-ar') || s.has('desmaio')),
            nivel: 'emergencia',
            alerta: { cor: 'vermelho', titulo: 'Suspeita de infarto', texto: 'Dor no peito com suor frio, falta de ar ou desmaio é uma combinação de alto risco. Acionar a equipe de emergência.', tag: 'Emergência' },
            passo: 'Acionar a sala de emergência e iniciar a monitorização contínua imediatamente.'
        },
        {
            cond: (s) => s.has('alergia') && s.has('falta-ar'),
            nivel: 'emergencia',
            alerta: { cor: 'vermelho', titulo: 'Possível anafilaxia', texto: 'Reação alérgica com falta de ar pode fechar as vias aéreas rapidamente.', tag: 'Emergência' },
            passo: 'Aplicar o protocolo de anafilaxia conforme prescrição médica e preparar suporte de via aérea.'
        },
        {
            cond: (s) => s.has('febre') && s.has('rigidez-nuca'),
            nivel: 'emergencia',
            alerta: { cor: 'vermelho', titulo: 'Suspeita de meningite', texto: 'Febre com rigidez na nuca exige avaliação médica imediata.', tag: 'Emergência' }
        },
        {
            cond: (s) => s.has('trauma') && s.has('sangramento'),
            nivel: 'emergencia',
            alerta: { cor: 'vermelho', titulo: 'Trauma com sangramento', texto: 'Controlar o sangramento e avaliar sinais de choque e lesões internas.', tag: 'Emergência' }
        },
        {
            cond: (s, d) => s.has('febre') && d.idade !== null && d.idade <= 2,
            nivel: 'muito-urgente',
            alerta: { cor: 'vermelho', titulo: 'Febre em bebê ou criança pequena', texto: 'Em crianças de até 2 anos a febre pode esconder infecção grave e a piora é rápida.', tag: 'Alta prioridade' }
        },
        {
            cond: (s) => s.has('gestante') && (s.has('sangramento') || s.has('dor-abdominal') || s.has('dor-cabeca') || s.has('falta-ar')),
            nivel: 'muito-urgente',
            alerta: { cor: 'vermelho', titulo: 'Sintomas na gestação', texto: 'Dor abdominal, sangramento, dor de cabeça forte ou falta de ar na gravidez exigem avaliação obstétrica prioritária.', tag: 'Alta prioridade' },
            passo: 'Avaliação obstétrica prioritária e aferição da pressão arterial.'
        },
        {
            cond: (s) => s.has('diabetes') && (s.has('confusao') || s.has('desmaio') || s.has('sudorese') || s.has('tontura')),
            nivel: 'urgente',
            alerta: { cor: 'amarelo', titulo: 'Possível descompensação do diabetes', texto: 'Tontura, suor frio ou confusão em quem tem diabetes podem ser glicose muito baixa ou muito alta.', tag: 'Medir glicemia' },
            passo: 'Medir a glicemia capilar imediatamente.'
        },
        {
            cond: (s) => s.has('febre') && s.has('dor-corpo'),
            nivel: 'pouco-urgente',
            alerta: { cor: 'amarelo', titulo: 'Considerar dengue', texto: 'Febre com dores no corpo ou atrás dos olhos: considerar dengue. Hidratar e observar sinais de alarme (dor abdominal forte, vômitos persistentes, sangramentos, sonolência).', tag: 'Considerar' },
            passo: 'Investigar dengue conforme protocolo local, com hidratação e vigilância dos sinais de alarme.'
        }
    ];

    /* ------------------------------------------------------
       HIPÓTESES (o que poderia ser e quais os riscos)
       ------------------------------------------------------ */

    const HIPOTESES = [
        {
            nome: 'Síndrome coronariana aguda (infarto ou angina)',
            obrig: ['dor-peito'], min: 4, gravidade: 'alta',
            sinais: { 'dor-peito': 3, 'sudorese': 2, 'falta-ar': 1, 'palpitacao': 1, 'dor-intensa': 1, 'tontura': 1, 'vomito': 1 },
            fatores: (s, d) => {
                const motivos = []; let pontos = 0;
                if (d.idade !== null && d.idade >= 45) { pontos++; motivos.push('Idade a partir de 45 anos'); }
                if (['diabetes', 'hipertensao', 'cardiopatia'].some((c) => s.has(c))) { pontos++; motivos.push('Fator de risco cardiovascular'); }
                return { pontos, motivos };
            },
            risco: 'Pode causar arritmia grave, parada cardíaca e morte. O tempo até o tratamento define a gravidade das sequelas.'
        },
        {
            nome: 'AVC (derrame)',
            obrig: ['avc'], min: 4, gravidade: 'alta',
            sinais: { 'avc': 4, 'confusao': 1, 'dor-cabeca': 1, 'tontura': 1 },
            fatores: (s, d) => {
                const motivos = []; let pontos = 0;
                if (d.idade !== null && d.idade >= 55) { pontos++; motivos.push('Idade a partir de 55 anos'); }
                if (s.has('hipertensao')) { pontos++; motivos.push('Hipertensão'); }
                return { pontos, motivos };
            },
            risco: 'Pode deixar sequelas permanentes (paralisia, fala) ou levar à morte. A janela para tratamento é de poucas horas.'
        },
        {
            nome: 'Embolia pulmonar',
            obrig: ['falta-ar', 'dor-peito'], min: 4, gravidade: 'alta',
            sinais: { 'falta-ar': 2, 'dor-peito': 2, 'palpitacao': 1, 'desmaio': 1 },
            fatores: (s) => (s.has('gestante') ? { pontos: 1, motivos: ['Gestação'] } : { pontos: 0, motivos: [] }),
            risco: 'Um coágulo bloqueia a circulação do pulmão e pode causar colapso respiratório e circulatório.'
        },
        {
            nome: 'Crise de asma ou DPOC descompensada',
            obrig: ['falta-ar'], min: 4, gravidade: 'media',
            sinais: { 'falta-ar': 3, 'tosse': 2 },
            fatores: (s) => (s.has('respiratoria') ? { pontos: 3, motivos: ['Asma ou DPOC'] } : { pontos: 0, motivos: [] }),
            risco: 'Pode evoluir para insuficiência respiratória se a oxigenação cair.'
        },
        {
            nome: 'Pneumonia ou infecção respiratória (gripe, COVID-19)',
            obrig: ['tosse', 'falta-ar'], min: 4, gravidade: 'media',
            sinais: { 'febre': 2, 'tosse': 2, 'falta-ar': 2, 'dor-corpo': 1 },
            fatores: (s, d) => (d.idade !== null && d.idade >= 65 ? { pontos: 1, motivos: ['Idade a partir de 65 anos'] } : { pontos: 0, motivos: [] }),
            risco: 'Pode causar queda de oxigenação e sepse, principalmente em idosos, crianças e imunossuprimidos.'
        },
        {
            nome: 'Meningite ou encefalite',
            obrig: ['rigidez-nuca', 'confusao'], min: 4, gravidade: 'alta',
            sinais: { 'febre': 2, 'rigidez-nuca': 3, 'dor-cabeca': 2, 'confusao': 2, 'vomito': 1 },
            risco: 'Infecção grave do sistema nervoso, com risco de morte e sequelas se o tratamento atrasar.'
        },
        {
            nome: 'Dengue ou outra virose',
            obrig: ['febre'], min: 4, gravidade: 'media',
            sinais: { 'febre': 2, 'dor-corpo': 2, 'dor-cabeca': 2, 'vomito': 1, 'dor-abdominal': 1 },
            risco: 'Pode evoluir com desidratação e choque nos sinais de alarme (dor abdominal forte, vômitos persistentes, sangramento, sonolência).'
        },
        {
            nome: 'Gastroenterite com risco de desidratação',
            obrig: ['vomito', 'diarreia'], min: 3, gravidade: 'baixa',
            sinais: { 'vomito': 2, 'diarreia': 2, 'febre': 1, 'dor-abdominal': 1 },
            risco: 'A desidratação pode ser séria em crianças pequenas, idosos e diabéticos.'
        },
        {
            nome: 'Abdômen agudo (apendicite, cólica biliar ou renal, outras)',
            obrig: ['dor-abdominal'], min: 4, gravidade: 'media',
            sinais: { 'dor-abdominal': 2, 'dor-intensa': 2, 'vomito': 1, 'febre': 1 },
            risco: 'Algumas causas exigem cirurgia e podem evoluir para perfuração e infecção generalizada.'
        },
        {
            nome: 'Reação alérgica ou anafilaxia',
            obrig: ['alergia'], min: 3, gravidade: 'alta',
            sinais: { 'alergia': 3, 'falta-ar': 3, 'tontura': 1, 'desmaio': 1, 'vomito': 1 },
            risco: 'A anafilaxia pode fechar as vias aéreas e derrubar a pressão em minutos.'
        },
        {
            nome: 'Crise convulsiva',
            obrig: ['convulsao'], min: 4, gravidade: 'alta',
            sinais: { 'convulsao': 4, 'confusao': 2, 'febre': 1, 'desmaio': 1 },
            risco: 'Pode ter causa metabólica, infecciosa, traumática ou epilepsia. Crises longas são emergência.'
        },
        {
            nome: 'Síncope ou arritmia cardíaca',
            obrig: ['desmaio', 'palpitacao'], min: 3, gravidade: 'alta',
            sinais: { 'desmaio': 3, 'palpitacao': 2, 'tontura': 1, 'dor-peito': 1, 'falta-ar': 1 },
            fatores: (s) => (s.has('cardiopatia') ? { pontos: 1, motivos: ['Doença do coração'] } : { pontos: 0, motivos: [] }),
            risco: 'Algumas arritmias podem levar à parada cardíaca. O ECG é essencial.'
        },
        {
            nome: 'Trauma com fratura, lesão interna ou hemorragia',
            obrig: ['trauma', 'sangramento'], min: 3, gravidade: 'alta',
            sinais: { 'trauma': 3, 'sangramento': 3, 'dor-intensa': 1, 'desmaio': 1, 'confusao': 1 },
            fatores: (s) => (s.has('anticoagulante') ? { pontos: 1, motivos: ['Uso de anticoagulante'] } : { pontos: 0, motivos: [] }),
            risco: 'Sangramentos internos podem não aparecer de imediato e levar a choque.'
        },
        {
            nome: 'Crise hipertensiva ou enxaqueca',
            obrig: ['dor-cabeca'], min: 3, gravidade: 'media',
            sinais: { 'dor-cabeca': 2, 'tontura': 1, 'vomito': 1, 'dor-intensa': 1 },
            fatores: (s) => (s.has('hipertensao') ? { pontos: 1, motivos: ['Hipertensão'] } : { pontos: 0, motivos: [] }),
            risco: 'Pressão muito alta pode causar AVC. Dor de cabeça súbita e muito intensa precisa descartar causas graves.'
        },
        {
            nome: 'Complicação na gestação',
            obrig: ['gestante'], min: 4, gravidade: 'alta',
            sinais: { 'gestante': 2, 'sangramento': 3, 'dor-abdominal': 2, 'dor-cabeca': 1, 'febre': 1, 'falta-ar': 1 },
            risco: 'Pode envolver risco para a mãe e para o bebê (pré-eclâmpsia, descolamento, aborto, gravidez ectópica).'
        },
        {
            nome: 'Descompensação do diabetes (glicose muito baixa ou alta)',
            obrig: ['diabetes'], min: 4, gravidade: 'media',
            sinais: { 'diabetes': 2, 'confusao': 2, 'tontura': 1, 'vomito': 1, 'sudorese': 1, 'desmaio': 1 },
            risco: 'Hipoglicemia grave pode causar convulsão e coma. Glicose muito alta pode levar à cetoacidose.'
        },
        {
            nome: 'Crise de saúde mental com risco de autolesão',
            obrig: ['suicidio'], min: 4, gravidade: 'alta',
            sinais: { 'suicidio': 5, 'confusao': 1 },
            risco: 'Risco imediato à vida. É preciso acolhimento, segurança do ambiente e avaliação psiquiátrica urgente.'
        }
    ];

    /* ------------------------------------------------------
       LEITURA DO FORMULÁRIO
       ------------------------------------------------------ */

    function lerFormulario() {
        const form = $('form-triagem');
        const marcados = (nome) =>
            Array.from(form.querySelectorAll('input[name="' + nome + '"]:checked')).map((i) => i.value);
        const idadeTxt = $('input-idade').value.trim();

        return {
            nome: $('nome-paciente').value.trim(),
            idade: idadeTxt === '' ? null : Number(idadeTxt),
            texto: $('problema-ocorrido').value,
            inicio: $('inicio-sintomas').value,
            dor: Number($('intensidade-dor').value),
            localizacao: $('digitar-localizacao').value.trim(),
            coordenadas: coordenadasAtuais(),
            sintomasMarcados: marcados('sintoma'),
            condicoes: marcados('condicao'),
            vitais: {
                pa: $('input-pa').value.trim(),
                fc: $('input-fc').value.trim(),
                sat: $('input-sat').value.trim(),
                temp: $('input-temp').value.trim()
            }
        };
    }

    function validar(d) {
        if (d.idade !== null && (!Number.isFinite(d.idade) || d.idade < 0 || d.idade > 120)) {
            return 'Informe uma idade válida, entre 0 e 120.';
        }
        const temVitais = Object.values(d.vitais).some((v) => v !== '');
        if (d.texto.trim().length < 5 && d.sintomasMarcados.length === 0 && !temVitais) {
            return 'Descreva o ocorrido ou marque ao menos um sintoma para a IA analisar.';
        }
        return '';
    }

    /* ------------------------------------------------------
       DETECÇÃO DE SINTOMAS NO TEXTO (com negação simples)
       ------------------------------------------------------ */

    function detectarSintomas(textoNorm) {
        const achados = new Set();
        const negacao = /\b(sem|nao tem|nao teve|nega|nao sente|nao ha|nenhum|nenhuma|nao apresenta)\b[^.;,!?]*$/;

        Object.entries(SINTOMAS).forEach(([id, regra]) => {
            const re = new RegExp(regra.re.source, 'g');
            let m;
            while ((m = re.exec(textoNorm)) !== null) {
                if (m[0].length === 0) { re.lastIndex++; continue; }
                const antes = textoNorm.slice(Math.max(0, m.index - 30), m.index);
                if (!negacao.test(antes)) {
                    achados.add(id);
                    break;
                }
            }
        });

        return achados;
    }

    /* ------------------------------------------------------
       SINAIS VITAIS INFORMADOS
       ------------------------------------------------------ */

    function parseNumero(texto) {
        if (texto === '') return null;
        const n = Number(texto.replace(',', '.'));
        return Number.isFinite(n) ? n : NaN;
    }

    function vitalVazio() {
        return { informado: false };
    }

    function vitalInvalido(texto) {
        return { informado: true, invalido: true, valor: texto, unidade: '', classe: 'invalido', status: 'Valor inválido', pontos: 0 };
    }

    function avaliarVitais(v, idade) {
        const crianca = idade !== null && idade < 12;
        const res = { pa: vitalVazio(), fc: vitalVazio(), sat: vitalVazio(), temp: vitalVazio() };

        // Pressão arterial
        if (v.pa) {
            const m = v.pa.match(/^(\d{2,3})\s*[\/xX]\s*(\d{2,3})$/);
            const sis = m ? Number(m[1]) : NaN;
            const dia = m ? Number(m[2]) : NaN;
            if (!m || sis < 50 || sis > 300 || dia < 30 || dia > 200 || dia >= sis) {
                res.pa = vitalInvalido(v.pa);
            } else {
                const base = { informado: true, valor: sis + '/' + dia, unidade: 'mmHg', pontos: 0 };
                if (crianca) {
                    res.pa = Object.assign(base, { classe: 'neutro', status: 'Avaliar por faixa etária' });
                } else if (sis < 90) {
                    res.pa = Object.assign(base, {
                        classe: 'critico', status: 'Pressão baixa', pontos: 4, nivelMin: 'emergencia',
                        alerta: { cor: 'vermelho', titulo: 'Pressão muito baixa (' + sis + '/' + dia + ')', texto: 'Risco de choque e má perfusão. Deitar o paciente e acionar avaliação médica imediata.', tag: 'Crítico' }
                    });
                } else if (sis >= 180 || dia >= 120) {
                    res.pa = Object.assign(base, {
                        classe: 'critico', status: 'Crise hipertensiva', pontos: 4, nivelMin: 'muito-urgente',
                        alerta: { cor: 'vermelho', titulo: 'Pressão muito alta (' + sis + '/' + dia + ')', texto: 'Risco de AVC, infarto e lesão de órgãos. Reaferir após repouso e procurar sintomas associados.', tag: 'Crítico' }
                    });
                } else if (sis >= 140 || dia >= 90) {
                    res.pa = Object.assign(base, { classe: 'alerta', status: 'Elevada', pontos: 2 });
                } else {
                    res.pa = Object.assign(base, { classe: 'normal', status: 'Normal' });
                }
            }
        }

        // Frequência cardíaca
        if (v.fc) {
            const n = parseNumero(v.fc);
            if (n === null || Number.isNaN(n) || n < 20 || n > 250) {
                res.fc = vitalInvalido(v.fc);
            } else {
                const base = { informado: true, valor: String(Math.round(n)), unidade: 'bpm', pontos: 0 };
                if (crianca) {
                    res.fc = Object.assign(base, { classe: 'neutro', status: 'Avaliar por faixa etária' });
                } else if (n < 40 || n > 130) {
                    res.fc = Object.assign(base, {
                        classe: 'critico', status: n < 40 ? 'Muito baixa' : 'Muito alta', pontos: 4, nivelMin: 'muito-urgente',
                        alerta: { cor: 'vermelho', titulo: 'Frequência cardíaca de ' + Math.round(n) + ' bpm', texto: 'Alteração importante do ritmo. Fazer ECG e avaliação médica prioritária.', tag: 'Crítico' }
                    });
                } else if (n < 50) {
                    res.fc = Object.assign(base, { classe: 'alerta', status: 'Bradicardia', pontos: 2 });
                } else if (n > 100) {
                    res.fc = Object.assign(base, { classe: 'alerta', status: 'Taquicardia', pontos: 2 });
                } else {
                    res.fc = Object.assign(base, { classe: 'normal', status: 'Normal' });
                }
            }
        }

        // Saturação
        if (v.sat) {
            const n = parseNumero(v.sat);
            if (n === null || Number.isNaN(n) || n < 50 || n > 100) {
                res.sat = vitalInvalido(v.sat);
            } else {
                const base = { informado: true, valor: String(Math.round(n)), unidade: '%', pontos: 0 };
                if (n < 90) {
                    res.sat = Object.assign(base, {
                        classe: 'critico', status: 'Muito baixa', pontos: 5, nivelMin: 'emergencia',
                        alerta: { cor: 'vermelho', titulo: 'Saturação baixa (' + Math.round(n) + '%)', texto: 'Falta de oxigênio no sangue. Avaliar suporte de oxigênio e acionar a equipe imediatamente.', tag: 'Crítico' }
                    });
                } else if (n < 94) {
                    res.sat = Object.assign(base, { classe: 'alerta', status: 'Abaixo do ideal', pontos: 2 });
                } else {
                    res.sat = Object.assign(base, { classe: 'normal', status: 'Normal' });
                }
            }
        }

        // Temperatura
        if (v.temp) {
            const n = parseNumero(v.temp);
            if (n === null || Number.isNaN(n) || n < 30 || n > 45) {
                res.temp = vitalInvalido(v.temp);
            } else {
                const base = { informado: true, valor: n.toFixed(1).replace('.', ','), num: n, unidade: '°C', pontos: 0 };
                if (n < 35) {
                    res.temp = Object.assign(base, {
                        classe: 'critico', status: 'Hipotermia', pontos: 4, nivelMin: 'muito-urgente',
                        alerta: { cor: 'vermelho', titulo: 'Temperatura baixa (' + n.toFixed(1).replace('.', ',') + ' °C)', texto: 'Hipotermia exige aquecimento e avaliação médica prioritária.', tag: 'Crítico' }
                    });
                } else if (n >= 39.5) {
                    res.temp = Object.assign(base, {
                        classe: 'critico', status: 'Febre muito alta', pontos: 3, nivelMin: 'urgente',
                        alerta: { cor: 'amarelo', titulo: 'Febre muito alta (' + n.toFixed(1).replace('.', ',') + ' °C)', texto: 'Investigar a causa e controlar a temperatura. Atenção redobrada em crianças e idosos.', tag: 'Atenção' }
                    });
                } else if (n >= 37.8) {
                    res.temp = Object.assign(base, { classe: 'alerta', status: 'Febre', pontos: 1 });
                } else {
                    res.temp = Object.assign(base, { classe: 'normal', status: 'Normal' });
                }
            }
        }

        return res;
    }

    /* ------------------------------------------------------
       ANÁLISE PRINCIPAL
       ------------------------------------------------------ */

    function nivelPorPontos(p) {
        if (p >= 15) return 'emergencia';
        if (p >= 10) return 'muito-urgente';
        if (p >= 6) return 'urgente';
        if (p >= 2) return 'pouco-urgente';
        return 'nao-urgente';
    }

    function calcularHipoteses(s, d) {
        const lista = [];

        HIPOTESES.forEach((h) => {
            if (h.obrig && !h.obrig.some((id) => s.has(id))) return;

            let score = 0;
            const motivos = [];

            Object.entries(h.sinais).forEach(([id, peso]) => {
                if (s.has(id)) {
                    score += peso;
                    motivos.push(ROTULOS[id]);
                }
            });

            if (h.fatores) {
                const f = h.fatores(s, d);
                score += f.pontos;
                f.motivos.forEach((m) => motivos.push(m));
            }

            if (score >= (h.min || 3)) {
                lista.push({
                    nome: h.nome,
                    score: score,
                    compatibilidade: score >= 7 ? 'Alta' : score >= 5 ? 'Moderada' : 'Baixa',
                    motivos: motivos,
                    risco: h.risco,
                    gravidade: h.gravidade
                });
            }
        });

        lista.sort((a, b) => b.score - a.score);
        return lista.slice(0, 4);
    }

    function analisar(d) {
        const textoNorm = normalizar(d.texto);
        const s = detectarSintomas(textoNorm);

        d.sintomasMarcados.forEach((id) => s.add(id));
        d.condicoes.forEach((id) => s.add(id));
        if (d.dor >= 8) s.add('dor-intensa');

        const vitais = avaliarVitais(d.vitais, d.idade);
        if (vitais.temp.informado && !vitais.temp.invalido && vitais.temp.num >= 37.8) s.add('febre');

        const sintomasAchados = Object.keys(SINTOMAS).filter((id) => s.has(id));
        sintomasAchados.sort((a, b) => SINTOMAS[b].peso - SINTOMAS[a].peso);

        // PONTOS
        let pontos = 0;
        const fatores = sintomasAchados.map((id) => SINTOMAS[id].rotulo);

        sintomasAchados.forEach((id) => { pontos += SINTOMAS[id].peso; });

        if (d.idade !== null) {
            if (d.idade <= 2) { pontos += 2; fatores.push('Idade até 2 anos'); }
            else if (d.idade >= 65) { pontos += 2; fatores.push('Idade a partir de 65 anos'); }
            if (d.idade >= 80) pontos += 1;
        }

        if (d.dor >= 5 && d.dor < 8) { pontos += 1; fatores.push('Dor moderada (' + d.dor + '/10)'); }
        if (d.dor >= 8) fatores.push('Dor intensa (' + d.dor + '/10)');

        const condicoes = Object.keys(ROTULOS_CONDICOES).filter((c) => s.has(c));
        if (sintomasAchados.length && condicoes.length) {
            pontos += Math.min(3, condicoes.length);
            condicoes.forEach((c) => fatores.push(ROTULOS_CONDICOES[c]));
        }

        if (d.inicio === 'minutos' && sintomasAchados.some((id) => SINTOMAS[id].peso >= 4)) {
            pontos += 1;
            fatores.push('Início súbito');
        }

        Object.keys(vitais).forEach((k) => {
            const v = vitais[k];
            if (v.informado && !v.invalido) {
                pontos += v.pontos || 0;
                if (v.classe === 'alerta' || v.classe === 'critico') fatores.push(NOMES_VITAIS[k] + ': ' + v.status.toLowerCase());
            }
        });

        // NÍVEL
        let nivel = nivelPorPontos(pontos);
        const subir = (n) => { if (NIVEIS[n].ordem > NIVEIS[nivel].ordem) nivel = n; };

        sintomasAchados.forEach((id) => { if (SINTOMAS[id].nivelMin) subir(SINTOMAS[id].nivelMin); });

        const combosAtivos = COMBINACOES.filter((c) => c.cond(s, d));
        combosAtivos.forEach((c) => subir(c.nivel));

        Object.values(vitais).forEach((v) => { if (v.informado && !v.invalido && v.nivelMin) subir(v.nivelMin); });

        const semReconhecimento = sintomasAchados.length === 0
            && !Object.values(vitais).some((v) => v.informado && !v.invalido && v.classe !== 'normal' && v.classe !== 'neutro');
        if (semReconhecimento) subir('pouco-urgente');

        // ALERTAS
        const alertas = [];
        const titulosUsados = new Set();
        const addAlerta = (a) => {
            if (!a || titulosUsados.has(a.titulo)) return;
            titulosUsados.add(a.titulo);
            alertas.push(a);
        };

        combosAtivos.forEach((c) => addAlerta(c.alerta));
        sintomasAchados.forEach((id) => addAlerta(SINTOMAS[id].alerta));
        Object.values(vitais).forEach((v) => { if (v.informado && !v.invalido && v.alerta) addAlerta(v.alerta); });

        if (semReconhecimento) {
            addAlerta({
                cor: 'amarelo',
                titulo: 'Nenhum sintoma de risco reconhecido',
                texto: 'A IA não identificou sintomas conhecidos na descrição. Detalhe melhor o que o paciente sente ou marque os sintomas. A avaliação do profissional na triagem continua necessária.',
                tag: 'Revisar'
            });
        }

        // AFERIÇÕES RECOMENDADAS
        const recomendadas = [];
        sintomasAchados.forEach((id) => {
            (SINTOMAS[id].aferir || []).forEach((k) => { if (!recomendadas.includes(k)) recomendadas.push(k); });
        });
        if (semReconhecimento) ['pa', 'fc', 'sat', 'temp'].forEach((k) => { if (!recomendadas.includes(k)) recomendadas.push(k); });

        const faltando = recomendadas.filter((k) => !vitais[k].informado);
        if (faltando.length) {
            addAlerta({
                cor: 'azul',
                titulo: 'Aferir agora: ' + faltando.map((k) => NOMES_VITAIS[k]).join(', '),
                texto: 'Estes sinais foram recomendados pelos sintomas e ainda não foram informados. A IA estima o risco pelo relato, mas não substitui a medição com aparelhos.',
                tag: 'Aferição'
            });
        }

        const ordemCor = { vermelho: 0, amarelo: 1, azul: 2 };
        alertas.sort((a, b) => ordemCor[a.cor] - ordemCor[b.cor]);

        if (!alertas.length) {
            alertas.push({
                cor: 'azul',
                titulo: 'Nenhum sinal de alarme identificado',
                texto: 'Com os dados informados não há sinais de risco. Oriente o paciente a procurar atendimento se houver piora.',
                tag: 'Informativo'
            });
        }

        // HIPÓTESES
        const hipoteses = calcularHipoteses(s, d);

        // PROTOCOLO
        const passos = PROTOCOLO_BASE[nivel].slice();
        const extras = [];
        combosAtivos.forEach((c) => { if (c.passo) extras.push(c.passo); });
        sintomasAchados.forEach((id) => { if (SINTOMAS[id].passo) extras.push(SINTOMAS[id].passo); });
        const vistos = new Set();
        extras.forEach((p) => {
            if (!vistos.has(p) && vistos.size < 6) {
                vistos.add(p);
                passos.push(p);
            }
        });

        return {
            nivel: nivel,
            pontos: pontos,
            // O score nunca fica abaixo da faixa do nível (evita "Emergência" com barra baixa)
            pct: Math.min(100, Math.max(
                Math.round((pontos / 15) * 100),
                { 'nao-urgente': 0, 'pouco-urgente': 15, 'urgente': 40, 'muito-urgente': 65, 'emergencia': 85 }[nivel]
            )),
            fatores: fatores,
            vitais: vitais,
            recomendadas: recomendadas,
            alertas: alertas,
            hipoteses: hipoteses,
            protocolo: { passos: passos, prazo: NIVEIS[nivel].prazo }
        };
    }

    /* ------------------------------------------------------
       COMUNICAÇÃO COM SERVIDOR (OPCIONAL)
       ------------------------------------------------------ */

    async function consultarServidor(dados) {
        const resposta = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dados)
        });
        if (!resposta.ok) throw new Error('Falha na resposta do servidor: ' + resposta.status);
        return resposta.json();
    }

    /* ------------------------------------------------------
       RENDERIZAÇÃO
       ------------------------------------------------------ */

    const SUFIXOS = { pa: 'pressao', fc: 'frequencia', sat: 'saturacao', temp: 'temperatura' };

    function renderCard(chave, info, recomendado) {
        const sufixo = SUFIXOS[chave];
        const valor = $('valor-' + sufixo);
        const status = $('status-' + sufixo);
        const origem = $('origem-' + sufixo);
        const card = valor.closest('.card-sinal');

        valor.textContent = '';
        status.textContent = '';

        if (!info || !info.informado) {
            valor.textContent = '—';
            const classe = recomendado ? 'status-alerta' : 'status-neutro';
            status.appendChild(el('span', 'sinal-status ' + classe, recomendado ? 'Aferição recomendada' : 'Não aferido'));
            origem.textContent = 'Sem medição informada';
            card.dataset.estado = recomendado ? 'alerta' : '';
            return;
        }

        if (info.invalido) {
            valor.textContent = info.valor;
            status.appendChild(el('span', 'sinal-status status-alerta', 'Valor inválido'));
            origem.textContent = 'Confira o valor digitado';
            card.dataset.estado = 'alerta';
            return;
        }

        valor.appendChild(document.createTextNode(info.valor + ' '));
        valor.appendChild(el('small', '', info.unidade));
        status.appendChild(el('span', 'sinal-status status-' + info.classe, info.status));
        origem.textContent = 'Valor informado pelo profissional';
        card.dataset.estado = info.classe === 'neutro' ? '' : info.classe;
    }

    function renderScore(r) {
        const nivel = NIVEIS[r.nivel];
        $('score-risco').dataset.nivel = r.nivel;

        const resumo = r.fatores.length
            ? 'Fatores considerados: ' + r.fatores.slice(0, 5).join(', ') + '.'
            : 'Não foram identificados fatores de risco nos dados informados.';
        $('descricao-risco').textContent = 'Nível ' + nivel.rotulo.toLowerCase() + ' (' + nivel.cor + '). ' + resumo;

        const alto = NIVEIS[r.nivel].ordem >= 2;
        const bloco = el('div', 'risco-resultado');
        bloco.appendChild(el('div', 'risco-icone', alto ? '!' : '✓'));

        const texto = el('div');
        texto.appendChild(el('strong', '', nivel.rotulo));
        texto.appendChild(el('small', '', 'Score ' + r.pct + '/100 · ' + nivel.prazo));
        const barra = el('div', 'barra-score');
        const preenchimento = el('span');
        preenchimento.style.width = r.pct + '%';
        barra.appendChild(preenchimento);
        texto.appendChild(barra);
        bloco.appendChild(texto);

        const area = $('resultado-risco');
        area.textContent = '';
        area.appendChild(bloco);
    }

    function renderAlertas(alertas) {
        const lista = $('lista-alertas');
        lista.textContent = '';

        alertas.forEach((a) => {
            const item = el('div', 'item-alerta alerta-' + a.cor);
            item.appendChild(el('div', 'alerta-simbolo', a.cor === 'azul' ? 'i' : '!'));

            const conteudo = el('div', 'alerta-conteudo');
            conteudo.appendChild(el('strong', '', a.titulo));
            conteudo.appendChild(el('p', '', a.texto));
            item.appendChild(conteudo);

            item.appendChild(el('span', 'alerta-tag', a.tag));
            lista.appendChild(item);
        });
    }

    function renderHipoteses(hipoteses) {
        const lista = $('lista-hipoteses');
        lista.textContent = '';

        if (!hipoteses.length) {
            lista.appendChild(el('p', 'vazio', 'Nenhuma hipótese específica com os dados informados. Detalhe os sintomas para uma análise melhor.'));
            return;
        }

        hipoteses.forEach((h) => {
            const card = el('div', 'hipotese');

            const topo = el('div', 'hipotese-topo');
            topo.appendChild(el('h4', '', h.nome));
            topo.appendChild(el('span', 'hipotese-tag grav-' + h.gravidade, 'Compatibilidade ' + h.compatibilidade.toLowerCase()));
            card.appendChild(topo);

            const porque = el('p');
            porque.appendChild(el('b', '', 'Por que: '));
            porque.appendChild(document.createTextNode(h.motivos.join(', ') + '.'));
            card.appendChild(porque);

            const risco = el('p');
            risco.appendChild(el('b', '', 'Riscos: '));
            risco.appendChild(document.createTextNode(h.risco));
            card.appendChild(risco);

            lista.appendChild(card);
        });
    }

    function renderProtocolo(r, d) {
        const area = $('sugestao-protocolo');
        area.textContent = '';

        const prazo = el('p', 'protocolo-prazo');
        prazo.appendChild(el('b', '', 'Prazo-alvo: '));
        prazo.appendChild(document.createTextNode(r.protocolo.prazo + '.'));
        area.appendChild(prazo);

        const ol = el('ol');
        r.protocolo.passos.forEach((p) => ol.appendChild(el('li', '', p)));
        area.appendChild(ol);

        if (r.nivel === 'emergencia' && (d.localizacao || d.coordenadas)) {
            let linha = 'Local informado para a equipe: ' + (d.localizacao || 'sem endereço');
            if (d.coordenadas) {
                linha += ' (GPS: ' + d.coordenadas.lat.toFixed(5) + ', ' + d.coordenadas.lon.toFixed(5) + ')';
            }
            area.appendChild(el('p', 'protocolo-aviso', linha));
        }

        if (NIVEIS[r.nivel].ordem >= 3) {
            const destino = rotaEscolhida();
            if (destino) {
                area.appendChild(el('p', 'protocolo-aviso',
                    'Hospital mais próximo calculado: ' + destino.nome + ' (' + formatarDistancia(destino.distancia) +
                    (destino.estimada ? ', em linha reta' : '') + '). A rota está na seção de localização.'));
            } else if (!d.coordenadas) {
                area.appendChild(el('p', 'protocolo-aviso',
                    'Dica: use "Usar minha localização" para traçar a rota até o hospital mais próximo.'));
            }
        }

        area.appendChild(el('p', 'protocolo-aviso', 'Sugestão de apoio. A conduta final é sempre decidida pelo profissional de saúde.'));
    }

    function renderizar(r, d) {
        ['pa', 'fc', 'sat', 'temp'].forEach((k) => renderCard(k, r.vitais[k], r.recomendadas.includes(k)));
        renderScore(r);
        renderAlertas(r.alertas);
        renderHipoteses(r.hipoteses);
        renderProtocolo(r, d);

        // Prioridade sugerida
        const radio = document.querySelector('input[name="prioridade"][value="' + r.nivel + '"]');
        if (radio) radio.checked = true;
        $('nota-prioridade').textContent = 'Sugerido pela IA: ' + NIVEIS[r.nivel].rotulo + '. Você pode alterar.';

        // Cabeçalho
        $('status-atendimento').dataset.nivel = r.nivel;
        $('texto-status').textContent = 'Análise concluída · ' + NIVEIS[r.nivel].rotulo;

        const reduzir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        $('section-sinais-vitais').scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' });
    }

    function limparResultados() {
        ['pa', 'fc', 'sat', 'temp'].forEach((k) => renderCard(k, null, false));

        const score = $('score-risco');
        delete score.dataset.nivel;
        $('descricao-risco').textContent = 'Preencha os dados e clique em "Analisar com IA".';
        const area = $('resultado-risco');
        area.textContent = '';
        area.appendChild(el('span', 'placeholder-risco', 'Aguardando análise'));

        const alertas = $('lista-alertas');
        alertas.textContent = '';
        alertas.appendChild(el('p', 'vazio', 'Os alertas aparecerão aqui após a análise.'));

        const hip = $('lista-hipoteses');
        hip.textContent = '';
        hip.appendChild(el('p', 'vazio', 'As possíveis causas e seus riscos aparecerão aqui após a análise.'));

        const proto = $('sugestao-protocolo');
        proto.textContent = '';
        proto.appendChild(el('p', '', 'A sugestão de protocolo aparecerá aqui após a análise.'));

        $('nota-prioridade').textContent = '';
        delete $('status-atendimento').dataset.nivel;
        $('texto-status').textContent = 'Sistema de triagem ativo';
    }

    /* ------------------------------------------------------
       INTERFACE
       ------------------------------------------------------ */

    /* ------------------------------------------------------
       LOCALIZAÇÃO, HOSPITAIS PRÓXIMOS E ROTA

       Serviços gratuitos e sem chave: OpenStreetMap (Nominatim
       para o endereço, Overpass para os hospitais) e OSRM para
       a rota. São servidores públicos de demonstração: em
       produção, use um provedor próprio ou contratado.
       A geolocalização só funciona em HTTPS ou em localhost.
       ------------------------------------------------------ */

    const local = { lat: null, lon: null, precisao: null, rotas: [], escolhida: -1 };
    let mapa = null;
    let camadaMapa = null;

    function coordenadasAtuais() {
        if (local.lat === null) return null;
        return { lat: local.lat, lon: local.lon, precisao: local.precisao };
    }

    function rotaEscolhida() {
        return local.escolhida >= 0 ? local.rotas[local.escolhida] || null : null;
    }

    function statusLocal(texto, tipo) {
        const e = $('status-localizacao');
        e.textContent = texto || '';
        e.className = 'status-localizacao' + (tipo ? ' loc-' + tipo : '');
    }

    function setCarregandoLocal(ativo, texto) {
        const botao = $('botao-localizacao');
        botao.disabled = ativo;
        botao.classList.toggle('carregando', ativo);
        $('botao-localizacao-texto').textContent = ativo ? (texto || 'Obtendo localização…') : '📍 Usar minha localização';
    }

    function distanciaKm(lat1, lon1, lat2, lon2) {
        const rad = (x) => (x * Math.PI) / 180;
        const dLat = rad(lat2 - lat1);
        const dLon = rad(lon2 - lon1);
        const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
        return 2 * 6371 * Math.asin(Math.sqrt(h));
    }

    function formatarDistancia(metros) {
        return metros >= 1000 ? (metros / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(metros) + ' m';
    }

    function formatarDuracao(segundos) {
        const min = Math.max(1, Math.round(segundos / 60));
        if (min < 60) return min + ' min';
        const h = Math.floor(min / 60);
        const resto = min % 60;
        return h + ' h' + (resto ? ' ' + resto + ' min' : '');
    }

    async function buscarJson(url, opcoes, limiteMs) {
        const controle = new AbortController();
        const timer = setTimeout(() => controle.abort(), limiteMs || 12000);
        try {
            const resposta = await fetch(url, Object.assign({ signal: controle.signal }, opcoes || {}));
            if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
            return await resposta.json();
        } finally {
            clearTimeout(timer);
        }
    }

    async function buscarEndereco(lat, lon) {
        const url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=pt-BR&lat=' + lat + '&lon=' + lon;
        const dados = await buscarJson(url, {}, 10000);
        return dados && dados.display_name ? dados.display_name : '';
    }

    async function buscarHospitais(lat, lon) {
        const raio = 'around:20000,' + lat + ',' + lon;
        const consulta = '[out:json][timeout:15];('
            + 'node["amenity"="hospital"](' + raio + ');'
            + 'way["amenity"="hospital"](' + raio + ');'
            + 'relation["amenity"="hospital"](' + raio + ');'
            + ');out center tags 60;';

        const dados = await buscarJson('https://overpass-api.de/api/interpreter', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'data=' + encodeURIComponent(consulta)
        }, 20000);

        const vistos = new Set();
        const lista = [];

        (dados.elements || []).forEach((e) => {
            const hLat = e.lat !== undefined ? e.lat : e.center && e.center.lat;
            const hLon = e.lon !== undefined ? e.lon : e.center && e.center.lon;
            const tags = e.tags || {};
            if (hLat === undefined || hLon === undefined || tags.emergency === 'no') return;

            const nome = tags.name || 'Hospital sem nome';
            const chave = nome + '|' + hLat.toFixed(3) + '|' + hLon.toFixed(3);
            if (vistos.has(chave)) return;
            vistos.add(chave);

            lista.push({ nome: nome, lat: hLat, lon: hLon, reta: distanciaKm(lat, lon, hLat, hLon) });
        });

        lista.sort((a, b) => a.reta - b.reta);
        return lista.slice(0, 3);
    }

    async function buscarRota(oLat, oLon, dLat, dLon) {
        const url = 'https://router.project-osrm.org/route/v1/driving/'
            + oLon + ',' + oLat + ';' + dLon + ',' + dLat + '?overview=full&geometries=geojson';
        const dados = await buscarJson(url, {}, 15000);
        if (!dados.routes || !dados.routes.length) throw new Error('Sem rota');
        const rota = dados.routes[0];
        return { distancia: rota.distance, duracao: rota.duration, coords: rota.geometry.coordinates, estimada: false };
    }

    function dicaTexto(texto) {
        const span = document.createElement('span');
        span.textContent = texto;
        return span;
    }

    function desenharMapa(rota) {
        const caixa = $('mapa-rota');

        if (typeof L === 'undefined') {
            caixa.hidden = true;
            return;
        }

        caixa.hidden = false;

        if (!mapa) {
            mapa = L.map('mapa-rota');
            L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; Colaboradores do OpenStreetMap'
            }).addTo(mapa);
        }

        if (camadaMapa) camadaMapa.remove();
        camadaMapa = L.featureGroup().addTo(mapa);

        if (local.precisao) {
            L.circle([local.lat, local.lon], { radius: local.precisao, color: '#0056D2', weight: 1, fillOpacity: 0.08 }).addTo(camadaMapa);
        }

        L.circleMarker([local.lat, local.lon], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#0056D2', fillOpacity: 1 })
            .bindTooltip(dicaTexto('Paciente'))
            .addTo(camadaMapa);

        if (rota) {
            L.polyline(rota.coords.map((c) => [c[1], c[0]]), {
                color: '#0056D2', weight: 5, opacity: 0.85, dashArray: rota.estimada ? '8 8' : null
            }).addTo(camadaMapa);

            L.marker([rota.lat, rota.lon]).bindTooltip(dicaTexto(rota.nome)).addTo(camadaMapa);
        }

        mapa.invalidateSize();
        mapa.fitBounds(camadaMapa.getBounds(), { padding: [30, 30], maxZoom: 17 });
    }

    function mostrarRota(indice) {
        const rota = local.rotas[indice];
        if (!rota) return;
        local.escolhida = indice;

        const resumo = $('resumo-rota');
        resumo.textContent = '';

        const itemDist = el('div', 'resumo-item');
        itemDist.appendChild(el('strong', '', formatarDistancia(rota.distancia)));
        itemDist.appendChild(el('small', '', rota.estimada ? 'em linha reta' : 'de carro'));
        resumo.appendChild(itemDist);

        if (!rota.estimada) {
            const itemTempo = el('div', 'resumo-item');
            itemTempo.appendChild(el('strong', '', formatarDuracao(rota.duracao)));
            itemTempo.appendChild(el('small', '', 'tempo estimado'));
            resumo.appendChild(itemTempo);
        }

        $('link-google-maps').href = 'https://www.google.com/maps/dir/?api=1&origin=' + local.lat + ',' + local.lon
            + '&destination=' + rota.lat + ',' + rota.lon + '&travelmode=driving';

        desenharMapa(rota);
    }

    function mostrarSemHospital() {
        local.rotas = [];
        local.escolhida = -1;

        const select = $('select-hospital');
        select.textContent = '';
        const opcao = el('option', '', 'Nenhum hospital encontrado automaticamente');
        opcao.value = '';
        select.appendChild(opcao);
        select.disabled = true;

        $('resumo-rota').textContent = '';
        $('link-google-maps').href = 'https://www.google.com/maps/search/hospital/@' + local.lat + ',' + local.lon + ',14z';
        $('link-google-maps').textContent = 'Buscar hospitais no Google Maps';

        $('bloco-rota').hidden = false;
        desenharMapa(null);
    }

    async function processarLocalizacao() {
        const lat = local.lat;
        const lon = local.lon;
        const campo = $('digitar-localizacao');
        const coordenadasTexto = 'Coordenadas: ' + lat.toFixed(5) + ', ' + lon.toFixed(5);

        // Endereço em segundo plano
        buscarEndereco(lat, lon)
            .then((endereco) => { campo.value = endereco || coordenadasTexto; })
            .catch(() => { campo.value = coordenadasTexto; });

        const precisaoTxt = 'precisão de cerca de ' + Math.round(local.precisao) + ' m';
        statusLocal('Localização obtida (' + precisaoTxt + '). Buscando hospitais próximos…', 'ok');

        let hospitais = [];
        try {
            hospitais = await buscarHospitais(lat, lon);
        } catch (e) {
            console.warn('Falha ao buscar hospitais:', e);
        }

        if (!hospitais.length) {
            statusLocal('Localização obtida, mas não foi possível achar hospitais próximos automaticamente. Use o botão para buscar no Google Maps.', 'aviso');
            mostrarSemHospital();
            return;
        }

        const resultados = await Promise.allSettled(hospitais.map((h) => buscarRota(lat, lon, h.lat, h.lon)));
        const rotas = [];

        resultados.forEach((r, i) => {
            if (r.status === 'fulfilled') {
                rotas.push(Object.assign({}, hospitais[i], r.value));
            }
        });

        let aviso = '';
        if (rotas.length) {
            rotas.sort((a, b) => a.duracao - b.duracao);
        } else {
            // Sem serviço de rotas: usa a distância em linha reta
            hospitais.forEach((h) => {
                rotas.push(Object.assign({}, h, {
                    distancia: h.reta * 1000,
                    duracao: null,
                    coords: [[lon, lat], [h.lon, h.lat]],
                    estimada: true
                }));
            });
            aviso = ' O serviço de rotas não respondeu: a distância mostrada é em linha reta.';
        }

        local.rotas = rotas;

        const select = $('select-hospital');
        select.textContent = '';
        select.disabled = false;
        rotas.forEach((r, i) => {
            const detalhe = formatarDistancia(r.distancia) + (r.estimada ? ' (linha reta)' : ' · ' + formatarDuracao(r.duracao));
            const opcao = el('option', '', r.nome + ' — ' + detalhe);
            opcao.value = String(i);
            select.appendChild(opcao);
        });
        select.value = '0';

        $('link-google-maps').textContent = 'Abrir rota no Google Maps';
        $('bloco-rota').hidden = false;
        mostrarRota(0);

        let mensagem = 'Localização obtida (' + precisaoTxt + '). Rota calculada até o hospital mais próximo.' + aviso;
        let tipo = 'ok';
        if (local.precisao > 200) {
            mensagem += ' A precisão está baixa: confira se o endereço preenchido está correto.';
            tipo = 'aviso';
        }
        statusLocal(mensagem, tipo);
    }

    function pedirLocalizacao() {
        if (!('geolocation' in navigator)) {
            statusLocal('Este navegador não permite obter a localização. Digite o endereço manualmente.', 'erro');
            return;
        }

        if (window.isSecureContext === false) {
            statusLocal('A localização só funciona em HTTPS ou em localhost. Abra a página por um servidor local (por exemplo, a extensão Live Server) ou digite o endereço.', 'erro');
            return;
        }

        setCarregandoLocal(true, 'Aguardando permissão…');
        statusLocal('Permita o acesso à localização na janela do navegador.');

        navigator.geolocation.getCurrentPosition(
            function (posicao) {
                local.lat = posicao.coords.latitude;
                local.lon = posicao.coords.longitude;
                local.precisao = posicao.coords.accuracy || 0;
                setCarregandoLocal(true, 'Buscando rota…');

                processarLocalizacao()
                    .catch(function (e) {
                        console.error(e);
                        statusLocal('A localização foi obtida, mas houve erro ao montar a rota. Tente novamente.', 'erro');
                    })
                    .finally(function () {
                        setCarregandoLocal(false);
                    });
            },
            function (erro) {
                setCarregandoLocal(false);
                if (erro.code === 1) {
                    statusLocal('Permissão negada. Clique no cadeado ao lado do endereço do site, permita a localização e tente de novo, ou digite o endereço manualmente.', 'erro');
                } else if (erro.code === 2) {
                    statusLocal('Não foi possível determinar a posição agora. Verifique o GPS e a internet, ou digite o endereço.', 'erro');
                } else if (erro.code === 3) {
                    statusLocal('A localização demorou demais. Tente novamente ou digite o endereço.', 'erro');
                } else {
                    statusLocal('Não foi possível obter a localização. Digite o endereço manualmente.', 'erro');
                }
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
    }

    function resetarLocalizacao() {
        local.lat = null;
        local.lon = null;
        local.precisao = null;
        local.rotas = [];
        local.escolhida = -1;

        $('bloco-rota').hidden = true;
        $('select-hospital').textContent = '';
        $('select-hospital').disabled = false;
        $('resumo-rota').textContent = '';
        $('link-google-maps').removeAttribute('href');
        $('link-google-maps').textContent = 'Abrir rota no Google Maps';
        statusLocal('');
        setCarregandoLocal(false);

        if (camadaMapa) {
            camadaMapa.remove();
            camadaMapa = null;
        }
    }

    function mostrarMensagem(texto, tipo) {
        const caixa = $('mensagem-form');
        if (!texto) {
            caixa.hidden = true;
            caixa.textContent = '';
            caixa.className = 'mensagem';
            return;
        }
        caixa.textContent = texto;
        caixa.className = 'mensagem mensagem-' + tipo;
        caixa.hidden = false;
    }

    function setCarregando(ativo) {
        const botao = $('botao-analisar');
        botao.disabled = ativo;
        botao.classList.toggle('carregando', ativo);
        $('botao-analisar-texto').textContent = ativo ? 'Analisando…' : '✦ Analisar com IA';
    }

    async function executarAnalise(evento) {
        evento.preventDefault();

        const dados = lerFormulario();
        const erro = validar(dados);

        if (erro) {
            mostrarMensagem(erro, 'erro');
            $('problema-ocorrido').focus();
            return;
        }

        mostrarMensagem('', '');
        setCarregando(true);

        try {
            let resultado = null;
            let aviso = '';

            if (API_URL) {
                try {
                    resultado = await consultarServidor(dados);
                } catch (e) {
                    console.warn(e);
                    aviso = 'Servidor de IA indisponível. O resultado foi gerado pela análise local.';
                }
            }

            if (!resultado) {
                await esperar(ATRASO_SIMULADO_MS);
                resultado = analisar(dados);
            }

            renderizar(resultado, dados);
            if (aviso) mostrarMensagem(aviso, 'aviso');
        } catch (e) {
            console.error(e);
            mostrarMensagem('Não foi possível concluir a análise. Tente novamente.', 'erro');
        } finally {
            setCarregando(false);
        }
    }

    function limparTudo() {
        $('form-triagem').reset();
        $('valor-dor').textContent = '0';
        resetarLocalizacao();
        mostrarMensagem('', '');
        limparResultados();
        $('nome-paciente').focus();
    }

    document.addEventListener('DOMContentLoaded', function () {
        $('form-triagem').addEventListener('submit', executarAnalise);
        $('botao-limpar').addEventListener('click', limparTudo);
        $('botao-localizacao').addEventListener('click', pedirLocalizacao);
        $('select-hospital').addEventListener('change', function () {
            mostrarRota(Number(this.value));
        });
        $('intensidade-dor').addEventListener('input', function () {
            $('valor-dor').textContent = this.value;
        });
        limparResultados();
    });

})();