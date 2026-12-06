// Tela financeira (financeiro.html): gráficos e lista de todos os gastos, mais o lançamento de gastos manuais.
// Início padrão das telas do app: exige login, monta o menu lateral e mostra o nome no topo.
exigirLogin();
renderizarMenuLateral('financeiro.html');

const usuario = usuarioLogado();
if (usuario) {
  document.getElementById('nomeUsuarioTopo').textContent = `Olá, ${usuario.nome.split(' ')[0]}`;
}
document.getElementById('btnSair').addEventListener('click', logout);

// Veículo escolhido na tela de veículos (o id dele entra em todas as chamadas à API)
const veiculo = veiculoSelecionado();

// Modal do formulário de gasto manual (gastos não têm edição)
const modal = document.getElementById('modal');
const formItem = document.getElementById('formItem');

// Cor de cada categoria nos gráficos (as mesmas de dashboard.js; mude nos dois arquivos juntos)
const CORES_CATEGORIA = {
  'Combustível': '#2563EB',
  'Manutenção': '#7C3AED',
  'Seguro': '#16A34A',
  'Pneus': '#D97706',
  'Documentação': '#DB2777',
  'Outros': '#94A3B8'
};

// Texto exibido na coluna "Origem" para cada valor de origem_tipo vindo da API
const ORIGEM_LABEL = {
  'manual': 'Lançamento manual',
  'manutencao': 'Manutenção',
  'abastecimento': 'Abastecimento',
  'seguro': 'Seguro',
  'pneu': 'Pneu',
  'documento': 'Documento'
};

// ===== CARREGAR GRÁFICOS =====
// Busca os resumos por categoria e por mês e desenha os dois gráficos
async function carregarGraficos() {
  try {
    const categorias = await GastosAPI.resumoPorCategoria(veiculo.id);
    const mensal = await GastosAPI.resumoMensal(veiculo.id);

    renderizarGraficoPizza(categorias);
    renderizarGraficoBarras(mensal);
  } catch (erro) {
    console.error('Erro ao carregar gráficos:', erro);
  }
}

