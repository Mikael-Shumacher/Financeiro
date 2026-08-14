/* ==========================================================
   MEU FINANCEIRO — app.js
   Lógica completa do app (dados em localStorage)
========================================================== */

/* ---------------------------------------------------------
   1. ESTADO / PERSISTÊNCIA
--------------------------------------------------------- */
const STORAGE_KEY = "financeiroApp";

let dados = {
    contas: [],
    entradas: [],
    saidas: [],
    tema: "auto"
};

let graficoFinanceiroChart = null;
let graficoCategoriasChart = null;

function carregarDados() {
    try {
        const salvo = localStorage.getItem(STORAGE_KEY);
        if (salvo) {
            const parsed = JSON.parse(salvo);
            dados = {
                contas: parsed.contas || [],
                entradas: parsed.entradas || [],
                saidas: parsed.saidas || [],
                tema: parsed.tema || "auto"
            };
        }
    } catch (e) {
        console.error("Erro ao carregar dados salvos:", e);
    }
}

function salvarDados() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dados));
}

function gerarId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---------------------------------------------------------
   2. HELPERS DE FORMATAÇÃO E DATA
--------------------------------------------------------- */
function formatarMoeda(valor) {
    const numero = Number(valor) || 0;
    return numero.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarData(iso) {
    if (!iso) return "-";
    const [ano, mes, dia] = iso.split("-");
    return `${dia}/${mes}/${ano}`;
}

function hojeISO() {
    return new Date().toISOString().slice(0, 10);
}

function mesAtualStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function mesStrDe(iso) {
    return iso ? iso.slice(0, 7) : "";
}

function nomeMesAtual() {
    const d = new Date();
    const nome = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return nome.charAt(0).toUpperCase() + nome.slice(1);
}

function diasNoMes(ano, mesIndex) {
    return new Date(ano, mesIndex + 1, 0).getDate();
}

// Retorna a data de vencimento (Date) de uma conta para um mês "YYYY-MM"
function dataVencimentoMes(conta, mesStr) {
    const [ano, mes] = mesStr.split("-").map(Number);
    const ultimoDia = diasNoMes(ano, mes - 1);
    const dia = Math.min(Number(conta.dia), ultimoDia);
    return new Date(ano, mes - 1, dia);
}

function inicioHoje() {
    const h = new Date();
    h.setHours(0, 0, 0, 0);
    return h;
}

/* ---------------------------------------------------------
   3. STATUS / CÁLCULOS DE CONTAS
--------------------------------------------------------- */
function statusConta(conta) {
    const mesAtual = mesAtualStr();

    if (conta.recorrente) {
        const pagamento = conta.pagamentos.find(p => p.mes === mesAtual);
        if (pagamento && pagamento.pago) return "pago";
    } else {
        const jaPagou = conta.pagamentos.some(p => p.pago);
        if (jaPagou) return "pago";
    }

    const vencimento = dataVencimentoMes(conta, mesAtual);
    if (vencimento.getTime() < inicioHoje().getTime()) return "vencido";
    return "pendente";
}

function venceHoje(conta) {
    if (statusConta(conta) === "pago") return false;
    const vencimento = dataVencimentoMes(conta, mesAtualStr());
    return vencimento.getTime() === inicioHoje().getTime();
}

function totalPagamentosConta(conta) {
    return conta.pagamentos.filter(p => p.pago).length * Number(conta.valor);
}

/* ---------------------------------------------------------
   4. TOTAIS GERAIS
--------------------------------------------------------- */
function somaLista(lista) {
    return lista.reduce((soma, item) => soma + Number(item.valor || 0), 0);
}

function totalEntradasGeral() {
    return somaLista(dados.entradas);
}

function totalContasPagasGeral() {
    return dados.contas.reduce((soma, c) => soma + totalPagamentosConta(c), 0);
}

function totalSaidasGeral() {
    return somaLista(dados.saidas) + totalContasPagasGeral();
}

function saldoAtual() {
    return totalEntradasGeral() - totalSaidasGeral();
}

function totalEntradasMes() {
    const mes = mesAtualStr();
    return somaLista(dados.entradas.filter(e => mesStrDe(e.data) === mes));
}

function totalSaidasMes() {
    const mes = mesAtualStr();
    const avulsas = somaLista(dados.saidas.filter(s => mesStrDe(s.data) === mes));
    const contasPagasMes = dados.contas.reduce((soma, c) => {
        const pagto = c.pagamentos.find(p => p.mes === mes && p.pago);
        return pagto ? soma + Number(c.valor) : soma;
    }, 0);
    return avulsas + contasPagasMes;
}

/* ---------------------------------------------------------
   5. BADGES / CATEGORIAS
--------------------------------------------------------- */
const MAPA_BADGE = {
    Casa: "badgeCasa",
    Internet: "badgeInternet",
    Energia: "badgeEnergia",
    Transporte: "badgeTransporte",
    Lazer: "badgeLazer",
    Outros: "badgeOutros"
};

function classeBadge(categoria) {
    return `badge ${MAPA_BADGE[categoria] || "badgeOutros"}`;
}

/* ---------------------------------------------------------
   6. TOAST / LOADING
--------------------------------------------------------- */
let toastTimeout = null;

function mostrarToast(mensagem, tipo = "success") {
    const toast = document.getElementById("toast");
    if (!toast) return;

    const classes = { success: "toastSuccess", error: "toastError", warning: "toastWarning" };
    toast.className = classes[tipo] || "toastSuccess";
    toast.textContent = mensagem;

    requestAnimationFrame(() => toast.classList.add("show"));

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.remove("show");
    }, 3200);
}

