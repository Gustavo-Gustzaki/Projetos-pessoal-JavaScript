
document.addEventListener("DOMContentLoaded", function () {

    // ======================================================
    // ELEMENTOS
    // ======================================================

    const cardsUPA = document.querySelectorAll(".card-upa");

    const campoUPA = document.getElementById("upa-selecionada");
    const campoQuantidade = document.getElementById("quantidade-pessoas");

    const botaoSalvar = document.getElementById("botao-salvar-lotacao");
    const botaoCalcular = document.getElementById("botao-calcular");

    const campoClassificacao = document.getElementById("classificacao-triagem");

    const mensagemLotacao = document.getElementById("mensagem-lotacao");

    const tempoCalculado = document.getElementById("tempo-calculado");
    const detalhesResultado = document.getElementById("detalhes-resultado");

    // ======================================================
    // CONFIGURAÇÕES
    // ======================================================

    const TEMPO_POR_CLASSIFICACAO = {
        baixa: 120,
        moderada: 60,
        alta: 10,
        urgente: 5
    };

    const MINUTOS_POR_PESSOA = 5;

    const nomesUPA = {
        sul: "UPA Sul",
        leste: "UPA Leste",
        norte: "UPA Norte"
    };

    // Relaciona o nome salvo no cadastro do médico
    // com a identificação utilizada nos cards.

    const unidadesUPA = {
        "upa sul": "sul",
        "sul": "sul",
        "upa leste": "leste",
        "leste": "leste",
        "upa norte": "norte",
        "norte": "norte"
    };

    let upaSelecionada = "";

    let lotacoes = {
        sul: 0,
        leste: 0,
        norte: 0
    };

    // ======================================================
    // CARREGAR TRIAGENS
    // ======================================================

    function carregarTriagens() {

        try {

            const dados = JSON.parse(
                localStorage.getItem("triagens") || "[]"
            );

            return Array.isArray(dados) ? dados : [];

        } catch (erro) {

            console.error("Erro ao carregar triagens:", erro);

            return [];

        }

    }

    // ======================================================
    // IDENTIFICAR UPA DO PACIENTE
    // ======================================================

    function identificarUPA(unidade) {

        if (!unidade) {
            return "";
        }

        const nome = String(unidade).trim().toLowerCase();

        return unidadesUPA[nome] || "";

    }

    // ======================================================
    // CONTAR PACIENTES POR UPA
    // ======================================================

    function atualizarLotacoes() {

        const triagens = carregarTriagens();

        lotacoes = {
            sul: 0,
            leste: 0,
            norte: 0
        };

        triagens.forEach(function (triagem) {

            // Contabilizar apenas pacientes encaminhados.
            if (triagem.status !== "Encaminhado") {
                return;
            }

            const unidade = identificarUPA(
                triagem.unidadeMedico
            );

            if (unidade && lotacoes[unidade] !== undefined) {

                lotacoes[unidade]++;

            }

        });

        atualizarCards();

        if (upaSelecionada) {

            campoQuantidade.value = lotacoes[upaSelecionada];

        }

    }

    // ======================================================
    // ATUALIZAR CARDS
    // ======================================================

    function atualizarCards() {

        cardsUPA.forEach(function (card) {

            const idUPA = card.dataset.upa;

            const status = card.querySelector(".status-upa");

            if (status && lotacoes[idUPA] !== undefined) {

                status.textContent =
                    lotacoes[idUPA] + " pessoas aguardando";

            }

        });

    }

    // ======================================================
    // SELECIONAR UPA
    // ======================================================

    cardsUPA.forEach(function (card) {

        card.addEventListener("click", function () {

            upaSelecionada = card.dataset.upa;

            cardsUPA.forEach(function (item) {

                item.classList.remove("selecionada");

            });

            card.classList.add("selecionada");

            atualizarLotacoes();

            campoUPA.value = nomesUPA[upaSelecionada];

            campoQuantidade.value = lotacoes[upaSelecionada];

            mensagemLotacao.textContent =
                "Quantidade carregada automaticamente.";

            limparResultado();

        });

    });

    // ======================================================
    // BOTÃO SALVAR
    // ======================================================

    // A quantidade agora é automática.
    // O botão não altera a quantidade de pacientes.

    if (botaoSalvar) {

        botaoSalvar.addEventListener("click", function () {

            mensagemLotacao.textContent =
                "A quantidade é atualizada automaticamente pelas triagens.";

            mensagemLotacao.style.color = "#18834e";

            atualizarLotacoes();

        });

    }

    // ======================================================
    // CONVERTER MINUTOS EM HORAS
    // ======================================================

    function formatarTempo(minutos) {

        const horas = Math.floor(minutos / 60);

        const minutosRestantes = minutos % 60;

        if (horas === 0) {

            return minutosRestantes + " minutos";

        }

        if (minutosRestantes === 0) {

            return horas === 1
                ? "1 hora"
                : horas + " horas";

        }

        return horas + "h " + minutosRestantes + "min";

    }

    // ======================================================
    // CALCULAR TEMPO DE ESPERA
    // ======================================================

    botaoCalcular.addEventListener("click", function () {

        if (!upaSelecionada) {

            alert("Selecione uma UPA antes de calcular.");

            return;

        }

        const classificacao = campoClassificacao.value.toLowerCase();

        if (!TEMPO_POR_CLASSIFICACAO[classificacao]) {

            alert("Selecione uma classificação válida.");

            return;

        }

        // Atualizar a quantidade antes do cálculo.

        atualizarLotacoes();

        const quantidadePessoas = lotacoes[upaSelecionada];

        const tempoBase =
            TEMPO_POR_CLASSIFICACAO[classificacao];

        const acrescimoLotacao =
            quantidadePessoas * MINUTOS_POR_PESSOA;

        const tempoTotal =
            tempoBase + acrescimoLotacao;

        // ==================================================
        // MOSTRAR RESULTADO
        // ==================================================

        tempoCalculado.textContent =
            formatarTempo(tempoTotal);

        detalhesResultado.innerHTML = `
            <strong>${nomesUPA[upaSelecionada]}</strong><br>
            Pessoas aguardando: ${quantidadePessoas}<br>
            Classificação: ${classificacao.toUpperCase()}<br>
            Tempo-base da triagem: ${formatarTempo(tempoBase)}<br>
            Acréscimo estimado pela lotação: ${formatarTempo(acrescimoLotacao)}
        `;

    });

    // ======================================================
    // LIMPAR RESULTADO
    // ======================================================

    function limparResultado() {

        tempoCalculado.textContent = "--";

        detalhesResultado.textContent =
            "Selecione uma classificação para calcular o tempo.";

    }

    // ======================================================
    // ATUALIZAÇÃO AUTOMÁTICA
    // ======================================================

    window.addEventListener("storage", function (evento) {

        if (evento.key === "triagens") {

            atualizarLotacoes();

            limparResultado();

        }

    });

    // ======================================================
    // INICIALIZAÇÃO
    // ======================================================

    atualizarLotacoes();

});
