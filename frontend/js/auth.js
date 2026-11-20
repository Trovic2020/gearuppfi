// Script compartilhado por login.html e cadastro.html. Cada bloco só roda se o formulário
// dele existir na página (formLogin ou formCadastro).

// ===== LOGIN =====
const formLogin = document.getElementById('formLogin');
if (formLogin) {
  // Envia e-mail e senha; se der certo, salva o token e o usuário e vai para a tela de veículos
  formLogin.addEventListener('submit', async (evento) => {
    evento.preventDefault(); // impede o envio padrão do formulário (que recarregaria a página)
    esconderMensagem('mensagemLogin');

    const btn = document.getElementById('btnLogin');
    const email = document.getElementById('email').value.trim();
    const senha = document.getElementById('senha').value;

    // Desabilita o botão enquanto espera a API, para evitar envio duplicado
    btn.disabled = true;
    btn.textContent = 'Entrando...';

    try {
      const resposta = await AuthAPI.login({ email, senha });

      // Guarda a sessão: o token vai em todas as chamadas seguintes (api.js)
      localStorage.setItem('gearup_token', resposta.token);
      localStorage.setItem('gearup_usuario', JSON.stringify(resposta.usuario));

      window.location.href = 'veiculos.html';
    } catch (erro) {
      mostrarMensagem('mensagemLogin', erro.message, 'erro');
      btn.disabled = false;
      btn.textContent = 'Entrar';
    }
  });
}

// ===== CADASTRO =====
const formCadastro = document.getElementById('formCadastro');
if (formCadastro) {
  // Confere se as senhas coincidem, cria a conta e já entra logado
  formCadastro.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    esconderMensagem('mensagemCadastro');

    const btn = document.getElementById('btnCadastro');
    const nome = document.getElementById('nome').value.trim();
    const email = document.getElementById('email').value.trim();
    const telefone = document.getElementById('telefone').value.trim();
    const senha = document.getElementById('senha').value;
    const confirmarSenha = document.getElementById('confirmarSenha').value;

    if (senha !== confirmarSenha) {
      mostrarMensagem('mensagemCadastro', 'As senhas não coincidem.', 'erro');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Criando conta...';

    try {
      const resposta = await AuthAPI.cadastrar({ nome, email, telefone, senha });

      localStorage.setItem('gearup_token', resposta.token);
      localStorage.setItem('gearup_usuario', JSON.stringify(resposta.usuario));

      window.location.href = 'veiculos.html';
    } catch (erro) {
      mostrarMensagem('mensagemCadastro', erro.message, 'erro');
      btn.disabled = false;
      btn.textContent = 'Criar conta';
    }
  });
}

// ===== SE JÁ ESTIVER LOGADO, PULA DIRETO PRA TELA DE VEÍCULOS =====
// Vale para as duas telas (login e cadastro)
if (formLogin || formCadastro) {
  const token = localStorage.getItem('gearup_token');
  if (token) {
    window.location.href = 'veiculos.html';
  }
}