function mostrarLoading() {
    const loading = document.getElementById("loading");
    if (loading) loading.classList.add("show");
}

function esconderLoading() {
    const loading = document.getElementById("loading");
    if (loading) loading.classList.remove("show");
}

/* ---------------------------------------------------------
   7. TEMA (claro / escuro / automático)
--------------------------------------------------------- */
function aplicarTema() {
    const modo = dados.tema || "auto";
    let escuro;

    if (modo === "auto") {
        escuro = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    } else {
        escuro = modo === "dark";
    }

    document.body.classList.toggle("dark", escuro);

    const icone = document.querySelector("#toggleTheme i");
    if (icone) {
        icone.classList.toggle("fa-moon", !escuro);
        icone.classList.toggle("fa-sun", escuro);
    }

    const selectTema = document.getElementById("temaSistema");
    if (selectTema && selectTema.value !== modo) selectTema.value = modo;

    atualizarCoresGraficos();
}

function configurarTema() {
    const btnTema = document.getElementById("toggleTheme");
    if (btnTema) {
        btnTema.addEventListener("click", () => {
            const escuroAtual = document.body.classList.contains("dark");
            dados.tema = escuroAtual ? "light" : "dark";
            salvarDados();
            aplicarTema();
        });
    }

    const selectTema = document.getElementById("temaSistema");
    if (selectTema) {
        selectTema.value = dados.tema;
        selectTema.addEventListener("change", () => {
            dados.tema = selectTema.value;
            salvarDados();
            aplicarTema();
        });
    }

    if (window.matchMedia) {
        window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
            if (dados.tema === "auto") aplicarTema();
        });
    }
}

/* ---------------------------------------------------------
   8. NAVEGAÇÃO ENTRE PÁGINAS / SIDEBAR
--------------------------------------------------------- */
function irParaPagina(pagina) {
    document.querySelectorAll(".page").forEach(sec => {
        sec.classList.toggle("active", sec.id === pagina);
    });

    document.querySelectorAll(".menu").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.page === pagina);
    });

    fecharSidebarMobile();

    if (pagina === "relatorios") renderizarGraficoCategorias();
    if (pagina === "dashboard") renderizarGraficoFinanceiro();
}

function configurarNavegacao() {
    document.querySelectorAll(".menu[data-page]").forEach(btn => {
        btn.addEventListener("click", () => irParaPagina(btn.dataset.page));
    });
}

function abrirSidebarMobile() {
    document.getElementById("sidebar")?.classList.add("open");
    document.getElementById("overlay")?.classList.add("show");
}

function fecharSidebarMobile() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("overlay")?.classList.remove("show");
}

function configurarSidebar() {
    document.getElementById("btnMenu")?.addEventListener("click", () => {
        const sidebar = document.getElementById("sidebar");
        if (sidebar?.classList.contains("open")) {
            fecharSidebarMobile();
        } else {
            abrirSidebarMobile();
        }
    });

    document.getElementById("overlay")?.addEventListener("click", fecharSidebarMobile);
}

