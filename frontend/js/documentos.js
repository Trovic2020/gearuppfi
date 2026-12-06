// Tela de documentos (documentos.html): cards dos arquivos enviados, upload e exclusão.
// Início padrão das telas do app: exige login, monta o menu lateral e mostra o nome no topo.
exigirLogin();
renderizarMenuLateral('documentos.html');

const usuario = usuarioLogado();
if (usuario) {
  document.getElementById('nomeUsuarioTopo').textContent = `Olá, ${usuario.nome.split(' ')[0]}`;
}
document.getElementById('btnSair').addEventListener('click', logout);

// Veículo escolhido na tela de veículos (o id dele entra em todas as chamadas à API)
const veiculo = veiculoSelecionado();

// Modal do formulário de envio (documento não tem edição: para trocar, exclua e envie de novo)
const modal = document.getElementById('modal');
const formItem = document.getElementById('formItem');

// Ícone de cada tipo de documento (tipo desconhecido usa 📄)
const ICONES_TIPO = {
  'CRLV': '🚙',
  'Licenciamento': '📋',
  'IPVA': '💵',
  'Seguro': '🛡️',
  'Laudo': '📝',
  'Outros': '📄'
};

// URL base do backend, para montar o link completo do arquivo
// (a API devolve só o caminho, ex: "/uploads/documentos/abc.pdf"; deve bater com API_URL em api.js)
const BASE_URL_ARQUIVOS = 'http://localhost:3000';

// ===== CARREGAR LISTA =====
// Busca os documentos e monta os cards com os botões Visualizar e Excluir
async function carregarLista() {
  try {
    const documentos = await DocumentosAPI.listar(veiculo.id);
    const grid = document.getElementById('gridDocumentos');

    if (documentos.length === 0) {
      grid.innerHTML = `<p class="tabela-vazia">Nenhum documento enviado ainda.</p>`;
      return;
    }

    // Os botões chamam funções pelo onclick do HTML, por isso essas funções precisam ser globais
    grid.innerHTML = documentos.map(d => `
      <div class="card-documento">
        <div class="card-documento-topo">
          <div class="card-documento-icone">${ICONES_TIPO[d.tipo_documento] || '📄'}</div>
          <div style="overflow: hidden;">
            <div class="card-documento-tipo">${escaparHtml(d.tipo_documento)}</div>
            <div class="card-documento-nome" title="${escaparHtml(d.nome_arquivo)}">${escaparHtml(d.nome_arquivo)}</div>
          </div>
        </div>
        <div class="card-documento-venc">
          ${d.data_vencimento ? 'Vence em: ' + formatarData(d.data_vencimento) : 'Sem data de vencimento'}
        </div>
        <div class="card-documento-acoes">
          <a href="${BASE_URL_ARQUIVOS}${d.url}" target="_blank" class="btn-icone">Visualizar</a>
          <button class="btn-icone perigo" onclick="excluirItem(${d.id})">Excluir</button>
        </div>
      </div>
    `).join('');

  } catch (erro) {
    alert('Erro ao carregar documentos: ' + erro.message);
  }
}

// ===== ABRIR MODAL =====
// Limpa o formulário e abre o modal de envio
document.getElementById('btnNova').addEventListener('click', () => {
  formItem.reset();
  esconderMensagem('mensagemModal');
  modal.classList.remove('oculto');
});

// ===== FECHAR MODAL =====
// Fecha o modal sem enviar
document.getElementById('btnCancelar').addEventListener('click', () => {
  modal.classList.add('oculto');
});

// ===== EXCLUIR =====
// Pede confirmação e exclui o documento (o arquivo também é apagado no servidor)
async function excluirItem(id) {
  if (!confirm('Tem certeza que deseja excluir este documento? O arquivo será apagado permanentemente.')) return;

  try {
    await DocumentosAPI.excluir(veiculo.id, id);
    carregarLista();
  } catch (erro) {
    alert('Erro ao excluir: ' + erro.message);
  }
}

// ===== ENVIAR (UPLOAD) =====
// Monta um FormData com o arquivo e os campos e envia para a API
formItem.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem('mensagemModal');

  const btn = document.getElementById('btnSalvar');
  const arquivoInput = document.getElementById('arquivo');

  if (!arquivoInput.files[0]) {
    mostrarMensagem('mensagemModal', 'Selecione um arquivo.', 'erro');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Enviando...';

  // Upload usa FormData, não JSON. O nome do campo do arquivo ("arquivo") precisa ser o mesmo
  // de upload.single('arquivo') em backend/routes/documentRoutes.js
  const formData = new FormData();
  formData.append('arquivo', arquivoInput.files[0]);
  formData.append('tipo_documento', document.getElementById('tipoDocumento').value);
  formData.append('data_vencimento', document.getElementById('dataVencimento').value);
  formData.append('observacoes', document.getElementById('observacoes').value.trim());

  try {
    await DocumentosAPI.cadastrar(veiculo.id, formData);
    modal.classList.add('oculto');
    carregarLista();
  } catch (erro) {
    mostrarMensagem('mensagemModal', erro.message, 'erro');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Enviar';
  }
});

// Carrega os dados ao abrir a página
carregarLista();