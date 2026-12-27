const META_CENTAVOS = 400000;
const CODIGO_PIX = "00020101021126950014BR.GOV.BCB.PIX2573pix-qr.mercadopago.com/instore/ol/v2/A5AZM9tsWVmVVqOYtOmq3QMIUYy2bM9BzcL35204000053039865802BR5904Deby6009SAO PAULO62080504mpis6304B995";
const URL_APPS_SCRIPT = "https://script.google.com/macros/s/AKfycbzhzUsu1kI-go2ZlW4ujJNEUJUNwMYREO2y0KxTdekX2QrwHRYbR2Egu95Q9RF_232z/exec";
const MESES = [
    "janeiro",
    "fevereiro",
    "marco",
    "abril",
    "maio",
    "junho",
    "julho"
];

const secaoPix = document.getElementById("pix");
if (CODIGO_PIX && secaoPix) {
    secaoPix.style.pointerEvents = "auto";
    secaoPix.style.opacity = "1";
}

const formatarMoeda = (centavos) =>
    new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL"
    }).format(centavos / 100);

async function carregarContribuicoes() {
    if (!URL_APPS_SCRIPT) {
        throw new Error("Configure a URL do Apps Script em main.js.");
    }

    return new Promise((resolve, reject) => {
        const callback = `receberContribuicoes${Date.now()}`;
        const script = document.createElement("script");
        const url = new URL(URL_APPS_SCRIPT);
        const timeout = window.setTimeout(() => finalizar(new Error("Tempo esgotado ao carregar a planilha.")), 10000);

        function finalizar(erro, dados) {
            window.clearTimeout(timeout);
            delete window[callback];
            script.remove();
            if (erro) {
                reject(erro);
            } else {
                resolve(dados);
            }
        }

        window[callback] = (dados) => finalizar(null, dados);
        url.searchParams.set("callback", callback);
        script.src = url.toString();
        script.onerror = () => finalizar(new Error("Não foi possível acessar a planilha."));
        document.head.append(script);
    });
}

function carregarInicio(contribuicoes) {
    const totais = Object.fromEntries(MESES.map((mes) => [mes, 0]));
    const total = contribuicoes.reduce((soma, item) => soma + item.valorCentavos, 0);

    contribuicoes.forEach((item) => {
        if (Object.prototype.hasOwnProperty.call(totais, item.mes)) {
            totais[item.mes] += item.valorCentavos;
        }
    });

    document.querySelector("#total-arrecadado").textContent = formatarMoeda(total);
    document.querySelector("#valor-restante").textContent = formatarMoeda(Math.max(META_CENTAVOS - total, 0));
    document.querySelector("#porcentagem").textContent = `${Math.floor(total / META_CENTAVOS * 100)}%`;
    document.querySelector("#barra-progresso").style.width = `${Math.min(total / META_CENTAVOS * 100, 100)}%`;
    document.querySelector("#total-mensal").textContent = formatarMoeda(total);

    MESES.forEach((mes) => {
        const linha = document.querySelector(`[data-month="${mes}"]`);
        linha.querySelector("[data-month-total]").textContent = formatarMoeda(totais[mes]);
        const detalhes = linha.nextElementSibling.querySelector("[data-month-list]");
        const contribuicoesDoMes = contribuicoes.filter((item) => item.mes === mes);
        if (contribuicoesDoMes.length === 0) {
            detalhes.textContent = "Nenhuma contribuição neste mês.";
            return;
        }

        const listaNomes = document.createElement("ul");
        contribuicoesDoMes.forEach((item) => {
            const registro = document.createElement("li");
            registro.textContent = `${formatarMoeda(item.valorCentavos)} — ${item.nome} — ${formatarData(item.data)}`;
            listaNomes.append(registro);
        });
        detalhes.replaceChildren(listaNomes);
    });

    const botaoDetalhes = document.querySelector("#mostrar-detalhes");
    botaoDetalhes.addEventListener("click", () => {
        const linhas = document.querySelectorAll("[data-month-details]");
        const mostrar = linhas[0].hidden;
        linhas.forEach((linha) => {
            linha.hidden = !mostrar;
        });
    });
}