/* ---------------------------------------------------------
   9. RENDER — DASHBOARD
--------------------------------------------------------- */
function renderizarDashboard() {
    const mesEl = document.getElementById("mesAtual");
    if (mesEl) mesEl.textContent = nomeMesAtual();

    const saldo = saldoAtual();

    setTexto("saldoTopo", formatarMoeda(saldo));
    setTexto("saldo", formatarMoeda(saldo));
    setTexto("totalEntradas", formatarMoeda(totalEntradasMes()));
    setTexto("totalSaidas", formatarMoeda(totalSaidasMes()));

    let pendentes = 0, pagas = 0, vencidas = 0, hoje = 0, somaPendVenc = 0;

    dados.contas.forEach(conta => {
        const status = statusConta(conta);
        if (status === "pendente") { pendentes++; somaPendVenc += Number(conta.valor); }
        if (status === "vencido") { vencidas++; somaPendVenc += Number(conta.valor); }
        if (status === "pago") pagas++;
        if (venceHoje(conta)) hoje++;
    });

    setTexto("saldoPrevisto", formatarMoeda(saldo - somaPendVenc));
    setTexto("pendentes", pendentes);
    setTexto("pagas", pagas);
    setTexto("vencidas", vencidas);
    setTexto("hoje", hoje);

    renderizarProximasContas();
    renderizarProximosVencimentos();
    renderizarUltimasMovimentacoes();
    renderizarGraficoFinanceiro();
}

function setTexto(id, valor) {
    const el = document.getElementById(id);
    if (el) el.textContent = valor;
}

function contasOrdenadasPorVencimento() {
    const mes = mesAtualStr();
    return dados.contas
        .filter(c => statusConta(c) !== "pago")
        .map(c => ({ conta: c, data: dataVencimentoMes(c, mes) }))
        .sort((a, b) => a.data - b.data);
}

function itemContaHTML(conta) {
    const status = statusConta(conta);
    return `
        <div class="itemConta">
            <div>
                <strong>${escapeHTML(conta.nome)}</strong>
                <small>${escapeHTML(conta.categoria)} · Vence dia ${conta.dia}</small>
            </div>
            <div style="text-align:right">
                <div class="valorConta">${formatarMoeda(conta.valor)}</div>
                <span class="status ${status}">${rotuloStatus(status)}</span>
            </div>
        </div>`;
}

function rotuloStatus(status) {
    return { pago: "Pago", pendente: "Pendente", vencido: "Vencido" }[status] || status;
}

function renderizarProximasContas() {
    const container = document.getElementById("proximasContas");
    if (!container) return;

    const itens = contasOrdenadasPorVencimento().slice(0, 3);
    container.innerHTML = itens.length
        ? itens.map(i => itemContaHTML(i.conta)).join("")
        : `<div class="empty">Nenhuma conta pendente.</div>`;
}

function renderizarProximosVencimentos() {
    const container = document.getElementById("proximosVencimentos");
    if (!container) return;

    const itens = contasOrdenadasPorVencimento().slice(0, 6);
    container.innerHTML = itens.length
        ? itens.map(i => itemContaHTML(i.conta)).join("")
        : `<div class="empty">Nenhuma conta cadastrada.</div>`;
}

function renderizarUltimasMovimentacoes() {
    const container = document.getElementById("ultimasMovimentacoes");
    if (!container) return;

    const movimentos = [];

    dados.entradas.forEach(e => movimentos.push({
        tipo: "entrada", descricao: e.descricao, valor: e.valor, data: e.data
    }));

    dados.saidas.forEach(s => movimentos.push({
        tipo: "saida", descricao: s.descricao, valor: s.valor, data: s.data
    }));

    dados.contas.forEach(c => {
        c.pagamentos.filter(p => p.pago).forEach(p => movimentos.push({
            tipo: "saida", descricao: `Conta: ${c.nome}`, valor: c.valor, data: p.dataPagamento
        }));
    });

    movimentos.sort((a, b) => new Date(b.data) - new Date(a.data));
    const recentes = movimentos.slice(0, 6);

    container.innerHTML = recentes.length
        ? recentes.map(m => `
            <div class="movimento">
                <div>
                    <strong>${escapeHTML(m.descricao)}</strong>
                    <br><small>${formatarData(m.data)}</small>
                </div>
                <span class="${m.tipo === "entrada" ? "positivo" : "negativo"}">
                    ${m.tipo === "entrada" ? "+" : "-"} ${formatarMoeda(m.valor)}
                </span>
            </div>`).join("")
        : `<div class="empty">Nenhuma movimentação.</div>`;
}

/* ---------------------------------------------------------
   10. GRÁFICOS (Chart.js)
--------------------------------------------------------- */
function ultimosNMeses(n) {
    const meses = [];
    const d = new Date();
    d.setDate(1);
    for (let i = n - 1; i >= 0; i--) {
        const dt = new Date(d.getFullYear(), d.getMonth() - i, 1);
        meses.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
    }
    return meses;
}

