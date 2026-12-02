
document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // ELEMENTOS DA PÁGINA
    // ==========================================

    const buttonLocalizacao = document.getElementById("button-localizacao");
    const permissaoLocalizacao = document.getElementById("permissao-localizacao");
    const buttonPermitir = document.getElementById("button-permitir");
    const buttonNegar = document.getElementById("button-negar");

    const resultadoLocalizacao = document.getElementById("resultado-localizacao");
    const mensagemLocalizacao = document.getElementById("mensagem-localizacao");

    const buttonAbrirRota = document.getElementById("button-abrir-rota");
    const buttonEscolherUPA = document.getElementById("button-escolher-upa");

    const buttonConfirmar = document.getElementById("button-confirmar");
    const buttonIA = document.getElementById("button-ia");

    const tipoConsulta = document.getElementById("tipo-consulta");
    const dataConsulta = document.getElementById("data-consulta");

    const relato = document.getElementById("Relato");
    const informacoes = document.getElementById("agendar-informacoes");

    const cpf = document.getElementById("CPF");
    const cep = document.getElementById("CEP");
    const telefone = document.getElementById("telefone");
    const documento = document.getElementById("RG");

    const sectionConfirmacao = document.getElementById("section-confirmacao");

    // ==========================================
    // UNIDADES DE ATENDIMENTO
    // ==========================================

    const unidades = [
        {
            nome: "UPA Sul",
            endereco: "Rua João da Costa Júnior, Joinville - SC",
            latitude: -26.3400,
            longitude: -48.8300
        },
        {
            nome: "UPA Leste",
            endereco: "Rua José Francisco Vieira, Joinville - SC",
            latitude: -26.2900,
            longitude: -48.8200
        }
    ];

    let unidadeSelecionada = null;
    let unidadeRecomendada = null;

    // ==========================================
    // DATA ATUAL
    // ==========================================

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    if (dataConsulta) {
        dataConsulta.min = dataLocalISO(hoje);
    }

    function dataLocalISO(data) {
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, "0");
        const dia = String(data.getDate()).padStart(2, "0");

        return `${ano}-${mes}-${dia}`;
    }

    function formatarData(data) {
        if (!data) return "Data não informada";

        const partes = data.split("-");

        if (partes.length !== 3) return data;

        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }

    // ==========================================
    // DISTÂNCIA ENTRE DUAS LOCALIZAÇÕES
    // ==========================================

    function calcularDistancia(lat1, lon1, lat2, lon2) {

        const raioTerra = 6371;

        const diferencaLat = (lat2 - lat1) * Math.PI / 180;
        const diferencaLon = (lon2 - lon1) * Math.PI / 180;

        const a =
            Math.sin(diferencaLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) *
            Math.cos(lat2 * Math.PI / 180) *
            Math.sin(diferencaLon / 2) ** 2;

        const c = 2 * Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
        );

        return raioTerra * c;
    }

    // ==========================================
    // SELEÇÃO MANUAL DE UNIDADE
    // ==========================================

    function mostrarSelecaoManual() {

        let selecao = document.getElementById("unidade-manual");

        if (!selecao) {

            selecao = document.createElement("select");
            selecao.id = "unidade-manual";

            const opcaoInicial = document.createElement("option");
            opcaoInicial.value = "";
            opcaoInicial.textContent = "Selecione uma unidade";

            selecao.appendChild(opcaoInicial);

            unidades.forEach(function (unidade, indice) {

                const opcao = document.createElement("option");

                opcao.value = indice;
                opcao.textContent = unidade.nome + " - " + unidade.endereco;

                selecao.appendChild(opcao);

            });

            const botaoSelecionar = document.createElement("button");

            botaoSelecionar.type = "button";
            botaoSelecionar.id = "button-selecionar-manual";
            botaoSelecionar.textContent = "Selecionar unidade";

            selecao.addEventListener("change", function () {
                unidadeSelecionada = null;
            });

            botaoSelecionar.addEventListener("click", function () {

                if (selecao.value === "") {
                    mensagemLocalizacao.textContent =
                        "Escolha uma unidade antes de continuar.";
                    return;
                }

                unidadeSelecionada = unidades[Number(selecao.value)];

                mensagemLocalizacao.textContent =
                    "Unidade selecionada: " + unidadeSelecionada.nome;

            });

            const container = document.getElementById("localizacao-container");

            if (container) {
                container.appendChild(selecao);
                container.appendChild(botaoSelecionar);
            }
        }

        selecao.hidden = false;
    }

    // ==========================================
    // BOTÃO DE LOCALIZAÇÃO
    // ==========================================

    if (buttonLocalizacao) {

        buttonLocalizacao.addEventListener("click", function () {

            permissaoLocalizacao.hidden = false;
            resultadoLocalizacao.hidden = true;

            mensagemLocalizacao.textContent = "";

        });

    }

    // ==========================================
    // NEGAR LOCALIZAÇÃO
    // ==========================================

    if (buttonNegar) {

        buttonNegar.addEventListener("click", function () {

            permissaoLocalizacao.hidden = true;

            mensagemLocalizacao.textContent =
                "Localização não autorizada. Você pode escolher uma unidade manualmente.";

            mostrarSelecaoManual();

        });

    }

    // ==========================================
    // PERMITIR LOCALIZAÇÃO
    // ==========================================

    if (buttonPermitir) {

        buttonPermitir.addEventListener("click", function () {

            if (!navigator.geolocation) {

                mensagemLocalizacao.textContent =
                    "Seu navegador não suporta localização.";

                mostrarSelecaoManual();

                return;
            }

            mensagemLocalizacao.textContent =
                "Obtendo sua localização...";

            buttonPermitir.disabled = true;

            navigator.geolocation.getCurrentPosition(

                function (posicao) {

                    const latitudeUsuario = posicao.coords.latitude;
                    const longitudeUsuario = posicao.coords.longitude;

                    let unidadeMaisProxima = null;
                    let menorDistancia = Infinity;

                    unidades.forEach(function (unidade) {

                        const distancia = calcularDistancia(
                            latitudeUsuario,
                            longitudeUsuario,
                            unidade.latitude,
                            unidade.longitude
                        );

                        if (distancia < menorDistancia) {

                            menorDistancia = distancia;
                            unidadeMaisProxima = unidade;

                        }

                    });

                    unidadeRecomendada = {
                        ...unidadeMaisProxima,
                        distancia: menorDistancia
                    };

                    document.getElementById("nome-upa-proxima").textContent =
                        unidadeMaisProxima.nome;

                    document.getElementById("endereco-upa-proxima").textContent =
                        unidadeMaisProxima.endereco;

                    document.getElementById("distancia-upa").textContent =
                        "Distância em linha reta: " +
                        menorDistancia.toFixed(2) + " km";

                    permissaoLocalizacao.hidden = true;
                    resultadoLocalizacao.hidden = false;

                    mensagemLocalizacao.textContent =
                        "Unidade mais próxima identificada!";

                    buttonPermitir.disabled = false;

                },

                function (erro) {

                    buttonPermitir.disabled = false;

                    if (erro.code === 1) {

                        mensagemLocalizacao.textContent =
                            "Você não autorizou o acesso à localização.";

                    } else if (erro.code === 2) {

                        mensagemLocalizacao.textContent =
                            "Não foi possível identificar sua localização.";

                    } else {

                        mensagemLocalizacao.textContent =
                            "O tempo para obter sua localização terminou. Tente novamente.";

                    }

                    mostrarSelecaoManual();

                },

                {
                    enableHighAccuracy: true,
                    timeout: 15000,
                    maximumAge: 0
                }

            );

        });

    }

    // ==========================================
    // ABRIR ROTA NO GOOGLE MAPS
    // ==========================================

    if (buttonAbrirRota) {

        buttonAbrirRota.addEventListener("click", function () {

            const destino = unidadeSelecionada || unidadeRecomendada;

            if (!destino) {

                mensagemLocalizacao.textContent =
                    "Primeiro identifique uma unidade.";

                return;
            }

            const endereco = encodeURIComponent(destino.endereco);

            window.open(
                "https://www.google.com/maps/dir/?api=1&destination=" + endereco,
                "_blank"
            );

        });

    }

    // ==========================================
    // SELECIONAR UPA RECOMENDADA
    // ==========================================

    if (buttonEscolherUPA) {

        buttonEscolherUPA.addEventListener("click", function () {

            if (!unidadeRecomendada) return;

            unidadeSelecionada = unidadeRecomendada;

            mensagemLocalizacao.textContent =
                "Unidade selecionada: " + unidadeSelecionada.nome;

            const selecao = document.getElementById("unidade-manual");

            if (selecao) {
                selecao.hidden = true;
            }

        });

    }

    // ==========================================
    // ARMAZENAMENTO DE CONSULTAS
    // ==========================================

    function obterConsultas() {

        try {

            return JSON.parse(
                localStorage.getItem("agendamentosConsultas") || "[]"
            );

        } catch (erro) {

            return [];

        }

    }

    function salvarConsultas(consultas) {

        localStorage.setItem(
            "agendamentosConsultas",
            JSON.stringify(consultas)
        );

        window.dispatchEvent(new Event("agendamentosConsultasAtualizados"));

    }

    // ==========================================
    // INTEGRAÇÃO COM O CALENDÁRIO
    // ==========================================

    function sincronizarCalendario() {

        const consultas = obterConsultas();

        let compromissos = [];

        try {

            compromissos = JSON.parse(
                localStorage.getItem("compromissosSaude") || "[]"
            );

        } catch (erro) {

            compromissos = [];

        }

        // Preserva vacinas e medicamentos.
        // Atualiza somente as consultas criadas por esta página.

        compromissos = compromissos.filter(function (compromisso) {

            return compromisso.origem !== "agendamentoConsulta";

        });

        consultas.forEach(function (consulta) {

            compromissos.push({

                id: consulta.id,

                tipo: "consulta",

                nome: "Consulta: " + consulta.tipoConsulta,

                data: consulta.data,

                horario: "",

                local: consulta.unidade,

                status: "solicitada",

                origem: "agendamentoConsulta"

            });

        });

        localStorage.setItem(
            "compromissosSaude",
            JSON.stringify(compromissos)
        );

        window.dispatchEvent(new Event("compromissosAtualizados"));

    }

    // ==========================================
    // EXIBIR SOLICITAÇÕES NA PÁGINA
    // ==========================================

    function mostrarConsultas() {

        let lista = document.getElementById("lista-consultas");

        if (!lista) {

            lista = document.createElement("div");
            lista.id = "lista-consultas";

            const titulo = document.createElement("h2");
            titulo.textContent = "Minhas solicitações de consulta";

            lista.appendChild(titulo);

            sectionConfirmacao.appendChild(lista);

        }

        // Mantém o título e recria os cartões.
        const titulo = lista.querySelector("h2");

        lista.innerHTML = "";

        if (titulo) {
            lista.appendChild(titulo);
        }

        const consultas = obterConsultas();

        if (consultas.length === 0) {

            const mensagem = document.createElement("p");

            mensagem.textContent =
                "Nenhuma solicitação de consulta registrada.";

            lista.appendChild(mensagem);

            sincronizarCalendario();

            return;
        }

        consultas.sort(function (a, b) {
            return a.data.localeCompare(b.data);
        });

        consultas.forEach(function (consulta) {

            const cartao = document.createElement("div");
            cartao.className = "cartao-consulta";

            const nome = document.createElement("h3");

            nome.textContent = consulta.tipoConsulta;

            const data = document.createElement("p");

            data.textContent =
                "Data solicitada: " + formatarData(consulta.data);

            const unidade = document.createElement("p");

            unidade.textContent =
                "Unidade: " + consulta.unidade;

            const status = document.createElement("p");

            status.className = "status-solicitada";

            status.textContent =
                "Status: Solicitação registrada — aguardando confirmação da unidade.";

            const cancelar = document.createElement("button");

            cancelar.type = "button";
            cancelar.textContent = "Cancelar solicitação";

            cancelar.addEventListener("click", function () {

                const atualizadas = obterConsultas().filter(function (item) {

                    return item.id !== consulta.id;

                });

                salvarConsultas(atualizadas);

                mostrarConsultas();

            });

            cartao.appendChild(nome);
            cartao.appendChild(data);
            cartao.appendChild(unidade);
            cartao.appendChild(status);
            cartao.appendChild(cancelar);

            lista.appendChild(cartao);

        });

        sincronizarCalendario();

    }

    // ==========================================
    // CONFIRMAR SOLICITAÇÃO
    // ==========================================

    if (buttonConfirmar) {

        buttonConfirmar.addEventListener("click", function () {

            const tipo = tipoConsulta.value;
            const data = dataConsulta.value;

            const relatoTexto = relato.value.trim();
            const informacoesTexto = informacoes.value.trim();

            // Verifica a data.

            if (!data) {

                alert("Selecione a data desejada para a consulta.");

                dataConsulta.focus();

                return;
            }

            const dataEscolhida = new Date(data + "T00:00:00");

            if (
                Number.isNaN(dataEscolhida.getTime()) ||
                dataEscolhida < hoje
            ) {

                alert("Escolha uma data válida, a partir de hoje.");

                dataConsulta.focus();

                return;
            }

            // Verifica o relato.

            if (!relatoTexto) {

                alert("Descreva brevemente o motivo da consulta.");

                relato.focus();

                return;
            }

            // Verifica a unidade.

            if (!unidadeSelecionada) {

                alert("Selecione uma unidade de atendimento antes de continuar.");

                mensagemLocalizacao.textContent =
                    "Você precisa selecionar uma unidade de atendimento.";

                return;
            }

            // Cria a solicitação.

            const consultas = obterConsultas();

            const novaConsulta = {

                id: Date.now(),

                tipoConsulta: tipo,

                data: data,

                unidade: unidadeSelecionada.nome,

                status: "solicitada",

                criadoEm: new Date().toISOString()

            };

            consultas.push(novaConsulta);

            salvarConsultas(consultas);

            sincronizarCalendario();

            mostrarConsultas();

            alert(
                "Solicitação registrada com sucesso!\n\n" +
                "Consulta: " + tipo + "\n" +
                "Data: " + formatarData(data) + "\n" +
                "Unidade: " + unidadeSelecionada.nome + "\n\n" +
                "A solicitação ainda precisa ser confirmada pela unidade de saúde."
            );

            // Limpa os campos da solicitação.

            dataConsulta.value = "";
            relato.value = "";
            informacoes.value = "";

            if (cpf) cpf.value = "";
            if (cep) cep.value = "";
            if (telefone) telefone.value = "";
            if (documento) documento.value = "";

        });

    }

    // ==========================================
    // BOTÃO DE INTELIGÊNCIA ARTIFICIAL
    // ==========================================

    if (buttonIA) {

        buttonIA.addEventListener("click", function () {

            alert(
                "O assistente de IA ainda precisa ser conectado a um serviço de inteligência artificial.\n\n" +
                "Por enquanto, preencha os campos manualmente."
            );

        });

    }

    // ==========================================
    // MÁSCARA DO CPF
    // ==========================================

    if (cpf) {

        cpf.addEventListener("input", function () {

            let valor = cpf.value.replace(/\D/g, "").slice(0, 11);

            valor = valor.replace(/(\d{3})(\d)/, "$1.$2");
            valor = valor.replace(/(\d{3})(\d)/, "$1.$2");
            valor = valor.replace(/(\d{3})(\d{1,2})$/, "$1-$2");

            cpf.value = valor;

        });

    }

    // ==========================================
    // MÁSCARA DO CEP
    // ==========================================

    if (cep) {

        cep.addEventListener("input", function () {

            let valor = cep.value.replace(/\D/g, "").slice(0, 8);

            if (valor.length > 5) {
                valor = valor.replace(/^(\d{5})(\d)/, "$1-$2");
            }

            cep.value = valor;

        });

    }

    // ==========================================
    // MÁSCARA DO TELEFONE
    // ==========================================

    if (telefone) {

        telefone.addEventListener("input", function () {

            let valor = telefone.value.replace(/\D/g, "").slice(0, 11);

            if (valor.length > 10) {

                valor = valor.replace(
                    /^(\d{2})(\d{5})(\d{4})$/,
                    "($1) $2-$3"
                );

            } else if (valor.length > 6) {

                valor = valor.replace(
                    /^(\d{2})(\d{4})(\d{0,4})$/,
                    "($1) $2-$3"
                );

            } else if (valor.length > 2) {

                valor = valor.replace(
                    /^(\d{2})(\d+)/,
                    "($1) $2"
                );

            }

            telefone.value = valor;

        });

    }

    // ==========================================
    // ATUALIZAÇÃO ENTRE ABAS
    // ==========================================

    window.addEventListener("storage", function (evento) {

        if (
            evento.key === "agendamentosConsultas" ||
            evento.key === "compromissosSaude"
        ) {

            mostrarConsultas();

        }

    });

    window.addEventListener(
        "agendamentosConsultasAtualizados",
        mostrarConsultas
    );

    // ==========================================
    // INICIALIZAÇÃO
    // ==========================================

    mostrarConsultas();

});