// Desenha o gráfico de pizza dos gastos por categoria (CSS conic-gradient), com a legenda
function renderizarGraficoPizza(categorias) {
  const container = document.getElementById('graficoCategoria');

  if (categorias.length === 0) {
    container.innerHTML = '<p class="card-grafico-vazio">Nenhum gasto registrado ainda.</p>';
    return;
  }

  const total = categorias.reduce((soma, c) => soma + parseFloat(c.total), 0);
  // Cada fatia vai de "inicio%" até "acumulado%" no conic-gradient (mesma lógica de dashboard.js)
  let acumulado = 0;
  const fatias = categorias.map(c => {
    const percentual = (parseFloat(c.total) / total) * 100;
    const cor = CORES_CATEGORIA[c.categoria] || '#94A3B8';
    const inicio = acumulado;
    acumulado += percentual;
    return `${cor} ${inicio}% ${acumulado}%`;
  }).join(', ');

  container.innerHTML = `
    <div class="grafico-pizza-container">
      <div class="grafico-pizza" style="background: conic-gradient(${fatias});"></div>
      <div class="legenda-pizza">
        ${categorias.map(c => `
          <div class="legenda-item">
            <span class="legenda-cor" style="background-color: ${CORES_CATEGORIA[c.categoria] || '#94A3B8'};"></span>
            ${escaparHtml(c.categoria)} (${c.quantidade})
            <span class="valor-legenda">${formatarMoeda(c.total)}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// Desenha o gráfico de barras dos gastos dos últimos 12 meses
function renderizarGraficoBarras(mensal) {
  const container = document.getElementById('graficoMensal');

  if (mensal.length === 0) {
    container.innerHTML = '<p class="card-grafico-vazio">Nenhum gasto registrado ainda.</p>';
    return;
  }

  // A barra do maior mês ocupa 100% da altura; as outras são proporcionais a ela
  const maiorValor = Math.max(...mensal.map(m => parseFloat(m.total)));
  const nomesMeses = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

  container.innerHTML = `
    <div class="grafico-barras">
      ${mensal.map(m => {
        const [ano, mes] = m.mes.split('-');
        const altura = maiorValor > 0 ? (parseFloat(m.total) / maiorValor) * 100 : 0;
        return `
          <div class="barra-item">
            <span class="barra-valor">${formatarMoeda(m.total)}</span>
            <div class="barra" style="height: ${altura}%;"></div>
            <span class="barra-rotulo">${nomesMeses[parseInt(mes) - 1]}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ===== CARREGAR LISTA DE GASTOS =====
// Busca os gastos (com o filtro de categoria escolhido) e monta a tabela.
// Só os lançamentos manuais ganham botão de excluir (os automáticos se excluem na tela de origem).
async function carregarLista() {
  try {
    const categoriaFiltro = document.getElementById('filtroCategoria').value;
    // encodeURIComponent é necessário por causa dos acentos (ex: "Manutenção")
    const query = categoriaFiltro ? `?categoria=${encodeURIComponent(categoriaFiltro)}` : '';

    const gastos = await GastosAPI.listar(veiculo.id, query);
    const corpo = document.getElementById('corpoTabela');

    if (gastos.length === 0) {
      corpo.innerHTML = `<tr><td colspan="6" class="tabela-vazia">Nenhum gasto encontrado.</td></tr>`;
      return;
    }

    // Os botões chamam funções pelo onclick do HTML, por isso essas funções precisam ser globais
    corpo.innerHTML = gastos.map(g => `
      <tr>
        <td>${formatarData(g.data_gasto)}</td>
        <td>${escaparHtml(g.categoria)}</td>
        <td>${escaparHtml(g.descricao) || '-'}</td>
        <td>${ORIGEM_LABEL[g.origem_tipo] || g.origem_tipo}</td>
        <td>${formatarMoeda(g.valor)}</td>
        <td>
          ${g.origem_tipo === 'manual' ? `<div class="tabela-acoes"><button class="btn-icone perigo" onclick="excluirItem(${g.id})">Excluir</button></div>` : '-'}
        </td>
      </tr>
    `).join('');

  } catch (erro) {
    alert('Erro ao carregar gastos: ' + erro.message);
  }
}

// Recarrega a lista quando o filtro de categoria muda
document.getElementById('filtroCategoria').addEventListener('change', carregarLista);

// ===== EXCLUIR (só manuais) =====
// Pede confirmação, exclui o gasto manual e recarrega a lista e os gráficos
async function excluirItem(id) {
  if (!confirm('Tem certeza que deseja excluir este lançamento?')) return;

  try {
    await GastosAPI.excluir(veiculo.id, id);
    carregarLista();
    carregarGraficos();
  } catch (erro) {
    alert('Erro ao excluir: ' + erro.message);
  }
}

// ===== ABRIR/FECHAR MODAL =====
// Limpa o formulário e abre o modal para um novo gasto manual
document.getElementById('btnNova').addEventListener('click', () => {
  formItem.reset();
  esconderMensagem('mensagemModal');
  modal.classList.remove('oculto');
});

// Fecha o modal sem salvar
document.getElementById('btnCancelar').addEventListener('click', () => {
  modal.classList.add('oculto');
});

// ===== SALVAR GASTO MANUAL =====
// Envia o gasto manual e recarrega a lista e os gráficos
formItem.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem('mensagemModal');

  const btn = document.getElementById('btnSalvar');
  btn.disabled = true;
  btn.textContent = 'Salvando...';

  const dados = {
    categoria: document.getElementById('categoria').value,
    descricao: document.getElementById('descricao').value.trim(),
    valor: document.getElementById('valor').value,
    data_gasto: document.getElementById('dataGasto').value
  };

  try {
    await GastosAPI.cadastrar(veiculo.id, dados);
    modal.classList.add('oculto');
    carregarLista();
    carregarGraficos();
  } catch (erro) {
    mostrarMensagem('mensagemModal', erro.message, 'erro');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Salvar';
  }
});

// Carrega os dados ao abrir a página
carregarLista();
carregarGraficos();