function rotuloMesCurto(mesStr) {
    const [ano, mes] = mesStr.split("-").map(Number);
    const dt = new Date(ano, mes - 1, 1);
    const rotulo = dt.toLocaleDateString("pt-BR", { month: "short" });
    return rotulo.replace(".", "").replace(/^\w/, c => c.toUpperCase());
}

function coresDoTema() {
    const escuro = document.body.classList.contains("dark");
    return {
        grid: escuro ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.06)",
        texto: escuro ? "#CBD5E1" : "#475569"
    };
}

function atualizarCoresGraficos() {
    renderizarGraficoFinanceiro();
    const relatoriosAtiva = document.getElementById("relatorios")?.classList.contains("active");
    if (relatoriosAtiva) renderizarGraficoCategorias();
}

function renderizarGraficoFinanceiro() {
    const canvas = document.getElementById("graficoFinanceiro");
    if (!canvas || typeof Chart === "undefined") return;

    const meses = ultimosNMeses(6);
    const entradasPorMes = meses.map(m => somaLista(dados.entradas.filter(e => mesStrDe(e.data) === m)));
    const saidasPorMes = meses.map(m => {
        const avulsas = somaLista(dados.saidas.filter(s => mesStrDe(s.data) === m));
        const contas = dados.contas.reduce((soma, c) => {
            const p = c.pagamentos.find(p => p.mes === m && p.pago);
            return p ? soma + Number(c.valor) : soma;
        }, 0);
        return avulsas + contas;
    });

    const { grid, texto } = coresDoTema();

    if (graficoFinanceiroChart) graficoFinanceiroChart.destroy();
    graficoFinanceiroChart = new Chart(canvas, {
        type: "line",
        data: {
            labels: meses.map(rotuloMesCurto),
            datasets: [
                {
                    label: "Entradas",
                    data: entradasPorMes,
                    borderColor: "#22C55E",
                    backgroundColor: "rgba(34,197,94,.15)",
                    tension: 0.35,
                    fill: true
                },
                {
                    label: "Saídas",
                    data: saidasPorMes,
                    borderColor: "#EF4444",
                    backgroundColor: "rgba(239,68,68,.15)",
                    tension: 0.35,
                    fill: true
                }
            ]
        },
        options: {
            responsive: true,
            plugins: { legend: { labels: { color: texto } } },
            scales: {
                x: { ticks: { color: texto }, grid: { color: grid } },
                y: { ticks: { color: texto }, grid: { color: grid } }
            }
        }
    });
}

function renderizarGraficoCategorias() {
    const canvas = document.getElementById("graficoCategorias");
    if (!canvas || typeof Chart === "undefined") return;

    const totais = {};

    dados.saidas.forEach(s => {
        totais[s.categoria] = (totais[s.categoria] || 0) + Number(s.valor);
    });

    dados.contas.forEach(c => {
        const pago = totalPagamentosConta(c);
        if (pago > 0) totais[c.categoria] = (totais[c.categoria] || 0) + pago;
    });

    const categorias = Object.keys(totais);
    const valores = categorias.map(c => totais[c]);
    const cores = ["#7C3AED", "#EF4444", "#F59E0B", "#22C55E", "#3B82F6", "#EC4899", "#14B8A6", "#F97316", "#8B5CF6", "#84CC16"];

    const { texto } = coresDoTema();

    if (graficoCategoriasChart) graficoCategoriasChart.destroy();

    if (!categorias.length) return;

    graficoCategoriasChart = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: categorias,
            datasets: [{ data: valores, backgroundColor: cores }]
        },
        options: {
            responsive: true,
            plugins: { legend: { position: "bottom", labels: { color: texto } } }
        }
    });
}

/* ---------------------------------------------------------
   11. CONTAS — CRUD + RENDER
--------------------------------------------------------- */
function popularSelectVencimento(select, valorSelecionado) {
    if (!select) return;
    select.innerHTML = "";
    for (let dia = 1; dia <= 31; dia++) {
        const opt = document.createElement("option");
        opt.value = dia;
        opt.textContent = `Dia ${dia}`;
        select.appendChild(opt);
    }
    if (valorSelecionado) select.value = valorSelecionado;
}

