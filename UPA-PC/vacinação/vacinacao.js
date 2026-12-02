
document.addEventListener("DOMContentLoaded", function () {

    const mesAtual = document.getElementById("mes-atual");
    const listaCampanhas = document.getElementById("lista-campanhas");

    const dataNascimento = document.getElementById("data-nascimento");
    const botaoConsultar = document.getElementById("botao-consultar");
    const resultadoProximas = document.getElementById("resultado-proximas");

    const formulario = document.getElementById("form-agendamento");
    const dataAgendamento = document.getElementById("data-agendamento");
    const mensagemAgendamento = document.getElementById("mensagem-agendamento");
    const listaAgendamentos = document.getElementById("lista-agendamentos");

    const campoUBS = document.getElementById("unidade-saude");
    const statusUBS = document.getElementById("status-ubs");
    const botaoBuscarUBS = document.getElementById("botao-buscar-ubs");

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    // ==========================================
    // FUNÇÕES DE DATA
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
    // CAMPANHAS DE VACINAÇÃO
    // ==========================================

    function mostrarCampanhas() {
        if (!listaCampanhas) return;

        const mes = hoje.getMonth();
        const ano = hoje.getFullYear();

        let campanhas = [];

        if (ano === 2026 && mes === 10) {
            campanhas.push(
                {
                    nome: "Vacinação contra HPV",
                    descricao: "Consulte a UBS sobre a disponibilidade."
                },
                {
                    nome: "Vacinação contra Covid-19",
                    descricao: "Consulte a UBS sobre a disponibilidade."
                }
            );
        } else {
            campanhas.push(
                {
                    nome: "Vacinação de rotina",
                    descricao: "Confira se sua caderneta está atualizada."
                },
                {
                    nome: "Atualização da caderneta",
                    descricao: "Consulte a unidade de saúde."
                }
            );
        }

        campanhas.push(
            {
                nome: "Influenza",
                descricao: "Consulte o calendário e os grupos contemplados."
            },
            {
                nome: "Hepatite B",
                descricao: "Verifique se as doses estão em dia."
            }
        );

        listaCampanhas.innerHTML = "";

        campanhas.forEach(function (campanha) {
            const item = document.createElement("div");

            item.className = "campanha";

            const titulo = document.createElement("h3");
            titulo.textContent = campanha.nome;

            const descricao = document.createElement("p");
            descricao.textContent = campanha.descricao;

            item.appendChild(titulo);
            item.appendChild(descricao);

            listaCampanhas.appendChild(item);
        });

        if (mesAtual) {
            mesAtual.textContent = hoje.toLocaleDateString("pt-BR", {
                month: "long",
                year: "numeric"
            });
        }
    }

    // ==========================================
    // CONSULTA DE VACINAS POR IDADE
    // ==========================================

    function calcularIdade(data) {
        const nascimento = new Date(data + "T00:00:00");
        const atual = new Date();

        let idade = atual.getFullYear() - nascimento.getFullYear();

        const mes = atual.getMonth() - nascimento.getMonth();

        if (
            mes < 0 ||
            (mes === 0 && atual.getDate() < nascimento.getDate())
        ) {
            idade--;
        }

        return idade;
    }

    function adicionarOrientacao(titulo, descricao) {
        const item = document.createElement("div");
        item.className = "orientacao-vacina";

        const h3 = document.createElement("h3");
        h3.textContent = titulo;

        const p = document.createElement("p");
        p.textContent = descricao;

        item.appendChild(h3);
        item.appendChild(p);

        resultadoProximas.appendChild(item);
    }

    function consultarVacinas() {
        if (!dataNascimento || !resultadoProximas) return;

        const data = dataNascimento.value;

        if (!data) {
            resultadoProximas.textContent =
                "Informe sua data de nascimento.";
            return;
        }

        const nascimento = new Date(data + "T00:00:00");

        if (Number.isNaN(nascimento.getTime()) || nascimento > hoje) {
            resultadoProximas.textContent =
                "Informe uma data de nascimento válida.";
            return;
        }

        const idade = calcularIdade(data);

        resultadoProximas.innerHTML = "";

        adicionarOrientacao(
            "Idade calculada",
            `Idade: ${idade} anos.`
        );

        if (idade < 1) {
            adicionarOrientacao(
                "Primeiro ano de vida",
                "Consulte a UBS para verificar as vacinas indicadas para cada fase."
            );
        } else if (idade < 5) {
            adicionarOrientacao(
                "Infância",
                "Verifique as doses de reforço e a atualização da caderneta."
            );
        } else if (idade < 10) {
            adicionarOrientacao(
                "Infância e idade escolar",
                "Confira a situação das vacinas de rotina."
            );
        } else if (idade < 20) {
            adicionarOrientacao(
                "Adolescência",
                "Consulte a UBS sobre vacinas recomendadas para sua faixa etária."
            );
        } else if (idade < 60) {
            adicionarOrientacao(
                "Vida adulta",
                "Verifique as vacinas indicadas para adultos."
            );
        } else {
            adicionarOrientacao(
                "Pessoa idosa",
                "Consulte a UBS sobre vacinas recomendadas para pessoas idosas."
            );
        }

        adicionarOrientacao(
            "Importante",
            "As orientações são gerais. A equipe de saúde deve conferir sua caderneta e informar as vacinas indicadas."
        );
    }

    if (botaoConsultar) {
        botaoConsultar.addEventListener("click", consultarVacinas);
    }

    // ==========================================
    // BUSCA DE UBS PRÓXIMA
    // ==========================================

    async function buscarUBS() {
        if (!campoUBS || !statusUBS) return;

        if (!navigator.geolocation) {
            statusUBS.textContent =
                "Seu navegador não oferece localização.";
            return;
        }

        statusUBS.textContent = "Buscando unidades de saúde...";

        navigator.geolocation.getCurrentPosition(
            async function (posicao) {
                const latitude = posicao.coords.latitude;
                const longitude = posicao.coords.longitude;

                const consulta = `
                    [out:json];
                    (
                        node["amenity"="clinic"](around:5000,${latitude},${longitude});
                        node["amenity"="hospital"](around:5000,${latitude},${longitude});
                        node["healthcare"](around:5000,${latitude},${longitude});
                        way["amenity"="clinic"](around:5000,${latitude},${longitude});
                        way["amenity"="hospital"](around:5000,${latitude},${longitude});
                        relation["amenity"="clinic"](around:5000,${latitude},${longitude});
                        relation["amenity"="hospital"](around:5000,${latitude},${longitude});
                    );
                    out center tags;
                `;

                try {
                    const resposta = await fetch(
                        "https://overpass-api.de/api/interpreter",
                        {
                            method: "POST",
                            body: consulta
                        }
                    );

                    if (!resposta.ok) {
                        throw new Error("Erro na consulta.");
                    }

                    const dados = await resposta.json();

                    if (!dados.elements || dados.elements.length === 0) {
                        statusUBS.textContent =
                            "Nenhuma unidade encontrada nas proximidades.";
                        return;
                    }

                    const unidades = dados.elements.map(function (elemento) {
                        const lat = elemento.lat || elemento.center?.lat;
                        const lon = elemento.lon || elemento.center?.lon;

                        if (!lat || !lon) return null;

                        const nome =
                            elemento.tags?.name || "Unidade de saúde";

                        const endereco = [
                            elemento.tags?.["addr:street"],
                            elemento.tags?.["addr:housenumber"],
                            elemento.tags?.["addr:city"]
                        ].filter(Boolean).join(", ");

                        const distancia = Math.sqrt(
                            Math.pow(latitude - lat, 2) +
                            Math.pow(longitude - lon, 2)
                        );

                        return {
                            nome,
                            endereco,
                            distancia
                        };
                    }).filter(Boolean);

                    unidades.sort(function (a, b) {
                        return a.distancia - b.distancia;
                    });

                    if (unidades.length === 0) {
                        statusUBS.textContent =
                            "Não foi possível identificar as unidades.";
                        return;
                    }

                    campoUBS.innerHTML = "";

                    unidades.forEach(function (unidade) {
                        const opcao = document.createElement("option");

                        opcao.value = unidade.endereco
                            ? `${unidade.nome} - ${unidade.endereco}`
                            : unidade.nome;

                        opcao.textContent = opcao.value;

                        campoUBS.appendChild(opcao);
                    });

                    statusUBS.textContent =
                        `${unidades.length} unidade(s) encontrada(s). Confirme os dados com a UBS.`;

                } catch (erro) {
                    statusUBS.textContent =
                        "Não foi possível buscar as unidades. Tente novamente.";
                }
            },
            function () {
                statusUBS.textContent =
                    "Não foi possível acessar sua localização. Verifique a permissão do navegador.";
            }
        );
    }

    if (botaoBuscarUBS) {
        botaoBuscarUBS.addEventListener("click", buscarUBS);
    }

    // ==========================================
    // ARMAZENAMENTO DE SOLICITAÇÕES
    // ==========================================

    function obterAgendamentos() {
        try {
            return JSON.parse(
                localStorage.getItem("agendamentosVacina") || "[]"
            );
        } catch (erro) {
            return [];
        }
    }

    function salvarAgendamentos(agendamentos) {
        localStorage.setItem(
            "agendamentosVacina",
            JSON.stringify(agendamentos)
        );

        // Atualiza o calendário em outras abas.
        window.dispatchEvent(new Event("agendamentosAtualizados"));
    }

    // ==========================================
    // INTEGRAÇÃO COM O CALENDÁRIO
    // ==========================================

    function sincronizarCalendario() {
        const agendamentos = obterAgendamentos();

        let compromissos = [];

        try {
            compromissos = JSON.parse(
                localStorage.getItem("compromissosSaude") || "[]"
            );
        } catch (erro) {
            compromissos = [];
        }

        // Remove do calendário as solicitações antigas de vacinação.
        compromissos = compromissos.filter(function (compromisso) {
            return compromisso.origem !== "agendamentoVacina";
        });

        // Recria os compromissos a partir das solicitações atuais.
        agendamentos.forEach(function (agendamento) {
            compromissos.push({
                id: agendamento.id,
                tipo: "vacina",
                nome: agendamento.vacina,
                data: agendamento.data,
                horario: "",
                local: agendamento.unidade,
                status: "solicitada",
                origem: "agendamentoVacina"
            });
        });

        localStorage.setItem(
            "compromissosSaude",
            JSON.stringify(compromissos)
        );

        window.dispatchEvent(new Event("compromissosAtualizados"));
    }

    // ==========================================
    // EXIBIR SOLICITAÇÕES
    // ==========================================

    function mostrarAgendamentos() {
        if (!listaAgendamentos) return;

        const agendamentos = obterAgendamentos();

        listaAgendamentos.innerHTML = "";

        if (agendamentos.length === 0) {
            const mensagem = document.createElement("p");

            mensagem.textContent = "Nenhuma solicitação de vacinação registrada.";

            listaAgendamentos.appendChild(mensagem);
            sincronizarCalendario();
            return;
        }

        agendamentos.forEach(function (agendamento) {
            const cartao = document.createElement("div");
            cartao.className = "cartao-agendamento";

            const titulo = document.createElement("h3");
            titulo.textContent = agendamento.vacina;

            const paciente = document.createElement("p");
            paciente.textContent = `Paciente: ${agendamento.nome}`;

            const data = document.createElement("p");
            data.textContent = `Data solicitada: ${formatarData(agendamento.data)}`;

            const unidade = document.createElement("p");
            unidade.textContent = `Unidade: ${agendamento.unidade}`;

            const status = document.createElement("p");
            status.textContent =
                "Status: Solicitação registrada — aguardando confirmação da UBS.";

            status.className = "status-solicitada";

            const botaoExcluir = document.createElement("button");
            botaoExcluir.textContent = "Cancelar solicitação";
            botaoExcluir.type = "button";

            botaoExcluir.addEventListener("click", function () {
                const atualizados = obterAgendamentos().filter(function (item) {
                    return item.id !== agendamento.id;
                });

                salvarAgendamentos(atualizados);
                mostrarAgendamentos();
            });

            cartao.appendChild(titulo);
            cartao.appendChild(paciente);
            cartao.appendChild(data);
            cartao.appendChild(unidade);
            cartao.appendChild(status);
            cartao.appendChild(botaoExcluir);

            listaAgendamentos.appendChild(cartao);
        });

        sincronizarCalendario();
    }

    // ==========================================
    // REGISTRAR SOLICITAÇÃO
    // ==========================================

    if (formulario) {
        formulario.addEventListener("submit", function (evento) {
            evento.preventDefault();

            const nomePaciente =
                document.getElementById("nome-paciente")?.value.trim();

            const vacina =
                document.getElementById("vacina-agendamento")?.value.trim();

            const data = dataAgendamento?.value;

            const unidade = campoUBS?.value.trim();

            if (!nomePaciente || !vacina || !data || !unidade) {
                mensagemAgendamento.textContent =
                    "Preencha todos os campos antes de continuar.";
                return;
            }

            const dataEscolhida = new Date(data + "T00:00:00");

            if (
                Number.isNaN(dataEscolhida.getTime()) ||
                dataEscolhida < hoje
            ) {
                mensagemAgendamento.textContent =
                    "Escolha uma data válida, a partir de hoje.";
                return;
            }

            const agendamentos = obterAgendamentos();

            const novoAgendamento = {
                id: Date.now(),
                nome: nomePaciente,
                vacina: vacina,
                data: data,
                unidade: unidade,
                status: "solicitada",
                criadoEm: new Date().toISOString()
            };

            agendamentos.push(novoAgendamento);

            salvarAgendamentos(agendamentos);

            sincronizarCalendario();

            mensagemAgendamento.textContent =
                "Solicitação registrada! A vaga ainda precisa ser confirmada pela UBS.";

            formulario.reset();

            mostrarAgendamentos();
        });
    }

    // ==========================================
    // INICIALIZAÇÃO
    // ==========================================

    mostrarCampanhas();
    mostrarAgendamentos();

});
