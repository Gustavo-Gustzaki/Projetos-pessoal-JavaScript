
const categoriasMedicamentos = {
    dor: {
        nome: "Dor e febre",
        descricao: "Exemplos de medicamentos utilizados no tratamento de dor e febre:",
        medicamentos: [
            "Paracetamol",
            "Dipirona",
            "Ibuprofeno"
        ]
    },

    pressao: {
        nome: "Pressão arterial",
        descricao: "Exemplos de medicamentos utilizados no controle da pressão arterial:",
        medicamentos: [
            "Losartana",
            "Hidroclorotiazida",
            "Atenolol",
            "Enalapril"
        ]
    },

    diabetes: {
        nome: "Diabetes",
        descricao: "Exemplos de medicamentos e insumos utilizados no tratamento do diabetes:",
        medicamentos: [
            "Metformina",
            "Insulina humana",
            "Glibenclamida"
        ]
    },

    respiratorio: {
        nome: "Saúde respiratória",
        descricao: "Exemplos de medicamentos utilizados em tratamentos respiratórios:",
        medicamentos: [
            "Salbutamol",
            "Budesonida",
            "Beclometasona"
        ]
    },

    infeccoes: {
        nome: "Infecções",
        descricao: "Alguns medicamentos utilizados no tratamento de infecções, conforme avaliação profissional:",
        medicamentos: [
            "Amoxicilina",
            "Azitromicina",
            "Metronidazol"
        ]
    },

    "saude-mental": {
        nome: "Saúde mental",
        descricao: "Exemplos de medicamentos utilizados em tratamentos de saúde mental:",
        medicamentos: [
            "Fluoxetina",
            "Amitriptilina",
            "Sertralina"
        ]
    }
};

const categoriaSelect = document.getElementById("categoria-medicamento");
const listaMedicamentos = document.getElementById("lista-medicamentos");
const respostaIA = document.getElementById("resposta-ia");

const medicamentoInput = document.getElementById("medicamento-escolhido");
const sugestoesMedicamentos = document.getElementById("sugestoes-medicamentos");

const formMedicamento = document.getElementById("form-medicamento");
const listaSolicitacoes = document.getElementById("lista-solicitacoes");
const mensagemMedicamento = document.getElementById("mensagem-medicamento");

const botaoBuscarUnidade = document.getElementById("botao-buscar-unidade");
const unidadeInput = document.getElementById("unidade-retirada");
const statusLocalizacao = document.getElementById("status-localizacao");
const listaUnidades = document.getElementById("lista-unidades");

let solicitacoes = JSON.parse(
    localStorage.getItem("solicitacoesMedicamentos")
) || [];

let medicamentosDisponiveis = [];

function mostrarMedicamentos(categoria) {

    listaMedicamentos.innerHTML = "";
    sugestoesMedicamentos.innerHTML = "";
    medicamentosDisponiveis = [];

    if (!categoria) {
        respostaIA.textContent =
            "Assistente SUS: escolha uma categoria para visualizar sugestões de medicamentos.";

        return;
    }

    const dados = categoriasMedicamentos[categoria];

    if (!dados) {
        return;
    }

    respostaIA.innerHTML = "";

    const titulo = document.createElement("strong");
    titulo.textContent = "Assistente SUS: ";

    const descricao = document.createElement("span");
    descricao.textContent = dados.descricao;

    respostaIA.appendChild(titulo);
    respostaIA.appendChild(descricao);

    medicamentosDisponiveis = dados.medicamentos;

    dados.medicamentos.forEach(medicamento => {

        const card = document.createElement("div");
        card.className = "card-medicamento";

        const nome = document.createElement("h3");
        nome.textContent = medicamento;

        const descricaoMedicamento = document.createElement("p");
        descricaoMedicamento.textContent =
            "Exemplo de medicamento relacionado à categoria " + dados.nome + ".";

        const botao = document.createElement("button");
        botao.type = "button";
        botao.textContent = "Selecionar medicamento";
        botao.className = "botao-solicitar";

        botao.addEventListener("click", function() {

            medicamentoInput.value = medicamento;

            document.getElementById("form-medicamento").scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

            medicamentoInput.focus();

        });

        card.appendChild(nome);
        card.appendChild(descricaoMedicamento);
        card.appendChild(botao);

        listaMedicamentos.appendChild(card);

        const opcao = document.createElement("option");
        opcao.value = medicamento;

        sugestoesMedicamentos.appendChild(opcao);

    });
}

categoriaSelect.addEventListener("change", function() {
    mostrarMedicamentos(this.value);
});

function salvarSolicitacoes() {

    localStorage.setItem(
        "solicitacoesMedicamentos",
        JSON.stringify(solicitacoes)
    );

}