function configurarFormConta() {
    const form = document.getElementById("formConta");
    if (!form) return;

    popularSelectVencimento(document.getElementById("vencimentoConta"));

    form.addEventListener("submit", (ev) => {
        ev.preventDefault();

        const nome = document.getElementById("nomeConta").value.trim();
        const valor = parseFloat(document.getElementById("valorConta").value);
        const dia = parseInt(document.getElementById("vencimentoConta").value, 10);
        const categoria = document.getElementById("categoriaConta").value;
        const recorrente = document.getElementById("recorrenteConta").value === "true";

        if (!nome || isNaN(valor) || valor <= 0) {
            mostrarToast("Preencha os dados da conta corretamente.", "error");
            return;
        }

        dados.contas.push({
            id: gerarId(),
            nome, valor, dia, categoria, recorrente,
            pagamentos: []
        });

        salvarDados();
        form.reset();
        popularSelectVencimento(document.getElementById("vencimentoConta"));
        renderizarTudo();
        mostrarToast("Conta cadastrada com sucesso!", "success");
    });

    document.getElementById("novaConta")?.addEventListener("click", () => {
        form.reset();
        document.getElementById("nomeConta")?.focus();
        form.scrollIntoView({ behavior: "smooth", block: "start" });
    });
}

function contasFiltradas() {
    const termo = (document.getElementById("pesquisaConta")?.value || "").toLowerCase().trim();
    const categoria = document.getElementById("filtroCategoria")?.value || "";

    return dados.contas.filter(c => {
        const bateNome = c.nome.toLowerCase().includes(termo);
        const bateCategoria = !categoria || c.categoria === categoria;
        return bateNome && bateCategoria;
    });
}

function renderizarContas() {
    const tbody = document.getElementById("listaContas");
    if (!tbody) return;

    const lista = contasFiltradas();

    if (!lista.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty">Nenhuma conta encontrada.</td></tr>`;
        return;
    }

    tbody.innerHTML = lista.map(conta => {
        const status = statusConta(conta);
        const botaoPagamento = status === "pago"
            ? `<button class="btnIcon btnCancelar" title="Cancelar pagamento" data-action="cancelar-conta" data-id="${conta.id}"><i class="fa-solid fa-rotate-left"></i></button>`
            : `<button class="btnIcon btnPago" title="Marcar como paga" data-action="pagar-conta" data-id="${conta.id}"><i class="fa-solid fa-check"></i></button>`;

        return `
            <tr>
                <td>${escapeHTML(conta.nome)}</td>
                <td><span class="${classeBadge(conta.categoria)}">${escapeHTML(conta.categoria)}</span></td>
                <td>Dia ${conta.dia}</td>
                <td>${formatarMoeda(conta.valor)}</td>
                <td><span class="status ${status}">${rotuloStatus(status)}</span></td>
                <td>
                    <div class="acoes">
                        ${botaoPagamento}
                        <button class="btnIcon btnHistorico" title="Histórico" data-action="historico-conta" data-id="${conta.id}"><i class="fa-solid fa-clock-rotate-left"></i></button>
                        <button class="btnIcon btnEditar" title="Editar" data-action="editar-conta" data-id="${conta.id}"><i class="fa-solid fa-pen"></i></button>
                        <button class="btnIcon btnExcluir" title="Excluir" data-action="excluir-conta" data-id="${conta.id}"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </td>
            </tr>`;
    }).join("");
}

function configurarFiltrosContas() {
    document.getElementById("pesquisaConta")?.addEventListener("input", renderizarContas);
    document.getElementById("filtroCategoria")?.addEventListener("change", renderizarContas);
}

function pagarConta(id) {
    const conta = dados.contas.find(c => c.id === id);
    if (!conta) return;

    const mes = mesAtualStr();
    let pagamento = conta.pagamentos.find(p => p.mes === mes);
    if (!pagamento) {
        pagamento = { mes, pago: false, dataPagamento: null };
        conta.pagamentos.push(pagamento);
    }
    pagamento.pago = true;
    pagamento.dataPagamento = hojeISO();

    salvarDados();
    renderizarTudo();
    mostrarToast(`"${conta.nome}" marcada como paga.`, "success");
}

function cancelarPagamentoConta(id) {
    const conta = dados.contas.find(c => c.id === id);
    if (!conta) return;

    if (conta.recorrente) {
        conta.pagamentos = conta.pagamentos.filter(p => p.mes !== mesAtualStr());
    } else {
        conta.pagamentos = [];
    }

    salvarDados();
    renderizarTudo();
    mostrarToast(`Pagamento de "${conta.nome}" cancelado.`, "warning");
}

