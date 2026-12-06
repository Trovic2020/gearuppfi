// ===================== CONTROLLER =====================
// O controller é responsável pela lógica de cada rota.
// Ele recebe a requisição (req), busca ou salva os dados
// no banco de dados e devolve a resposta (res) para o usuário.
// As rotas apenas dizem QUAL controller chamar;
// o controller diz O QUE fazer.
// ======================================================

// Controller de ALERTAS do veículo (rotas em /api/veiculos/:veiculoId/alertas).
// Os alertas não são criados quando um pneu, seguro ou documento é gravado: eles são
// gerados sob demanda por gerarAlertasDoVeiculo, que roda ao listar os alertas e ao
// carregar o dashboard (dashboardController).
const pool = require('../config/database');

// Confere se o veículo pertence ao usuário logado. Retorna o veículo (com a quilometragem) ou null
async function veiculoPertenceAoUsuario(veiculoId, usuarioId) {
  const [veiculos] = await pool.query(
    'SELECT id, quilometragem_atual FROM veiculos WHERE id = ? AND usuario_id = ?',
    [veiculoId, usuarioId]
  );
  return veiculos.length > 0 ? veiculos[0] : null;
}

// Alerta crítico = situação já estourou (pneu no fim da vida útil, seguro/documento vencido)
// A checagem é feita pelo texto do título, então os títulos montados em gerarAlertasDoVeiculo
// precisam continuar usando "precisa ser trocado" e "vencido" para este teste funcionar.
function ehCritico(titulo) {
  return titulo.includes('precisa ser trocado') || titulo.includes('vencido');
}

// ===== CRIA OU ATUALIZA O ALERTA DE UMA ORIGEM (pneu, seguro ou documento) =====
// Se o usuário já resolveu/ignorou o alerta dessa origem, não recria — só cria de novo
// quando a situação piora (ex: "vence em 10 dias" virou "vencido").
async function salvarAlerta(veiculoId, tipoAlerta, origemTipo, origemId, titulo, descricao, dataReferencia) {
  const [existentes] = await pool.query(
    `SELECT id, status, titulo FROM alertas
     WHERE veiculo_id = ? AND origem_tipo = ? AND origem_id = ?
     ORDER BY id DESC LIMIT 1`,
    [veiculoId, origemTipo, origemId]
  );
  const ultimo = existentes[0]; // alerta mais recente desta origem (ou undefined se nunca houve)

  // Já existe um alerta pendente: só atualiza o texto (ex: "vence em 12 dias" -> "vence em 11 dias")
  if (ultimo && ultimo.status === 'Pendente') {
    await pool.query('UPDATE alertas SET titulo = ?, descricao = ? WHERE id = ?', [titulo, descricao, ultimo.id]);
    return;
  }

  // O último alerta foi resolvido/ignorado: não cria outro, a não ser que a situação
  // tenha piorado agora (o novo título é crítico e o antigo não era)
  if (ultimo && !(ehCritico(titulo) && !ehCritico(ultimo.titulo))) {
    return;
  }

  // Sem alerta anterior (ou situação piorou): cria um novo, com data de referência = hoje se não vier uma
  await pool.query(
    `INSERT INTO alertas (veiculo_id, tipo_alerta, titulo, descricao, data_referencia, origem_tipo, origem_id)
     VALUES (?, ?, ?, ?, COALESCE(?, CURDATE()), ?, ?)`,
    [veiculoId, tipoAlerta, titulo, descricao, dataReferencia, origemTipo, origemId]
  );
}

