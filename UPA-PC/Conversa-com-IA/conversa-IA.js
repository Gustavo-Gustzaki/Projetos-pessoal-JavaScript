
const formulario = document.getElementById("form-chat");
const campoMensagem = document.getElementById("campo-mensagem");
const mensagens = document.getElementById("mensagens");
const botaoLimpar = document.getElementById("botao-limpar");
const botaoEnviar = document.getElementById("botao-enviar");
const botoesSugestoes = document.querySelectorAll(".sugestao");

let historico = [];

function adicionarMensagem(texto, tipo, classificacao = null) {

    const mensagem = document.createElement("div");
    mensagem.classList.add("mensagem");

    const avatar = document.createElement("div");
    avatar.classList.add("avatar-mensagem");

    const conteudo = document.createElement("div");
    conteudo.classList.add("conteudo-mensagem");

    const nome = document.createElement("span");
    nome.classList.add("nome-mensagem");

    const textoMensagem = document.createElement("div");
    textoMensagem.classList.add("texto-mensagem");

    if (tipo === "usuario") {

        mensagem.classList.add("mensagem-usuario");
        avatar.textContent = "♙";
        nome.textContent = "Você";

    } else {

        mensagem.classList.add("mensagem-ia");
        avatar.textContent = "✦";
        nome.textContent = "Assistente SUS";

    }

    textoMensagem.textContent = texto;

    conteudo.appendChild(nome);
    conteudo.appendChild(textoMensagem);

    if (classificacao) {

        const alerta = document.createElement("div");
        alerta.classList.add("classificacao");

        const titulo = document.createElement("strong");

        const explicacao = document.createElement("p");

        if (classificacao.nivel === "emergencia") {

            alerta.classList.add("classificacao-emergencia");
            titulo.textContent = "⚠️ Emergência";

            explicacao.textContent =
                classificacao.motivo ||
                "Procure atendimento imediatamente.";

        } else if (classificacao.nivel === "urgencia") {

            alerta.classList.add("classificacao-urgencia");
            titulo.textContent = "Atenção: atendimento urgente";

            explicacao.textContent =
                classificacao.motivo ||
                "Procure avaliação presencial o mais rápido possível.";

        } else if (classificacao.nivel === "avaliacao_ubs") {

            alerta.classList.add("classificacao-avaliacao");
            titulo.textContent = "Avaliação de saúde";

            explicacao.textContent =
                classificacao.motivo ||
                "Procure uma unidade de saúde.";

        } else {

            alerta.classList.add("classificacao-orientacao");
            titulo.textContent = "Orientação inicial";

            explicacao.textContent =
                classificacao.motivo ||
                "Continue acompanhando os sintomas.";

        }

        alerta.appendChild(titulo);
        alerta.appendChild(explicacao);

        if (classificacao.ligar_192) {

            const botaoSamu = document.createElement("a");

            botaoSamu.href = "tel:192";
            botaoSamu.classList.add("botao-samu");
            botaoSamu.textContent = "☎ Ligar para o SAMU – 192";

            const observacao = document.createElement("p");

            observacao.classList.add("orientacao-emergencia");

            observacao.textContent =
                "Não dirija sozinho. Peça ajuda a alguém próximo enquanto aguarda atendimento.";

            alerta.appendChild(botaoSamu);
            alerta.appendChild(observacao);

        }

        conteudo.appendChild(alerta);

    }

    mensagem.appendChild(avatar);
    mensagem.appendChild(conteudo);

    mensagens.appendChild(mensagem);

    mensagens.scrollTop = mensagens.scrollHeight;

}

async function enviarMensagem(texto) {

    const pergunta = texto.trim();

    if (!pergunta || botaoEnviar.disabled) {
        return;
    }

    adicionarMensagem(pergunta, "usuario");

    historico.push({
        role: "user",
        content: pergunta
    });

    campoMensagem.value = "";
    campoMensagem.disabled = true;
    botaoEnviar.disabled = true;

    const digitando = document.createElement("p");

    digitando.classList.add("mensagem-digitando");
    digitando.textContent = "Assistente SUS está analisando seu relato...";

    mensagens.appendChild(digitando);

    mensagens.scrollTop = mensagens.scrollHeight;

    try {

        const resposta = await fetch("/api/chat", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                mensagens: historico.slice(-20)
            })

        });

        const resultado = await resposta.json();

        if (!resposta.ok) {
            throw new Error(resultado.erro || "Erro na comunicação.");
        }

        historico.push({
            role: "assistant",
            content: JSON.stringify(resultado)
        });

        adicionarMensagem(
            resultado.resposta,
            "ia",
            resultado
        );

    } catch (erro) {

        adicionarMensagem(
            "Não consegui acessar o assistente neste momento.\n\nVerifique se o servidor está funcionando e tente novamente. Se estiver apresentando sintomas preocupantes, não espere pela resposta do sistema: procure atendimento médico.",
            "ia"
        );

        console.error(erro);

    } finally {

        digitando.remove();

        campoMensagem.disabled = false;
        botaoEnviar.disabled = false;

        campoMensagem.focus();

    }

}

formulario.addEventListener("submit", function(event) {

    event.preventDefault();

    enviarMensagem(campoMensagem.value);

});

botoesSugestoes.forEach(function(botao) {

    botao.addEventListener("click", function() {

        enviarMensagem(botao.dataset.pergunta);

    });

});

botaoLimpar.addEventListener("click", function() {

    historico = [];

    mensagens.innerHTML = "";

    adicionarMensagem(
        "Olá! Sou o assistente de saúde do SUS Inteligente.\n\nConte o que está sentindo. Vou fazer perguntas para compreender melhor os sintomas e oferecer orientações iniciais.",
        "ia"
    );

    campoMensagem.disabled = false;
    botaoEnviar.disabled = false;

    campoMensagem.focus();

});

campoMensagem.addEventListener("keydown", function(event) {

    if (event.key === "Enter" && !event.shiftKey) {

        event.preventDefault();

        formulario.requestSubmit();

    }

});