function excluirConta(id) {
    const conta = dados.contas.find(c => c.id === id);
    if (!conta) return;
    if (!confirm(`Excluir a conta "${conta.nome}"? Esta ação não pode ser desfeita.`)) return;

    dados.contas = dados.contas.filter(c => c.id !== id);
    salvarDados();
    renderizarTudo();
    mostrarToast("Conta excluída.", "warning");
}

function abrirModalHistorico(id) {
    const conta = dados.contas.find(c => c.id === id);
    if (!conta) return;

    const corpo = document.getElementById("historicoConta");
    const pagos = conta.pagamentos.filter(p => p.pago).sort((a, b) => new Date(b.dataPagamento) - new Date(a.dataPagamento));

    corpo.innerHTML = `
        <p style="margin-bottom:16px;color:var(--text-light)">Histórico de pagamentos de <strong>${escapeHTML(conta.nome)}</strong></p>
        ${pagos.length
            ? pagos.map(p => `
                <div class="movimento">
                    <div>
                        <strong>${p.mes}</strong>
                        <br><small>Pago em ${formatarData(p.dataPagamento)}</small>
                    </div>
                    <span class="negativo">- ${formatarMoeda(conta.valor)}</span>
                </div>`).join("")
            : `<div class="empty">Nenhum pagamento registrado ainda.</div>`
        }`;

    abrirModal("modalHistorico");
}

function abrirModalEdicaoConta(id) {
    const conta = dados.contas.find(c => c.id === id);
    if (!conta) return;

    const corpo = document.getElementById("modalContaBody");
    corpo.innerHTML = `
        <form id="formEditarConta" class="financeForm" style="margin-bottom:0">
            <div class="campo">
                <label>Nome da Conta</label>
                <input type="text" id="editNomeConta" required>
            </div>
            <div class="campo">
                <label>Valor</label>
                <input type="number" step="0.01" id="editValorConta" required>
            </div>
            <div class="campo">
                <label>Dia do Vencimento</label>
                <select id="editVencimentoConta"></select>
            </div>
            <div class="campo">
                <label>Categoria</label>
                <select id="editCategoriaConta">
                    <option>Casa</option>
                    <option>Alimentação</option>
                    <option>Transporte</option>
                    <option>Energia</option>
                    <option>Internet</option>
                    <option>Água</option>
                    <option>Telefone</option>
                    <option>Saúde</option>
                    <option>Lazer</option>
                    <option>Outros</option>
                </select>
            </div>
            <div class="campo">
                <label>Recorrente</label>
                <select id="editRecorrenteConta">
                    <option value="true">Sim</option>
                    <option value="false">Não</option>
                </select>
            </div>
            <button type="submit" class="primaryButton">
                <i class="fa-solid fa-floppy-disk"></i>
                Salvar Alterações
            </button>
        </form>`;

    document.getElementById("editNomeConta").value = conta.nome;
    document.getElementById("editValorConta").value = conta.valor;
    popularSelectVencimento(document.getElementById("editVencimentoConta"), conta.dia);
    document.getElementById("editCategoriaConta").value = conta.categoria;
    document.getElementById("editRecorrenteConta").value = String(conta.recorrente);

    document.getElementById("formEditarConta").addEventListener("submit", (ev) => {
        ev.preventDefault();

        const nome = document.getElementById("editNomeConta").value.trim();
        const valor = parseFloat(document.getElementById("editValorConta").value);

        if (!nome || isNaN(valor) || valor <= 0) {
            mostrarToast("Preencha os dados da conta corretamente.", "error");
            return;
        }

        conta.nome = nome;
        conta.valor = valor;
        conta.dia = parseInt(document.getElementById("editVencimentoConta").value, 10);
        conta.categoria = document.getElementById("editCategoriaConta").value;
        conta.recorrente = document.getElementById("editRecorrenteConta").value === "true";

        salvarDados();
        renderizarTudo();
        fecharModal("modalConta");
        mostrarToast("Conta atualizada com sucesso!", "success");
    });

    abrirModal("modalConta");
}

