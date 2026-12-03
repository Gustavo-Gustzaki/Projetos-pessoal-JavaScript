
document.addEventListener("DOMContentLoaded", function () {

    const mesAtual = document.getElementById("mes-atual");
    const diasCalendario = document.getElementById("dias-calendario");

    const botaoAnterior = document.getElementById("mes-anterior");
    const botaoProximo = document.getElementById("proximo-mes");

    const listaDia = document.getElementById("lista-compromissos-dia");
    const tituloData = document.getElementById("titulo-data-selecionada");
    const contadorDia = document.getElementById("contador-dia");

    const listaProximos = document.getElementById("lista-proximos");

    const totalVacinas = document.getElementById("total-vacinas");
    const totalConsultas = document.getElementById("total-consultas");
    const totalMedicamentos = document.getElementById("total-medicamentos");

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    let mesExibido = new Date(
        hoje.getFullYear(),
        hoje.getMonth(),
        1
    );

    let dataSelecionada = dataLocalISO(hoje);

    // ==========================================
    // DATAS
    // ==========================================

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
    // CARREGAR COMPROMISSOS
    // ==========================================

    function buscarCompromissos() {
        let compromissos = [];

        try {
            compromissos = JSON.parse(
                localStorage.getItem("compromissosSaude") || "[]"
            );
        } catch (erro) {
            compromissos = [];
        }

        return compromissos;
    }

    function normalizarTipo(tipo) {
        const valor = String(tipo || "").toLowerCase();

        if (valor.includes("vacina")) return "vacina";
        if (valor.includes("consulta")) return "consulta";
        if (valor.includes("medicamento")) return "medicamento";

        return "outro";
    }

    // ==========================================
    // CONTADORES
    // ==========================================

    function atualizarContadores() {
        const compromissos = buscarCompromissos();

        const futuros = compromissos.filter(function (item) {
            return item.data >= dataLocalISO(hoje);
        });

        if (totalVacinas) {
            totalVacinas.textContent = futuros.filter(
                item => normalizarTipo(item.tipo) === "vacina"
            ).length;
        }

        if (totalConsultas) {
            totalConsultas.textContent = futuros.filter(
                item => normalizarTipo(item.tipo) === "consulta"
            ).length;
        }

        if (totalMedicamentos) {
            totalMedicamentos.textContent = futuros.filter(
                item => normalizarTipo(item.tipo) === "medicamento"
            ).length;
        }
    }

    // ==========================================
    // CALENDÁRIO
    // ==========================================

    function gerarCalendario() {
        if (!diasCalendario) return;

        diasCalendario.innerHTML = "";

        const ano = mesExibido.getFullYear();
        const mes = mesExibido.getMonth();

        if (mesAtual) {
            mesAtual.textContent = mesExibido.toLocaleDateString(
                "pt-BR",
                {
                    month: "long",
                    year: "numeric"
                }
            );
        }

        const primeiroDia = new Date(ano, mes, 1).getDay();
        const totalDias = new Date(ano, mes + 1, 0).getDate();

        const diasMesAnterior = new Date(ano, mes, 0).getDate();

        for (let i = 0; i < 42; i++) {
            let data;
            let outroMes = false;

            if (i < primeiroDia) {
                data = new Date(
                    ano,
                    mes - 1,
                    diasMesAnterior - primeiroDia + i + 1
                );

                outroMes = true;

            } else if (i >= primeiroDia + totalDias) {
                data = new Date(
                    ano,
                    mes + 1,
                    i - primeiroDia - totalDias + 1
                );

                outroMes = true;

            } else {
                data = new Date(
                    ano,
                    mes,
                    i - primeiroDia + 1
                );
            }

            const dataISO = dataLocalISO(data);

            const compromissos = buscarCompromissos().filter(
                item => item.data === dataISO
            );

            const dia = document.createElement("button");
            dia.type = "button";
            dia.className = "dia-calendario";

            if (outroMes) dia.classList.add("outro-mes");

            if (dataISO === dataLocalISO(hoje)) {
                dia.classList.add("hoje");
            }

            if (dataISO === dataSelecionada) {
                dia.classList.add("selecionado");
            }

            const numero = document.createElement("span");
            numero.className = "numero-dia";
            numero.textContent = data.getDate();

            dia.appendChild(numero);

            const indicadores = document.createElement("div");
            indicadores.className = "indicadores-dia";

            const tipos = [...new Set(
                compromissos.map(item => normalizarTipo(item.tipo))
            )];

            tipos.forEach(function (tipo) {
                if (tipo === "outro") return;

                const indicador = document.createElement("span");

                indicador.className = `indicador ${tipo}`;

                indicadores.appendChild(indicador);
            });

            dia.appendChild(indicadores);

            dia.addEventListener("click", function () {
                dataSelecionada = dataISO;

                if (outroMes) {
                    mesExibido = new Date(
                        data.getFullYear(),
                        data.getMonth(),
                        1
                    );
                }

                gerarCalendario();
                mostrarCompromissosDia();
            });

            diasCalendario.appendChild(dia);
        }
    }

    // ==========================================
    // COMPROMISSOS DO DIA
    // ==========================================

    function criarCartao(compromisso) {
        const cartao = document.createElement("div");
        cartao.className = "cartao-compromisso";

        const icone = document.createElement("div");
        icone.className = `icone-compromisso ${normalizarTipo(compromisso.tipo)}`;

        const dados = document.createElement("div");
        dados.className = "dados-compromisso";

        const titulo = document.createElement("h3");
        titulo.textContent = compromisso.nome || "Compromisso";

        const tipo = document.createElement("p");
        tipo.className = "tipo-compromisso";
        tipo.textContent = compromisso.tipo || "Compromisso";

        const local = document.createElement("p");
        local.textContent = `Local: ${compromisso.local || "Não informado"}`;

        dados.appendChild(titulo);
        dados.appendChild(tipo);
        dados.appendChild(local);

        if (compromisso.horario) {
            const horario = document.createElement("p");
            horario.textContent = `Horário: ${compromisso.horario}`;
            dados.appendChild(horario);
        }

        if (compromisso.status === "solicitada") {
            const status = document.createElement("p");
            status.className = "status-solicitada";
            status.textContent =
                "Solicitação registrada — aguardando confirmação da UBS.";

            dados.appendChild(status);
        }

        cartao.appendChild(icone);
        cartao.appendChild(dados);

        return cartao;
    }

    function mostrarCompromissosDia() {
        if (!listaDia) return;

        const compromissos = buscarCompromissos().filter(
            item => item.data === dataSelecionada
        );

        listaDia.innerHTML = "";

        if (tituloData) {
            tituloData.textContent = formatarData(dataSelecionada);
        }

        if (contadorDia) {
            contadorDia.textContent =
                `${compromissos.length} compromisso(s)`;
        }

        if (compromissos.length === 0) {
            const mensagem = document.createElement("p");

            mensagem.className = "mensagem-vazia";
            mensagem.textContent =
                "Nenhum compromisso registrado para este dia.";

            listaDia.appendChild(mensagem);
            return;
        }

        compromissos.forEach(function (compromisso) {
            listaDia.appendChild(criarCartao(compromisso));
        });
    }

    // ==========================================
    // PRÓXIMOS COMPROMISSOS
    // ==========================================

    function mostrarProximos() {
        if (!listaProximos) return;

        listaProximos.innerHTML = "";

        const compromissos = buscarCompromissos()
            .filter(function (item) {
                return item.data >= dataLocalISO(hoje);
            })
            .sort(function (a, b) {
                return a.data.localeCompare(b.data);
            })
            .slice(0, 10);

        if (compromissos.length === 0) {
            const mensagem = document.createElement("p");

            mensagem.className = "mensagem-vazia";
            mensagem.textContent =
                "Você não possui próximos compromissos.";

            listaProximos.appendChild(mensagem);
            return;
        }

        compromissos.forEach(function (compromisso) {
            const cartao = criarCartao(compromisso);

            const data = document.createElement("p");
            data.textContent = `Data: ${formatarData(compromisso.data)}`;

            cartao.appendChild(data);

            listaProximos.appendChild(cartao);
        });
    }

    // ==========================================
    // NAVEGAÇÃO DOS MESES
    // ==========================================

    if (botaoAnterior) {
        botaoAnterior.addEventListener("click", function () {
            mesExibido.setMonth(mesExibido.getMonth() - 1);
            gerarCalendario();
        });
    }

    if (botaoProximo) {
        botaoProximo.addEventListener("click", function () {
            mesExibido.setMonth(mesExibido.getMonth() + 1);
            gerarCalendario();
        });
    }

    // ==========================================
    // ATUALIZAÇÃO DOS DADOS
    // ==========================================

    function atualizarTudo() {
        atualizarContadores();
        gerarCalendario();
        mostrarCompromissosDia();
        mostrarProximos();
    }

    window.addEventListener("storage", function (evento) {
        if (
            evento.key === "compromissosSaude" ||
            evento.key === "agendamentosVacina"
        ) {
            atualizarTudo();
        }
    });

    window.addEventListener("compromissosAtualizados", atualizarTudo);
    window.addEventListener("agendamentosAtualizados", atualizarTudo);

    // ==========================================
    // INICIALIZAÇÃO
    // ==========================================

    atualizarTudo();

});