// ===== GERA/ATUALIZA ALERTAS DE UM VEÍCULO (chamada interna, reutilizável) =====
// Verifica pneus (80% ou mais da vida útil), seguros e documentos (vencidos ou vencendo em até 30 dias)
// e cria/atualiza um alerta para cada situação. Roda ao listar os alertas e ao carregar o dashboard.
async function gerarAlertasDoVeiculo(veiculoId, quilometragemAtual) {
  // --- PNEUS ---
  const [pneus] = await pool.query(
    'SELECT * FROM pneus WHERE veiculo_id = ? AND ativo = TRUE',
    [veiculoId]
  );

  for (const pneu of pneus) {
    const kmRodados = quilometragemAtual - pneu.quilometragem_instalacao;
    const percentual = (kmRodados / pneu.vida_util_km) * 100;

    if (percentual >= 80) {
      const titulo = percentual >= 100
        ? `Pneu ${pneu.marca} (${pneu.posicao}) precisa ser trocado`
        : `Pneu ${pneu.marca} (${pneu.posicao}) está próximo do fim da vida útil`;

      await salvarAlerta(veiculoId, 'Pneus', 'pneu', pneu.id, titulo, `${percentual.toFixed(1)}% da vida útil consumida.`, null);
    }
  }

  // --- SEGUROS ---
  const [seguros] = await pool.query(
    'SELECT * FROM seguros WHERE veiculo_id = ? AND ativo = TRUE',
    [veiculoId]
  );

  for (const seguro of seguros) {
    // Zera as horas das duas datas para contar dias inteiros (negativo = já venceu)
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const vencimento = new Date(seguro.data_vencimento);
    vencimento.setHours(0, 0, 0, 0);
    const diasRestantes = Math.round((vencimento - hoje) / (1000 * 60 * 60 * 24));

    if (diasRestantes <= 30) {
      const titulo = diasRestantes < 0
        ? `Seguro ${seguro.seguradora} está vencido`
        : `Seguro ${seguro.seguradora} vence em ${diasRestantes} dia(s)`;

      await salvarAlerta(veiculoId, 'Seguro', 'seguro', seguro.id, titulo, `Vencimento em ${seguro.data_vencimento}`, seguro.data_vencimento);
    }
  }

  // --- DOCUMENTOS COM VENCIMENTO ---
  const [documentos] = await pool.query(
    'SELECT * FROM documentos WHERE veiculo_id = ? AND data_vencimento IS NOT NULL',
    [veiculoId]
  );

  for (const doc of documentos) {
    // Mesmo cálculo de dias restantes usado nos seguros
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const vencimento = new Date(doc.data_vencimento);
    vencimento.setHours(0, 0, 0, 0);
    const diasRestantes = Math.round((vencimento - hoje) / (1000 * 60 * 60 * 24));

    if (diasRestantes <= 30) {
      const titulo = diasRestantes < 0
        ? `Documento ${doc.tipo_documento} está vencido`
        : `Documento ${doc.tipo_documento} vence em ${diasRestantes} dia(s)`;

      await salvarAlerta(veiculoId, 'Documento', 'documento', doc.id, titulo, `Vencimento em ${doc.data_vencimento}`, doc.data_vencimento);
    }
  }
}

// ===== LISTAR ALERTAS (gera antes de listar, pra estar sempre atualizado) =====
// Retorna os alertas do veículo, do mais recente para o mais antigo (filtro opcional ?status=)
async function listar(req, res) {
  try {
    const { veiculoId } = req.params;
    const { status } = req.query;

    const veiculo = await veiculoPertenceAoUsuario(veiculoId, req.usuarioId);
    if (!veiculo) {
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    await gerarAlertasDoVeiculo(veiculoId, veiculo.quilometragem_atual);

    // Monta o SQL aos poucos: o filtro de status só entra se vier na query string
    let sql = 'SELECT * FROM alertas WHERE veiculo_id = ?';
    const params = [veiculoId];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    sql += ' ORDER BY criado_em DESC';

    const [alertas] = await pool.query(sql, params);
    return res.json(alertas);
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao listar alertas.' });
  }
}

// ===== MARCAR ALERTA COMO RESOLVIDO OU IGNORADO =====
// Recebe o novo status no body (Pendente, Resolvido ou Ignorado) e salva no alerta
async function atualizarStatus(req, res) {
  try {
    const { veiculoId, id } = req.params;
    const { status } = req.body;

    const veiculo = await veiculoPertenceAoUsuario(veiculoId, req.usuarioId);
    if (!veiculo) {
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    if (!['Pendente', 'Resolvido', 'Ignorado'].includes(status)) {
      return res.status(400).json({ erro: 'Status inválido.' });
    }

    // O alerta precisa ser deste veículo (impede alterar alerta de outro veículo pelo id)
    const [alertas] = await pool.query('SELECT id FROM alertas WHERE id = ? AND veiculo_id = ?', [id, veiculoId]);
    if (alertas.length === 0) {
      return res.status(404).json({ erro: 'Alerta não encontrado.' });
    }

    await pool.query('UPDATE alertas SET status = ? WHERE id = ? AND veiculo_id = ?', [status, id, veiculoId]);

    return res.json({ mensagem: 'Status do alerta atualizado com sucesso!' });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao atualizar status do alerta.' });
  }
}

// gerarAlertasDoVeiculo também é exportada para o dashboardController usar
module.exports = { listar, atualizarStatus, gerarAlertasDoVeiculo };