/* ---------------------------------------------------------
   12. ENTRADAS — CRUD + RENDER
--------------------------------------------------------- */
function configurarFormEntrada() {
    const form = document.getElementById("formEntrada");
    if (!form) return;

    const campoData = document.getElementById("dataEntrada");
    if (campoData && !campoData.value) campoData.value = hojeISO();

    form.addEventListener("submit", (ev) => {
        ev.preventDefault();

        const descricao = document.getElementById("descricaoEntrada").value.trim();
        const valor = parseFloat(document.getElementById("valorEntrada").value);
        const data = document.getElementById("dataEntrada").value;
        const categoria = document.getElementById("categoriaEntrada").value;

        if (!descricao || isNaN(valor) || valor <= 0 || !data) {
            mostrarToast("Preencha os dados da entrada corretamente.", "error");
            return;
        }

        dados.entradas.push({ id: gerarId(), descricao, valor, data, categoria });
        salvarDados();
        form.reset();
        campoData.value = hojeISO();
        renderizarTudo();
        mostrarToast("Entrada adicionada com sucesso!", "success");
    });
}

function renderizarEntradas() {
    const tbody = document.getElementById("listaEntradas");
    if (!tbody) return;

    const lista = [...dados.entradas].sort((a, b) => new Date(b.data) - new Date(a.data));

    tbody.innerHTML = lista.length
        ? lista.map(e => `
            <tr>
                <td>${escapeHTML(e.descricao)}</td>
                <td><span class="${classeBadge(e.categoria)}">${escapeHTML(e.categoria)}</span></td>
                <td>${formatarData(e.data)}</td>
                <td class="valorPositivo">${formatarMoeda(e.valor)}</td>
                <td>
                    <div class="acoes">
                        <button class="btnIcon btnExcluir" title="Excluir" data-action="excluir-entrada" data-id="${e.id}"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </td>
            </tr>`).join("")
        : `<tr><td colspan="5" class="empty">Nenhuma entrada cadastrada.</td></tr>`;
}

function excluirEntrada(id) {
    if (!confirm("Excluir esta entrada?")) return;
    dados.entradas = dados.entradas.filter(e => e.id !== id);
    salvarDados();
    renderizarTudo();
    mostrarToast("Entrada excluída.", "warning");
}

/* ---------------------------------------------------------
   13. SAÍDAS — CRUD + RENDER
--------------------------------------------------------- */
function configurarFormSaida() {
    const form = document.getElementById("formSaida");
    if (!form) return;

    const campoData = document.getElementById("dataSaida");
    if (campoData && !campoData.value) campoData.value = hojeISO();

    form.addEventListener("submit", (ev) => {
        ev.preventDefault();

        const descricao = document.getElementById("descricaoSaida").value.trim();
        const valor = parseFloat(document.getElementById("valorSaida").value);
        const data = document.getElementById("dataSaida").value;
        const categoria = document.getElementById("categoriaSaida").value;

        if (!descricao || isNaN(valor) || valor <= 0 || !data) {
            mostrarToast("Preencha os dados da saída corretamente.", "error");
            return;
        }

        dados.saidas.push({ id: gerarId(), descricao, valor, data, categoria });
        salvarDados();
        form.reset();
        campoData.value = hojeISO();
        renderizarTudo();
        mostrarToast("Saída adicionada com sucesso!", "success");
    });
}

function renderizarSaidas() {
    const tbody = document.getElementById("listaSaidas");
    if (!tbody) return;

    const lista = [...dados.saidas].sort((a, b) => new Date(b.data) - new Date(a.data));

    tbody.innerHTML = lista.length
        ? lista.map(s => `
            <tr>
                <td>${escapeHTML(s.descricao)}</td>
                <td><span class="${classeBadge(s.categoria)}">${escapeHTML(s.categoria)}</span></td>
                <td>${formatarData(s.data)}</td>
                <td class="valorNegativo">${formatarMoeda(s.valor)}</td>
                <td>
                    <div class="acoes">
                        <button class="btnIcon btnExcluir" title="Excluir" data-action="excluir-saida" data-id="${s.id}"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </td>
            </tr>`).join("")
        : `<tr><td colspan="5" class="empty">Nenhuma saída cadastrada.</td></tr>`;
}

function excluirSaida(id) {
    if (!confirm("Excluir esta saída?")) return;
    dados.saidas = dados.saidas.filter(s => s.id !== id);
    salvarDados();
    renderizarTudo();
    mostrarToast("Saída excluída.", "warning");
}

/* ---------------------------------------------------------
   14. RELATÓRIOS
--------------------------------------------------------- */
function renderizarRelatorios() {
    const entradas = totalEntradasGeral();
    const saidas = totalSaidasGeral();

    setTexto("relTotalEntradas", formatarMoeda(entradas));
    setTexto("relTotalSaidas", formatarMoeda(saidas));
    setTexto("relEconomia", formatarMoeda(entradas - saidas));

    renderizarGraficoCategorias();
}

