// Funções utilitárias globais, usadas por todas as telas: formatação, mensagens,
// proteção de página (login) e o veículo selecionado, tudo guardado no localStorage.
// Carregado depois de api.js e antes do script da tela.

// ===== FORMATAÇÃO =====
// Formata um número como moeda brasileira: 1234.5 vira "R$ 1.234,50"
function formatarMoeda(valor) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0);
}

// Formata uma data no padrão brasileiro (dd/mm/aaaa). Sem data, mostra "-"
// timeZone 'UTC' evita que "2026-05-10" apareça como 09/05 no fuso do Brasil
function formatarData(dataString) {
  if (!dataString) return '-';
  const data = new Date(dataString);
  return data.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

// Prepara uma data vinda do banco para preencher um campo de data do formulário
function formatarDataParaInput(dataString) {
  // Converte data do banco (ISO) para o formato aceito pelo <input type="date">
  // Ex: "2026-05-10T03:00:00.000Z" vira "2026-05-10"
  if (!dataString) return '';
  return dataString.split('T')[0];
}

// Formata a quilometragem com separador de milhar: 12000 vira "12.000 km"
function formatarKm(km) {
  return new Intl.NumberFormat('pt-BR').format(km) + ' km';
}

// Escapa um texto para ser inserido com segurança dentro de HTML montado com innerHTML.
// Use em todo texto que veio da API/do usuário: "Oficina <Centro>" aparece como digitado
// em vez de virar uma tag. Valores vazios (null/undefined) viram ''.
function escaparHtml(texto) {
  if (texto === null || texto === undefined) return '';
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ===== EXIBIÇÃO DE MENSAGENS =====
// Mostra uma mensagem de erro ou sucesso no elemento indicado. As de sucesso somem após 4 segundos
function mostrarMensagem(elementoId, texto, tipo = 'erro') {
  const elemento = document.getElementById(elementoId);
  if (!elemento) return;

  elemento.textContent = texto;
  elemento.className = `mensagem mensagem-${tipo}`; // classes .mensagem-erro / .mensagem-sucesso do base.css
  elemento.classList.remove('oculto');

  // Some sozinho depois de alguns segundos, se for sucesso
  if (tipo === 'sucesso') {
    setTimeout(() => elemento.classList.add('oculto'), 4000);
  }
}

// Esconde a mensagem exibida no elemento indicado
function esconderMensagem(elementoId) {
  const elemento = document.getElementById(elementoId);
  if (elemento) elemento.classList.add('oculto');
}

// ===== PROTEÇÃO DE PÁGINA (redireciona se não estiver logado) =====
// Chamada no topo das páginas protegidas: sem token salvo, manda para o login
// (só checa se existe token; se ele estiver expirado, o apiRequest trata o 401 na primeira chamada)
function exigirLogin() {
  const token = localStorage.getItem('gearup_token');
  if (!token) {
    window.location.href = 'login.html';
  }
}

// ===== DADOS DO USUÁRIO LOGADO =====
// Retorna os dados do usuário salvos no login (ou null)
function usuarioLogado() {
  const dados = localStorage.getItem('gearup_usuario');
  return dados ? JSON.parse(dados) : null;
}

// Apaga o token e os dados do usuário e volta para a página inicial
function logout() {
  localStorage.removeItem('gearup_token');
  localStorage.removeItem('gearup_usuario');
  localStorage.removeItem('gearup_veiculo_selecionado'); // não deixa o veículo desta conta para o próximo login
  window.location.href = 'index.html';
}

// ===== VEÍCULO SELECIONADO (o usuário escolhe um veículo e navega pelas telas dele) =====
// Guarda o veículo escolhido na tela de veículos (o objeto inteiro, como veio da API)
function salvarVeiculoSelecionado(veiculo) {
  localStorage.setItem('gearup_veiculo_selecionado', JSON.stringify(veiculo));
}

// Retorna o veículo escolhido (ou null)
function veiculoSelecionado() {
  const dados = localStorage.getItem('gearup_veiculo_selecionado');
  return dados ? JSON.parse(dados) : null;
}

// Se nenhum veículo foi escolhido, manda para a tela de veículos
function exigirVeiculoSelecionado() {
  const veiculo = veiculoSelecionado();
  if (!veiculo) {
    window.location.href = 'veiculos.html';
  }
  return veiculo;
}