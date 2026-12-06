// Tela de veículos (veiculos.html): tela central depois do login. Lista os veículos do usuário,
// cadastra/edita/exclui e, ao clicar num card, salva o veículo selecionado e abre o dashboard dele.
exigirLogin();

// ===== ELEMENTOS =====
const listaVeiculos = document.getElementById('listaVeiculos');
const estadoVazio = document.getElementById('estadoVazio');
const modalVeiculo = document.getElementById('modalVeiculo');
const formVeiculo = document.getElementById('formVeiculo');
const tituloModalVeiculo = document.getElementById('tituloModalVeiculo');
const previaFoto = document.getElementById('previaFoto');

// URL base do backend, para montar o link da foto (a API devolve só "/uploads/veiculos/...")
const BASE_URL_ARQUIVOS = 'http://localhost:3000';

// ===== EXIBE NOME DO USUÁRIO NO TOPO =====
const usuario = usuarioLogado();
if (usuario) {
  document.getElementById('nomeUsuarioTopo').textContent = `Olá, ${usuario.nome.split(' ')[0]}`;
}

// ===== LOGOUT =====
document.getElementById('btnSair').addEventListener('click', logout);

// ===== CARREGAR VEÍCULOS =====
// Busca os veículos e monta os cards (ou mostra o estado vazio).
// Também liga os cliques: abrir o dashboard do veículo, editar e excluir.
async function carregarVeiculos() {
  try {
    const veiculos = await VeiculosAPI.listar();

    if (veiculos.length === 0) {
      listaVeiculos.classList.add('oculto');
      estadoVazio.classList.remove('oculto');
      return;
    }

    listaVeiculos.classList.remove('oculto');
    estadoVazio.classList.add('oculto');

    // Sem foto, o card mostra um ícone de carro em SVG
    listaVeiculos.innerHTML = veiculos.map(v => `
      <div class="card-veiculo" data-id="${v.id}">
        <div class="card-veiculo-acoes">
          <button class="card-veiculo-editar" data-editar-id="${v.id}" title="Editar veículo">✎</button>
          <button class="card-veiculo-excluir" data-excluir-id="${v.id}" title="Excluir veículo">×</button>
        </div>
        <div class="card-veiculo-foto">
          ${v.foto_url
            ? `<img src="${BASE_URL_ARQUIVOS}${v.foto_url}" alt="${escaparHtml(v.modelo)}">`
            : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 17h14M6 17l1.5-5.5A2 2 0 0 1 9.4 10h5.2a2 2 0 0 1 1.9 1.5L18 17M7 17v2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3M18 17v2a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8" cy="17" r="1.4"/><circle cx="16" cy="17" r="1.4"/></svg>`
          }
        </div>
        <div class="card-veiculo-info">
          <h3>${escaparHtml(v.marca)} ${escaparHtml(v.modelo)}</h3>
          <p>${formatarKm(v.quilometragem_atual)} · ${v.tipo_combustivel}</p>
          <span class="card-veiculo-placa">${escaparHtml(v.placa)}</span>
        </div>
      </div>
    `).join('');

    // Clique no card (fora dos botões) leva pro dashboard daquele veículo
    document.querySelectorAll('.card-veiculo').forEach(card => {
      card.addEventListener('click', () => {
        // "==" de propósito: dataset.id é texto e v.id é número
        const veiculo = veiculos.find(v => v.id == card.dataset.id);
        salvarVeiculoSelecionado(veiculo);
        window.location.href = 'dashboard.html';
      });
    });

    // Botão de excluir
    document.querySelectorAll('.card-veiculo-excluir').forEach(botao => {
      botao.addEventListener('click', async (evento) => {
        evento.stopPropagation(); // impede que o clique chegue ao card e abra o dashboard
        const id = botao.dataset.excluirId;
        const veiculo = veiculos.find(v => v.id == id);

        const confirmar = confirm(`Tem certeza que deseja excluir o veículo ${veiculo.marca} ${veiculo.modelo} (${veiculo.placa})?\n\nO histórico será preservado, mas o veículo sairá da sua lista.`);
        if (!confirmar) return;

        try {
          await VeiculosAPI.excluir(id);
          carregarVeiculos();
        } catch (erro) {
          alert('Erro ao excluir veículo: ' + erro.message);
        }
      });
    });

    // Botão de editar
    document.querySelectorAll('.card-veiculo-editar').forEach(botao => {
      botao.addEventListener('click', (evento) => {
        evento.stopPropagation(); // impede que o clique chegue ao card e abra o dashboard
        const veiculo = veiculos.find(v => v.id == botao.dataset.editarId);
        abrirModalEditarVeiculo(veiculo);
      });
    });

  } catch (erro) {
    alert('Erro ao carregar veículos: ' + erro.message);
  }
}

// Carrega os veículos ao abrir a página
carregarVeiculos();

// ===== ABRIR MODAL: NOVO VEÍCULO =====
// Limpa o formulário e a prévia da foto e abre o modal para um novo veículo
function abrirModalNovoVeiculo() {
  tituloModalVeiculo.textContent = 'Novo veículo';
  formVeiculo.reset();
  document.getElementById('veiculoId').value = '';
  previaFoto.style.display = 'none';
  previaFoto.src = '';
  esconderMensagem('mensagemModalVeiculo');
  modalVeiculo.classList.remove('oculto');
}

// Dois botões abrem o mesmo modal: o do topo e o do estado vazio (quando não há veículos)
document.getElementById('btnNovoVeiculo').addEventListener('click', abrirModalNovoVeiculo);
document.getElementById('btnNovoVeiculoVazio').addEventListener('click', abrirModalNovoVeiculo);

// ===== ABRIR MODAL: EDITAR VEÍCULO =====
// Preenche o modal com os dados do veículo e mostra a foto atual, se houver
function abrirModalEditarVeiculo(veiculo) {
  tituloModalVeiculo.textContent = 'Editar veículo';
  document.getElementById('veiculoId').value = veiculo.id;
  document.getElementById('marca').value = veiculo.marca;
  document.getElementById('modelo').value = veiculo.modelo;
  document.getElementById('anoFabricacao').value = veiculo.ano_fabricacao || '';
  document.getElementById('anoModelo').value = veiculo.ano_modelo || '';
  document.getElementById('cor').value = veiculo.cor || '';
  document.getElementById('placa').value = veiculo.placa;
  document.getElementById('quilometragemAtual').value = veiculo.quilometragem_atual;
  document.getElementById('tipoCombustivel').value = veiculo.tipo_combustivel;
  document.getElementById('dataAquisicao').value = formatarDataParaInput(veiculo.data_aquisicao);
  document.getElementById('fotoVeiculo').value = ''; // campo de arquivo começa vazio; a foto atual aparece na prévia

  if (veiculo.foto_url) {
    previaFoto.src = `${BASE_URL_ARQUIVOS}${veiculo.foto_url}`;
    previaFoto.style.display = 'block';
  } else {
    previaFoto.style.display = 'none';
  }

  esconderMensagem('mensagemModalVeiculo');
  modalVeiculo.classList.remove('oculto');
}

// ===== FECHAR MODAL =====
// Fecha o modal sem salvar
document.getElementById('btnCancelarVeiculo').addEventListener('click', () => {
  modalVeiculo.classList.add('oculto');
});

// ===== SALVAR (CADASTRAR OU EDITAR + FOTO) =====
// Cadastra ou edita o veículo; se uma foto foi escolhida, envia depois (precisa do id do veículo)
formVeiculo.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem('mensagemModalVeiculo');

  const btn = document.getElementById('btnSalvarVeiculo');
  btn.disabled = true;
  btn.textContent = 'Salvando...';

  // Valor de compra, chassi e renavam não estão no formulário: como não são enviados,
  // o backend (vehicleController.editar) mantém os valores que já estavam salvos
  const dados = {
    marca: document.getElementById('marca').value.trim(),
    modelo: document.getElementById('modelo').value.trim(),
    ano_fabricacao: document.getElementById('anoFabricacao').value || null,
    ano_modelo: document.getElementById('anoModelo').value || null,
    cor: document.getElementById('cor').value.trim(),
    placa: document.getElementById('placa').value.trim().toUpperCase(),
    quilometragem_atual: document.getElementById('quilometragemAtual').value || 0,
    tipo_combustivel: document.getElementById('tipoCombustivel').value,
    data_aquisicao: document.getElementById('dataAquisicao').value || null
  };

  try {
    // veiculoId oculto preenchido = edição; vazio = cadastro (o id novo vem na resposta da API)
    const id = document.getElementById('veiculoId').value;
    let veiculoId = id;

    if (id) {
      await VeiculosAPI.editar(id, dados);
    } else {
      const resposta = await VeiculosAPI.cadastrar(dados);
      veiculoId = resposta.id;
    }

    // Se selecionou uma foto, envia agora (precisa do id do veículo)
    const arquivoFoto = document.getElementById('fotoVeiculo').files[0];
    if (arquivoFoto && veiculoId) {
      const formData = new FormData();
      formData.append('foto', arquivoFoto);
      await VeiculosAPI.atualizarFoto(veiculoId, formData);
    }

    modalVeiculo.classList.add('oculto');
    carregarVeiculos();
  } catch (erro) {
    mostrarMensagem('mensagemModalVeiculo', erro.message, 'erro');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Salvar';
  }
});

// ===== PRÉVIA DA FOTO AO SELECIONAR (antes de salvar) =====
// Lê a imagem escolhida e mostra na prévia (FileReader converte o arquivo num data URL local,
// sem enviar nada para a API)
document.getElementById('fotoVeiculo').addEventListener('change', (evento) => {
  const arquivo = evento.target.files[0];
  if (!arquivo) return;

  const leitor = new FileReader();
  leitor.onload = (e) => {
    previaFoto.src = e.target.result;
    previaFoto.style.display = 'block';
  };
  leitor.readAsDataURL(arquivo);
});