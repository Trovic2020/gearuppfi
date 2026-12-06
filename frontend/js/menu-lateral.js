// Monta o menu lateral das telas de um veículo: nome e placa do veículo e os links das telas.
// paginaAtiva é o arquivo da tela atual, que fica destacado no menu.
function renderizarMenuLateral(paginaAtiva) {
  const veiculo = exigirVeiculoSelecionado();
  if (!veiculo) return; // sem veículo, exigirVeiculoSelecionado já está redirecionando

  // Telas do menu, na ordem em que aparecem. Para adicionar uma tela, inclua um item aqui
  const itens = [
    { pagina: 'dashboard.html', label: '📊 Dashboard' },
    { pagina: 'manutencoes.html', label: '🔧 Manutenções' },
    { pagina: 'abastecimentos.html', label: '⛽ Abastecimentos' },
    { pagina: 'pneus.html', label: '🛞 Pneus' },
    { pagina: 'seguros.html', label: '🛡️ Seguro' },
    { pagina: 'documentos.html', label: '📄 Documentos' },
    { pagina: 'financeiro.html', label: '💰 Financeiro' },
    { pagina: 'alertas.html', label: '🔔 Alertas' },
    { pagina: 'saude.html', label: '❤️ Saúde do Veículo' },
    { pagina: 'oficinas.html', label: '🏭 Oficinas' }
  ];

  const html = `
    <div class="menu-lateral-veiculo">
      <h4>${escaparHtml(veiculo.marca)} ${escaparHtml(veiculo.modelo)}</h4>
      <p>${escaparHtml(veiculo.placa)}</p>
      <a href="veiculos.html">← Trocar veículo</a>
    </div>
    <nav>
      ${itens.map(item => `
        <a href="${item.pagina}" class="${item.pagina === paginaAtiva ? 'ativo' : ''}">${item.label}</a>
      `).join('')}
    </nav>
  `;

  // A página precisa ter um elemento com id="menuLateral" para receber o menu
  document.getElementById('menuLateral').innerHTML = html;
}