function mostrarSolicitacoes() {

    listaSolicitacoes.innerHTML = "";

    if (solicitacoes.length === 0) {

        const mensagem = document.createElement("p");
        mensagem.textContent = "Nenhuma solicitação registrada.";

        listaSolicitacoes.appendChild(mensagem);

        return;
    }

    solicitacoes.forEach(solicitacao => {

        const card = document.createElement("div");
        card.className = "card-solicitacao";

        const nome = document.createElement("h3");
        nome.textContent = solicitacao.medicamento;

        const paciente = document.createElement("p");
        paciente.textContent = "Paciente: " + solicitacao.nome;

        const quantidade = document.createElement("p");
        quantidade.textContent =
            "Quantidade: " + solicitacao.quantidade + " embalagem(ns)";

        const unidade = document.createElement("p");
        unidade.textContent = "Unidade: " + solicitacao.unidade;

        const receita = document.createElement("p");
        receita.textContent = solicitacao.receita
            ? "Receita informada: Sim"
            : "Receita informada: Não";

        const data = document.createElement("p");
        data.textContent = "Data: " + solicitacao.data;

        const status = document.createElement("p");
        status.textContent = "Status: Solicitação registrada localmente";

        const excluir = document.createElement("button");
        excluir.type = "button";
        excluir.textContent = "Excluir solicitação";
        excluir.className = "botao-solicitar";

        excluir.addEventListener("click", function() {

            solicitacoes = solicitacoes.filter(item => {
                return item.id !== solicitacao.id;
            });

            salvarSolicitacoes();
            mostrarSolicitacoes();

        });

        card.appendChild(nome);
        card.appendChild(paciente);
        card.appendChild(quantidade);
        card.appendChild(unidade);
        card.appendChild(receita);
        card.appendChild(data);
        card.appendChild(status);
        card.appendChild(excluir);

        listaSolicitacoes.appendChild(card);

    });

}

formMedicamento.addEventListener("submit", function(event) {

    event.preventDefault();

    const nome = document.getElementById("nome-paciente").value.trim();
    const medicamento = medicamentoInput.value.trim();

    const quantidade = document.getElementById("quantidade-medicamento").value;
    const unidade = unidadeInput.value.trim();

    const observacao = document.getElementById("observacao-medicamento").value.trim();

    const receita = document.getElementById("confirmacao-receita").checked;

    if (!nome || !medicamento || !unidade || Number(quantidade) < 1) {

        mensagemMedicamento.textContent =
            "Preencha todos os campos obrigatórios.";

        return;
    }

    const novaSolicitacao = {

        id: Date.now(),

        nome: nome,

        medicamento: medicamento,

        quantidade: quantidade,

        unidade: unidade,

        observacao: observacao,

        receita: receita,

        data: new Date().toLocaleDateString("pt-BR")

    };

    solicitacoes.push(novaSolicitacao);

    salvarSolicitacoes();
    mostrarSolicitacoes();

    mensagemMedicamento.textContent =
        "Solicitação registrada neste navegador com sucesso!";

    formMedicamento.reset();

    categoriaSelect.value = "";
    mostrarMedicamentos("");

});


// LOCALIZAR UNIDADES DE SAÚDE

