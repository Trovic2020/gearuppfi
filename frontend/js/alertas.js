// Tela de alertas (alertas.html): lista os alertas por status (abas) e permite resolver ou ignorar.
// Início padrão das telas do app: exige login, monta o menu lateral e mostra o nome no topo.
exigirLogin();
renderizarMenuLateral('alertas.html');

const usuario = usuarioLogado();
if (usuario) {
  document.getElementById('nomeUsuarioTopo').textContent = `Olá, ${usuario.nome.split(' ')[0]}`;
}
document.getElementById('btnSair').addEventListener('click', logout);

// Veículo escolhido na tela de veículos (o id dele entra em todas as chamadas à API)
const veiculo = veiculoSelecionado();

// Ícone de cada tipo de alerta (tipo desconhecido usa 🔔)
const ICONES_TIPO = {
  'Troca de Óleo': '🛢️',
  'Revisão': '🔧',
  'Pneus': '🛞',
  'Seguro': '🛡️',
  'Licenciamento': '📋',
  'IPVA': '💵',
  'Documento': '📄'
};

// Status da aba selecionada (abre na aba Pendente). Vazio = todos os status
let statusAtivo = 'Pendente';

// ===== CARREGAR ALERTAS =====
// Busca os alertas do status da aba ativa e monta os cards (os pendentes ganham Resolver/Ignorar)
async function carregarLista() {
  try {
    const alertas = await AlertasAPI.listar(veiculo.id, statusAtivo);
    const container = document.getElementById('listaAlertas');

    if (alertas.length === 0) {
      container.innerHTML = `<p class="tabela-vazia">Nenhum alerta ${statusAtivo ? 'com esse status' : ''} no momento. 🎉</p>`;
      return;
    }

    // Os botões chamam funções pelo onclick do HTML, por isso essas funções precisam ser globais
    container.innerHTML = alertas.map(a => {
      // Define a classe visual de urgência pelo título: "vencido" ou "precisa ser trocado" = crítico
      // (mesmos textos que o backend usa em alertController.ehCritico)
      const urgente = a.titulo.toLowerCase().includes('vencid') || a.titulo.toLowerCase().includes('precisa ser trocado');
      const classeUrgencia = urgente ? 'critico' : 'atencao';

      return `
        <div class="card-alerta ${a.status === 'Pendente' ? classeUrgencia : ''}">
          <div class="card-alerta-icone">${ICONES_TIPO[a.tipo_alerta] || '🔔'}</div>
          <div class="card-alerta-conteudo">
            <div class="card-alerta-titulo">${escaparHtml(a.titulo)}</div>
            <div class="card-alerta-descricao">${escaparHtml(a.descricao)}</div>
          </div>
          ${a.status === 'Pendente' ? `
            <div class="card-alerta-acoes">
              <button class="btn-icone" onclick="atualizarStatus(${a.id}, 'Resolvido')">Resolver</button>
              <button class="btn-icone perigo" onclick="atualizarStatus(${a.id}, 'Ignorado')">Ignorar</button>
            </div>
          ` : `<span class="badge ${a.status === 'Resolvido' ? 'badge-ok' : 'badge-atencao'}">${a.status}</span>`}
        </div>
      `;
    }).join('');

  } catch (erro) {
    alert('Erro ao carregar alertas: ' + erro.message);
  }
}

// ===== ATUALIZAR STATUS =====
// Muda o status do alerta (Resolvido ou Ignorado) e recarrega a lista
async function atualizarStatus(id, novoStatus) {
  try {
    await AlertasAPI.atualizarStatus(veiculo.id, id, novoStatus);
    carregarLista();
  } catch (erro) {
    alert('Erro ao atualizar alerta: ' + erro.message);
  }
}

// ===== FILTRO POR ABAS =====
// Ao clicar numa aba, marca ela como ativa e lista os alertas daquele status
document.querySelectorAll('.filtro-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.filtro-tab').forEach(t => t.classList.remove('ativo'));
    tab.classList.add('ativo');
    statusAtivo = tab.dataset.status; // vem do atributo data-status da aba no HTML
    carregarLista();
  });
});

// Carrega os dados ao abrir a página
carregarLista();