function formatarData(data) {
    const dataISO = String(data).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (dataISO) {
        return `${dataISO[3]}/${dataISO[2]}/${dataISO[1]}`;
    }

    const dataConvertida = new Date(data);
    if (Number.isNaN(dataConvertida.getTime())) {
        return String(data);
    }

    return new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo"
    }).format(dataConvertida);
}

function carregarMovimentacoes(contribuicoes) {
    const corpo = document.querySelector("#lista-movimentacoes");
    const total = contribuicoes.reduce((soma, item) => soma + item.valorCentavos, 0);
    document.querySelector("#total-movimentacoes").textContent = formatarMoeda(total);

    if (contribuicoes.length === 0) {
        corpo.innerHTML = '<tr><td colspan="2">Nenhuma contribuição registrada.</td></tr>';
        return;
    }

    corpo.replaceChildren();
    [...contribuicoes].reverse().forEach((item) => {
        const linha = document.createElement("tr");
        const valor = document.createElement("td");
        const botao = document.createElement("button");
        const detalhes = document.createElement("tr");
        const detalhesCelula = document.createElement("td");

        valor.textContent = formatarMoeda(item.valorCentavos);
        botao.className = "botao-info";
        botao.type = "button";
        botao.title = "Mostrar nome e data";
        botao.innerHTML = '<i class="fa-solid fa-circle-info"></i>';
        detalhes.className = "detalhes-mes";
        detalhes.hidden = true;
        detalhesCelula.colSpan = 2;
        detalhesCelula.textContent = `${item.nome} — ${formatarData(item.data)}`;
        detalhes.append(detalhesCelula);
        linha.append(valor, document.createElement("td"));
        linha.lastElementChild.append(botao);
        botao.addEventListener("click", () => {
            detalhes.hidden = !detalhes.hidden;
        });
        corpo.append(linha, detalhes);
    });
}