function calcularDistancia(lat1, lon1, lat2, lon2) {

    const raioTerra = 6371;

    const diferencaLat = (lat2 - lat1) * Math.PI / 180;
    const diferencaLon = (lon2 - lon1) * Math.PI / 180;

    const a =
        Math.sin(diferencaLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) *
        Math.cos(lat2 * Math.PI / 180) *
        Math.sin(diferencaLon / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return raioTerra * c;

}

function obterNomeUnidade(tags) {

    if (tags.name) {
        return tags.name;
    }

    if (tags.amenity === "pharmacy") {
        return "Farmácia";
    }

    if (tags.amenity === "hospital") {
        return "Hospital";
    }

    if (tags.amenity === "clinic") {
        return "Clínica de saúde";
    }

    return "Unidade de saúde";

}

function obterTipoUnidade(tags) {

    if (tags.amenity === "pharmacy" || tags.healthcare === "pharmacy") {
        return "Farmácia";
    }

    if (tags.amenity === "hospital") {
        return "Hospital";
    }

    if (tags.amenity === "clinic" || tags.healthcare === "clinic") {
        return "Clínica";
    }

    return "Unidade de saúde";

}

async function buscarUnidades(lat, lon) {

    statusLocalizacao.textContent =
        "Procurando farmácias e unidades de saúde próximas...";

    listaUnidades.innerHTML = "";

    const consulta = `
        [out:json][timeout:25];
        (
            node["amenity"="pharmacy"](around:7000,${lat},${lon});
            way["amenity"="pharmacy"](around:7000,${lat},${lon});
            relation["amenity"="pharmacy"](around:7000,${lat},${lon});

            node["healthcare"="pharmacy"](around:7000,${lat},${lon});
            way["healthcare"="pharmacy"](around:7000,${lat},${lon});

            node["amenity"="clinic"](around:7000,${lat},${lon});
            way["amenity"="clinic"](around:7000,${lat},${lon});

            node["amenity"="hospital"](around:7000,${lat},${lon});
            way["amenity"="hospital"](around:7000,${lat},${lon});

            node["healthcare"="centre"](around:7000,${lat},${lon});
            way["healthcare"="centre"](around:7000,${lat},${lon});
        );

        out center tags;
    `;

    const servidores = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter"
    ];

    let dados = null;

    for (const servidor of servidores) {

        try {

            const resposta = await fetch(servidor, {
                method: "POST",
                body: "data=" + encodeURIComponent(consulta)
            });

            if (!resposta.ok) {
                continue;
            }

            dados = await resposta.json();
            break;

        } catch (erro) {

            console.log("Falha ao consultar servidor:", erro);

        }

    }

    if (!dados) {

        statusLocalizacao.textContent =
            "Não foi possível consultar as unidades agora. Tente novamente.";

        return;

    }

    const unidades = dados.elements.map(elemento => {

        const latitude = elemento.lat ?? elemento.center?.lat;
        const longitude = elemento.lon ?? elemento.center?.lon;

        if (latitude === undefined || longitude === undefined) {
            return null;
        }

        const distancia = calcularDistancia(
            lat,
            lon,
            latitude,
            longitude
        );

        return {

            nome: obterNomeUnidade(elemento.tags || {}),

            tipo: obterTipoUnidade(elemento.tags || {}),

            latitude: latitude,

            longitude: longitude,

            distancia: distancia,

            endereco: [
                elemento.tags?.["addr:street"],
                elemento.tags?.["addr:housenumber"],
                elemento.tags?.["addr:suburb"]
            ].filter(Boolean).join(", ")

        };

    }).filter(Boolean);

    unidades.sort((a, b) => a.distancia - b.distancia);

    if (unidades.length === 0) {

        statusLocalizacao.textContent =
            "Nenhuma unidade foi encontrada nos dados disponíveis próximos à sua localização.";

        return;

    }

    statusLocalizacao.textContent =
        "Encontramos " + unidades.length + " locais próximos. Confira as opções:";

    unidades.slice(0, 8).forEach(unidade => {

        const card = document.createElement("div");
        card.className = "card-solicitacao";

        const nome = document.createElement("h3");
        nome.textContent = unidade.nome;

        const tipo = document.createElement("p");
        tipo.textContent = unidade.tipo;

        const distancia = document.createElement("p");
        distancia.textContent =
            "Distância aproximada: " +
            unidade.distancia.toFixed(2).replace(".", ",") +
            " km";

        card.appendChild(nome);
        card.appendChild(tipo);
        card.appendChild(distancia);

        if (unidade.endereco) {

            const endereco = document.createElement("p");
            endereco.textContent = unidade.endereco;

            card.appendChild(endereco);

        }

        const selecionar = document.createElement("button");
        selecionar.type = "button";
        selecionar.className = "botao-solicitar";
        selecionar.textContent = "Selecionar esta unidade";

        selecionar.addEventListener("click", function() {

            unidadeInput.value = unidade.nome;

            statusLocalizacao.textContent =
                "Unidade selecionada. Confirme diretamente com o estabelecimento se ele fornece o medicamento desejado.";

        });

        const mapa = document.createElement("a");

        mapa.href =
            "https://www.openstreetmap.org/?mlat=" +
            unidade.latitude +
            "&mlon=" +
            unidade.longitude +
            "#map=17/" +
            unidade.latitude +
            "/" +
            unidade.longitude;

        mapa.target = "_blank";
        mapa.rel = "noopener noreferrer";
        mapa.textContent = "Ver localização no mapa";

        card.appendChild(selecionar);
        card.appendChild(mapa);

        listaUnidades.appendChild(card);

    });

}

botaoBuscarUnidade.addEventListener("click", function() {

    if (!navigator.geolocation) {

        statusLocalizacao.textContent =
            "Seu navegador não oferece suporte à localização.";

        return;

    }

    statusLocalizacao.textContent =
        "Aguardando autorização para acessar sua localização...";

    navigator.geolocation.getCurrentPosition(

        function(posicao) {

            const lat = posicao.coords.latitude;
            const lon = posicao.coords.longitude;

            buscarUnidades(lat, lon);

        },

        function(erro) {

            if (erro.code === 1) {

                statusLocalizacao.textContent =
                    "Você não autorizou o acesso à localização. Permita o acesso no navegador para encontrar unidades próximas.";

            } else if (erro.code === 2) {

                statusLocalizacao.textContent =
                    "Não foi possível identificar sua localização.";

            } else {

                statusLocalizacao.textContent =
                    "A localização demorou muito para responder. Tente novamente.";

            }

        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 60000
        }

    );

});

mostrarSolicitacoes();