/* ---------------------------------------------------------
   15. MODAIS
--------------------------------------------------------- */
function abrirModal(idModal) {
    document.getElementById(idModal)?.classList.add("show");
}

function fecharModal(idModal) {
    document.getElementById(idModal)?.classList.remove("show");
}

function configurarModais() {
    document.querySelectorAll(".modal").forEach(modal => {
        modal.addEventListener("click", (ev) => {
            if (ev.target === modal) modal.classList.remove("show");
        });
    });

    document.querySelectorAll(".closeModal").forEach(btn => {
        btn.addEventListener("click", () => {
            btn.closest(".modal")?.classList.remove("show");
        });
    });

    document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") {
            document.querySelectorAll(".modal.show").forEach(m => m.classList.remove("show"));
        }
    });
}

/* ---------------------------------------------------------
   16. AÇÕES DELEGADAS (tabelas geradas dinamicamente)
--------------------------------------------------------- */
function configurarAcoesDelegadas() {
    document.addEventListener("click", (ev) => {
        const alvo = ev.target.closest("[data-action]");
        if (!alvo) return;

        const { action, id } = alvo.dataset;

        switch (action) {
            case "pagar-conta": pagarConta(id); break;
            case "cancelar-conta": cancelarPagamentoConta(id); break;
            case "editar-conta": abrirModalEdicaoConta(id); break;
            case "excluir-conta": excluirConta(id); break;
            case "historico-conta": abrirModalHistorico(id); break;
            case "excluir-entrada": excluirEntrada(id); break;
            case "excluir-saida": excluirSaida(id); break;
        }
    });
}

/* ---------------------------------------------------------
   17. CONFIGURAÇÕES — BACKUP / RESET
--------------------------------------------------------- */
function exportarBackup() {
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `backup-financeiro-${hojeISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    mostrarToast("Backup exportado com sucesso!", "success");
}

function resetarBanco() {
    if (!confirm("Tem certeza? Todos os seus dados (contas, entradas e saídas) serão apagados permanentemente.")) return;
    if (!confirm("Essa ação é irreversível. Deseja realmente continuar?")) return;

    dados.contas = [];
    dados.entradas = [];
    dados.saidas = [];
    salvarDados();
    renderizarTudo();
    mostrarToast("Todos os dados foram apagados.", "warning");
}

function configurarImportacaoBackup() {
    const input = document.getElementById("importBackup");
    if (!input) return;

    input.addEventListener("change", (ev) => {
        const arquivo = ev.target.files[0];
        if (!arquivo) return;

        mostrarLoading();
        const leitor = new FileReader();

        leitor.onload = (e) => {
            try {
                const importado = JSON.parse(e.target.result);

                if (!importado || typeof importado !== "object") throw new Error("Arquivo inválido");

                dados = {
                    contas: Array.isArray(importado.contas) ? importado.contas : [],
                    entradas: Array.isArray(importado.entradas) ? importado.entradas : [],
                    saidas: Array.isArray(importado.saidas) ? importado.saidas : [],
                    tema: importado.tema || dados.tema
                };

                salvarDados();
                renderizarTudo();
                aplicarTema();
                mostrarToast("Backup importado com sucesso!", "success");
            } catch (erro) {
                console.error(erro);
                mostrarToast("Não foi possível importar este arquivo.", "error");
            } finally {
                esconderLoading();
                input.value = "";
            }
        };

        leitor.onerror = () => {
            esconderLoading();
            mostrarToast("Erro ao ler o arquivo.", "error");
        };

        leitor.readAsText(arquivo);
    });
}

/* ---------------------------------------------------------
   18. UTIL
--------------------------------------------------------- */
function escapeHTML(texto) {
    const div = document.createElement("div");
    div.textContent = texto ?? "";
    return div.innerHTML;
}

/* ---------------------------------------------------------
   19. RENDER GERAL
--------------------------------------------------------- */
function renderizarTudo() {
    renderizarDashboard();
    renderizarContas();
    renderizarEntradas();
    renderizarSaidas();
    renderizarRelatorios();
}

/* ---------------------------------------------------------
   20. INICIALIZAÇÃO
--------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", () => {
    mostrarLoading();
    carregarDados();

    configurarTema();
    configurarSidebar();
    configurarNavegacao();
    configurarModais();
    configurarAcoesDelegadas();

    configurarFormConta();
    configurarFiltrosContas();
    configurarFormEntrada();
    configurarFormSaida();
    configurarImportacaoBackup();

    aplicarTema();
    renderizarTudo();

    setTimeout(esconderLoading, 300);
});