function prepararFormulario() {
    const formulario = document.querySelector(".formulario");
    if (!formulario) {
        return;
    }

    const nomeSelect = document.querySelector("#nome");
    const outroNome = document.querySelector("#outro-nome");
    const dataInput = document.querySelector("#data");
    const mesSelect = document.querySelector("#mes");
    const dataAtual = new Date();
    dataInput.value = new Date(dataAtual.getTime() - dataAtual.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
    if (dataAtual.getMonth() < MESES.length) {
        mesSelect.value = MESES[dataAtual.getMonth()];
    }

    const iframe = document.createElement("iframe");
    iframe.name = "salvar-contribuicao";
    iframe.hidden = true;
    document.body.append(iframe);
    const botaoRegistro = formulario.querySelector('button[type="submit"]');
    const mensagemRegistro = document.querySelector("#mensagem-registro");
    const textoBotaoOriginal = botaoRegistro.innerHTML;
    let salvando = false;
    let bloqueioConcluido = false;
    let tempoLimiteEnvio;
    let tempoAviso;

    function mostrarAviso(texto, tipo) {
        window.clearTimeout(tempoAviso);
        mensagemRegistro.textContent = texto;
        mensagemRegistro.className = `mensagem mensagem-registro ${tipo} visivel`;
        tempoAviso = window.setTimeout(() => {
            mensagemRegistro.classList.remove("visivel");
        }, 4500);
    }

    function liberarBotaoSePronto() {
        if (!salvando && bloqueioConcluido) {
            botaoRegistro.disabled = false;
            botaoRegistro.innerHTML = textoBotaoOriginal;
        }
    }

    iframe.addEventListener("load", () => {
        if (!salvando) {
            return;
        }
        salvando = false;
        window.clearTimeout(tempoLimiteEnvio);
        mostrarAviso("Contribuição registrada com sucesso!", "sucesso");
        formulario.reset();
        const agora = new Date();
        dataInput.value = new Date(agora.getTime() - agora.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 10);
        outroNome.hidden = true;
        outroNome.required = false;
        if (new Date().getMonth() < MESES.length) {
            mesSelect.value = MESES[new Date().getMonth()];
        }
        liberarBotaoSePronto();
    });

    formulario.action = URL_APPS_SCRIPT || "#";
    formulario.method = "post";
    formulario.target = iframe.name;
    formulario.addEventListener("submit", (evento) => {
        if (!URL_APPS_SCRIPT) {
            evento.preventDefault();
            mostrarAviso("Configure a URL do Apps Script antes de registrar.", "erro");
            return;
        }

        if (salvando || botaoRegistro.disabled) {
            evento.preventDefault();
            return;
        }

        salvando = true;
        bloqueioConcluido = false;
        botaoRegistro.disabled = true;
        botaoRegistro.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Enviando...';
        mostrarAviso("Enviando contribuição...", "enviando");

        window.setTimeout(() => {
            bloqueioConcluido = true;
            liberarBotaoSePronto();
        }, 3500);

        tempoLimiteEnvio = window.setTimeout(() => {
            if (!salvando) {
                return;
            }
            salvando = false;
            mostrarAviso("Não foi possível confirmar o envio. Confira o histórico antes de tentar novamente.", "erro");
            liberarBotaoSePronto();
        }, 20000);
    });

    nomeSelect.addEventListener("change", () => {
        outroNome.hidden = nomeSelect.value !== "outro";
        outroNome.required = !outroNome.hidden;
    });

    dataInput.addEventListener("change", () => {
        const indiceMes = Number(dataInput.value.slice(5, 7)) - 1;
        if (indiceMes >= 0 && indiceMes < MESES.length) {
            mesSelect.value = MESES[indiceMes];
        }
    });

}

function prepararPix() {
    const codigo = document.querySelector("#codigo-pix");
    if (!codigo) {
        return;
    }

    const configurado = CODIGO_PIX.trim().length > 0;
    const botaoCopiar = document.querySelector("#copiar-pix");
    const qrCode = document.querySelector("#qrcode");

    if (configurado) {
        codigo.value = CODIGO_PIX;
        botaoCopiar.disabled = false;
        document.querySelector("#mensagem-qrcode").textContent = "";
        new QRCode(qrCode, { text: CODIGO_PIX, width: 190, height: 190 });
    }

    document.querySelectorAll('input[name="opcao-pix"]').forEach((opcao) => {
        opcao.addEventListener("change", () => {
            const usarQrCode = opcao.value === "qrcode" && opcao.checked;
            document.querySelector("#pix-qrcode").hidden = !usarQrCode;
            document.querySelector("#pix-codigo").hidden = usarQrCode;
        });
    });

    botaoCopiar.addEventListener("click", async () => {
        await navigator.clipboard.writeText(CODIGO_PIX);
        document.querySelector("#mensagem-copia").textContent = "Código PIX copiado.";
    });
}

const paginaInicio = document.querySelector("#total-arrecadado");
const paginaMovimentacoes = document.querySelector("#lista-movimentacoes");

if (paginaInicio || paginaMovimentacoes) {
    carregarContribuicoes()
        .then((contribuicoes) => {
            if (paginaInicio) {
                carregarInicio(contribuicoes);
            }
            if (paginaMovimentacoes) {
                carregarMovimentacoes(contribuicoes);
            }
        })
        .catch((erro) => {
            console.error(erro);
            const mensagem = document.querySelector("#mensagem-inicio, #mensagem-movimentacoes");
            if (mensagem) {
                mensagem.textContent = URL_APPS_SCRIPT
                    ? "Não foi possível carregar as contribuições da planilha."
                    : "Configure a URL do Apps Script em main.js para carregar as contribuições.";
            }
        });
}

prepararFormulario();
prepararPix();
