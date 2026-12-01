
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

    function dataLocalISO(data) {
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, "0");
        const dia = String(data.getDate()).padStart(2, "0");

        return `${ano}-${mes}-${dia}`;
    }

    if (dataAgendamento) {
        dataAgendamento.min = dataLocalISO(hoje);
    }

    if (mesAtual) {
        mesAtual.textContent = hoje.toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric"
        });
    }

    // CAMPANHAS DE VACINAÇÃO

    function mostrarCampanhas() {

        if (!listaCampanhas) return;

        const ano = hoje.getFullYear();
        const mes = hoje.getMonth();

        const campanhas = [];

        if (ano === 2026 && mes === 10) {

            campanhas.push({
                nome: "HPV",
                icone: "🛡️",
                tag: "Destaque do mês",
                descricao: "Estratégia de resgate vacinal para jovens de 15 a 19 anos sem histórico de vacinação contra HPV.",
                publico: "Público: jovens de 15 a 19 anos. Consulte a UBS sobre o prazo e a disponibilidade."
            });

            campanhas.push({
                nome: "Covid-19",
                icone: "💉",
                tag: "Atenção",
                descricao: "Mantenha a vacinação contra a Covid-19 atualizada, conforme as recomendações do Ministério da Saúde.",
                publico: "Público: conforme os grupos e intervalos recomendados."
            });

        } else {

            campanhas.push({
                nome: "Vacinação de rotina",
                icone: "📋",
                tag: "Durante todo o ano",
                descricao: "As vacinas do Calendário Nacional de Vacinação são oferecidas durante todo o ano, conforme idade e histórico.",
                publico: "Público: crianças, adolescentes, adultos e idosos."
            });

            campanhas.push({
                nome: "Atualização da caderneta",
                icone: "🩺",
                tag: "Sempre importante",
                descricao: "A equipe da UBS pode verificar doses pendentes e orientar a atualização da caderneta.",
                publico: "Público: pessoas com histórico vacinal incompleto."
            });
        }

        const vacinasRotina = [
            {
                nome: "Influenza (gripe)",
                icone: "🌿",
                tag: "Vacina de rotina",
                descricao: "A vacinação segue a estratégia anual e os grupos definidos pelo Ministério da Saúde.",
                publico: "Consulte a disponibilidade na UBS."
            },
            {
                nome: "Hepatite B",
                icone: "🧬",
                tag: "Calendário SUS",
                descricao: "Faz parte do calendário de vacinação e pode ser indicada para atualização de esquemas incompletos.",
                publico: "A indicação depende do histórico de doses."
            }
        ];

        campanhas.push(...vacinasRotina);

        listaCampanhas.innerHTML = "";

        campanhas.forEach(function (vacina) {

            const card = document.createElement("article");
            card.className = "card-vacina";

            const topo = document.createElement("div");
            topo.className = "card-topo";

            const icone = document.createElement("div");
            icone.className = "icone-vacina";
            icone.textContent = vacina.icone;

            const tag = document.createElement("span");
            tag.className = "tag-vacina";
            tag.textContent = vacina.tag;

            topo.appendChild(icone);
            topo.appendChild(tag);

            const titulo = document.createElement("h3");
            titulo.textContent = vacina.nome;

            const descricao = document.createElement("p");
            descricao.textContent = vacina.descricao;

            const publico = document.createElement("p");
            publico.className = "publico";
            publico.textContent = vacina.publico;

            card.appendChild(topo);
            card.appendChild(titulo);
            card.appendChild(descricao);
            card.appendChild(publico);

            listaCampanhas.appendChild(card);
        });
    }

    // CÁLCULO DE IDADE

    function calcularIdade(data) {

        const nascimento = new Date(data + "T00:00:00");

        let idade = hoje.getFullYear() - nascimento.getFullYear();

        const aindaNaoFezAniversario =
            hoje.getMonth() < nascimento.getMonth() ||
            (
                hoje.getMonth() === nascimento.getMonth() &&
                hoje.getDate() < nascimento.getDate()
            );

        if (aindaNaoFezAniversario) {
            idade--;
        }

        return idade;
    }

    // ORIENTAÇÕES DE VACINAÇÃO

    function adicionarOrientacao(nome, descricao) {

        const item = document.createElement("div");
        item.className = "item-proxima";

        const titulo = document.createElement("strong");
        titulo.textContent = nome;

        const texto = document.createElement("p");
        texto.textContent = descricao;

        item.appendChild(titulo);
        item.appendChild(texto);

        resultadoProximas.appendChild(item);
    }

    function consultarVacinas() {

        if (!dataNascimento || !resultadoProximas) return;

        const nascimento = dataNascimento.value;

        if (!nascimento) {
            resultadoProximas.textContent =
                "Informe sua data de nascimento.";
            return;
        }

        const dataInformada = new Date(nascimento + "T00:00:00");

        if (Number.isNaN(dataInformada.getTime()) || dataInformada > hoje) {
            resultadoProximas.textContent =
                "Informe uma data de nascimento válida.";
            return;
        }

        const idade = calcularIdade(nascimento);

        resultadoProximas.innerHTML = "";

        const titulo = document.createElement("strong");
        titulo.textContent = `Idade identificada: ${idade} anos`;

        resultadoProximas.appendChild(titulo);

        const explicacao = document.createElement("p");
        explicacao.textContent =
            "Confira as orientações abaixo com sua caderneta. A idade sozinha não permite identificar todas as doses pendentes.";

        resultadoProximas.appendChild(explicacao);

        if (idade < 1) {

            adicionarOrientacao(
                "Calendário do bebê",
                "Confira BCG, hepatite B, penta, poliomielite, rotavírus, pneumocócica, meningocócica, influenza e demais doses previstas para cada idade."
            );

        } else if (idade < 10) {

            adicionarOrientacao(
                "Calendário infantil",
                "Confira as doses de BCG, hepatite B, penta, poliomielite, rotavírus, pneumocócica, meningocócica, febre amarela, tríplice viral, DTP e demais vacinas indicadas."
            );

            if (idade >= 9) {
                adicionarOrientacao(
                    "HPV",
                    "A vacinação contra HPV é indicada para meninas e meninos de 9 a 14 anos, conforme o esquema vigente."
                );
            }

        } else if (idade <= 19) {

            if (idade >= 10 && idade <= 14) {

                adicionarOrientacao(
                    "Dengue",
                    "Confira a indicação da vacina para a faixa de 10 a 14 anos e o histórico das doses."
                );
            }

            if (idade >= 11 && idade <= 14) {

                adicionarOrientacao(
                    "Meningocócica ACWY",
                    "Confira se a dose indicada para adolescentes de 11 a 14 anos já foi registrada."
                );
            }

            if (idade <= 14) {

                adicionarOrientacao(
                    "HPV",
                    "Confira se a vacinação contra HPV já foi realizada."
                );

            } else {

                adicionarOrientacao(
                    "HPV - resgate em 2026",
                    "Jovens de 15 a 19 anos sem histórico de vacinação podem consultar a UBS sobre a estratégia de resgate de 2026."
                );
            }

            adicionarOrientacao(
                "Hepatite B, dT, febre amarela e tríplice viral",
                "Confira se os esquemas estão completos e se existem reforços ou doses pendentes."
            );

            adicionarOrientacao(
                "Covid-19 e influenza",
                "Verifique as recomendações atuais para sua faixa etária e os grupos prioritários."
            );

        } else if (idade < 60) {

            adicionarOrientacao(
                "Hepatite B",
                "Confira se o esquema de vacinação está completo."
            );

            adicionarOrientacao(
                "Dupla adulto (dT)",
                "Confira o esquema contra difteria e tétano e a necessidade de reforços."
            );

            adicionarOrientacao(
                "Febre amarela e tríplice viral",
                "A necessidade de doses depende do histórico e das recomendações para sua faixa etária."
            );

            adicionarOrientacao(
                "Covid-19 e influenza",
                "Consulte as recomendações atuais para seu grupo e a disponibilidade na UBS."
            );

        } else {

            adicionarOrientacao(
                "Vacinação do idoso",
                "Confira especialmente influenza, Covid-19, hepatite B, dupla adulto e outras vacinas indicadas conforme o histórico."
            );
        }

        adicionarOrientacao(
            "Confirmação na UBS",
            "Leve sua caderneta de vacinação. A equipe de saúde poderá confirmar quais doses você precisa tomar e quando."
        );
    }

    if (botaoConsultar) {
        botaoConsultar.addEventListener("click", consultarVacinas);
    }

    // LOCALIZAÇÃO E BUSCA DA UBS MAIS PRÓXIMA

    function atualizarStatusUBS(mensagem) {

        if (statusUBS) {
            statusUBS.textContent = mensagem;
        }
    }

    function calcularDistancia(lat1, lon1, lat2, lon2) {

        const raioTerra = 6371;

        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;

        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) *
            Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return raioTerra * c;
    }

    function formatarEnderecoUBS(tags) {

        const partes = [];

        if (tags?.["addr:street"]) {
            partes.push(tags["addr:street"]);
        }

        if (tags?.["addr:housenumber"]) {
            partes.push(tags["addr:housenumber"]);
        }

        if (tags?.["addr:suburb"]) {
            partes.push(tags["addr:suburb"]);
        }

        if (tags?.["addr:city"]) {
            partes.push(tags["addr:city"]);
        }

        return partes.length
            ? partes.join(", ")
            : "Endereço não cadastrado";
    }

    async function pesquisarUBS(latitude, longitude) {

        atualizarStatusUBS(
            "Pesquisando unidades de saúde próximas..."
        );

        const raio = 10000;

        const consulta = `
            [out:json][timeout:25];

            (
                node["amenity"~"^(clinic|health_post|doctors)$"]
                    (around:${raio},${latitude},${longitude});

                way["amenity"~"^(clinic|health_post|doctors)$"]
                    (around:${raio},${latitude},${longitude});

                relation["amenity"~"^(clinic|health_post|doctors)$"]
                    (around:${raio},${latitude},${longitude});

                node["healthcare"~"^(clinic|health_post|vaccination_centre|centre|nurse)$"]
                    (around:${raio},${latitude},${longitude});

                way["healthcare"~"^(clinic|health_post|vaccination_centre|centre|nurse)$"]
                    (around:${raio},${latitude},${longitude});

                relation["healthcare"~"^(clinic|health_post|vaccination_centre|centre|nurse)$"]
                    (around:${raio},${latitude},${longitude});

                node["healthcare:speciality"="vaccination"]
                    (around:${raio},${latitude},${longitude});

                way["healthcare:speciality"="vaccination"]
                    (around:${raio},${latitude},${longitude});

                relation["healthcare:speciality"="vaccination"]
                    (around:${raio},${latitude},${longitude});
            );

            out center tags;
        `;

        const resposta = await fetch(
            "https://overpass-api.de/api/interpreter",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
                },
                body: "data=" + encodeURIComponent(consulta)
            }
        );

        if (!resposta.ok) {
            throw new Error("Erro ao consultar unidades de saúde.");
        }

        const dados = await resposta.json();

        if (!dados.elements || dados.elements.length === 0) {
            atualizarStatusUBS(
                "Nenhuma unidade cadastrada foi encontrada em um raio de 10 km. Você pode preencher manualmente."
            );
            return;
        }

        const unidades = dados.elements.map(function (unidade) {

            const lat = unidade.lat ?? unidade.center?.lat;
            const lon = unidade.lon ?? unidade.center?.lon;

            if (lat == null || lon == null) {
                return null;
            }

            const tags = unidade.tags || {};

            const nome =
                tags.name ||
                tags["official_name"] ||
                tags["operator"] ||
                "Unidade de saúde sem nome";

            return {
                nome: nome,
                endereco: formatarEnderecoUBS(tags),
                distancia: calcularDistancia(
                    latitude,
                    longitude,
                    lat,
                    lon
                )
            };

        }).filter(Boolean);

        if (unidades.length === 0) {
            atualizarStatusUBS(
                "Não foi possível identificar os endereços das unidades encontradas."
            );
            return;
        }

        unidades.sort(function (a, b) {
            return a.distancia - b.distancia;
        });

        const maisProxima = unidades[0];

        if (campoUBS) {
            campoUBS.value =
                maisProxima.nome + " - " + maisProxima.endereco;
        }

        atualizarStatusUBS(
            "Unidade cadastrada mais próxima encontrada! Aproximadamente " +
            maisProxima.distancia.toFixed(2) +
            " km de distância em linha reta."
        );
    }

    function buscarUBS() {

        if (!navigator.geolocation) {
            atualizarStatusUBS(
                "Seu navegador não permite acessar a localização. Informe a UBS manualmente."
            );
            return;
        }

        if (botaoBuscarUBS) {
            botaoBuscarUBS.disabled = true;
            botaoBuscarUBS.textContent = "Buscando...";
        }

        atualizarStatusUBS("Obtendo sua localização...");

        navigator.geolocation.getCurrentPosition(

            async function (posicao) {

                const latitude = posicao.coords.latitude;
                const longitude = posicao.coords.longitude;

                try {

                    await pesquisarUBS(latitude, longitude);

                } catch (erro) {

                    console.error("Erro ao pesquisar UBS:", erro);

                    atualizarStatusUBS(
                        "Não foi possível pesquisar as unidades. Verifique sua conexão ou informe a UBS manualmente."
                    );

                } finally {

                    if (botaoBuscarUBS) {
                        botaoBuscarUBS.disabled = false;
                        botaoBuscarUBS.textContent =
                            "📍 Buscar unidade mais próxima";
                    }
                }
            },

            function (erro) {

                if (erro.code === 1) {

                    atualizarStatusUBS(
                        "Permissão de localização negada. Autorize no navegador ou informe a UBS manualmente."
                    );

                } else if (erro.code === 2) {

                    atualizarStatusUBS(
                        "Não foi possível identificar sua localização."
                    );

                } else if (erro.code === 3) {

                    atualizarStatusUBS(
                        "Tempo esgotado. Tente novamente."
                    );

                } else {

                    atualizarStatusUBS(
                        "Erro ao acessar a localização."
                    );
                }

                if (botaoBuscarUBS) {
                    botaoBuscarUBS.disabled = false;
                    botaoBuscarUBS.textContent =
                        "📍 Buscar unidade mais próxima";
                }
            },

            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0
            }
        );
    }

    if (botaoBuscarUBS) {
        botaoBuscarUBS.addEventListener("click", buscarUBS);
    }

    if (campoUBS) {
        buscarUBS();
    }

    // ARMAZENAMENTO DOS AGENDAMENTOS

    function obterAgendamentos() {

        try {

            const dados = localStorage.getItem("agendamentosVacina");

            if (!dados) {
                return [];
            }

            const agendamentos = JSON.parse(dados);

            return Array.isArray(agendamentos) ? agendamentos : [];

        } catch (erro) {

            console.error("Erro ao ler agendamentos:", erro);
            return [];
        }
    }

    function salvarAgendamentos(agendamentos) {

        try {

            localStorage.setItem(
                "agendamentosVacina",
                JSON.stringify(agendamentos)
            );

            return true;

        } catch (erro) {

            console.error("Erro ao salvar agendamento:", erro);
            return false;
        }
    }

    // EXIBIR AGENDAMENTOS

    function mostrarAgendamentos() {

        if (!listaAgendamentos) return;

        const agendamentos = obterAgendamentos();

        listaAgendamentos.innerHTML = "";

        if (agendamentos.length === 0) {
            listaAgendamentos.textContent =
                "Nenhuma solicitação registrada.";
            return;
        }

        agendamentos.forEach(function (agendamento, indice) {

            const card = document.createElement("div");
            card.className = "agendamento-card";

            const nome = document.createElement("strong");
            nome.textContent = agendamento.nome;

            const informacoes = document.createElement("p");

            const dataFormatada = new Date(
                agendamento.data + "T00:00:00"
            ).toLocaleDateString("pt-BR");

            informacoes.textContent =
                `Vacina: ${agendamento.vacina} | Data desejada: ${dataFormatada} | Unidade: ${agendamento.unidade}`;

            const status = document.createElement("p");
            status.textContent =
                "Status: solicitação registrada neste navegador. A vaga ainda precisa ser confirmada pela UBS.";

            const excluir = document.createElement("button");
            excluir.className = "botao-excluir";
            excluir.type = "button";
            excluir.textContent = "Excluir solicitação";

            excluir.addEventListener("click", function () {

                const atualizados = obterAgendamentos();

                atualizados.splice(indice, 1);

                if (salvarAgendamentos(atualizados)) {
                    mostrarAgendamentos();
                }
            });

            card.appendChild(nome);
            card.appendChild(informacoes);
            card.appendChild(status);
            card.appendChild(excluir);

            listaAgendamentos.appendChild(card);
        });
    }

    // FORMULÁRIO DE AGENDAMENTO

    if (formulario) {

        formulario.addEventListener("submit", function (evento) {

            evento.preventDefault();

            const campoNome = document.getElementById("nome-paciente");
            const campoVacina = document.getElementById("vacina-agendamento");

            const nome = campoNome?.value.trim() || "";
            const vacina = campoVacina?.value || "";
            const data = dataAgendamento?.value || "";
            const unidade = campoUBS?.value.trim() || "";

            if (!nome || !vacina || !data || !unidade) {

                if (mensagemAgendamento) {
                    mensagemAgendamento.textContent =
                        "Preencha todos os campos, incluindo a UBS de preferência.";
                }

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

            agendamentos.push({
                nome: nome,
                vacina: vacina,
                data: data,
                unidade: unidade,
                criadoEm: new Date().toISOString()
            });

            if (!salvarAgendamentos(agendamentos)) {

                mensagemAgendamento.textContent =
                    "Não foi possível salvar a solicitação neste navegador.";

                return;
            }

            mensagemAgendamento.textContent =
                "Solicitação registrada! Isso não confirma uma vaga. Entre em contato com a UBS para confirmar o atendimento.";

            formulario.reset();

            if (dataAgendamento) {
                dataAgendamento.min = dataLocalISO(hoje);
            }

            mostrarAgendamentos();
        });
    }

    // INICIALIZAÇÃO

    mostrarCampanhas();
    mostrarAgendamentos();

});
