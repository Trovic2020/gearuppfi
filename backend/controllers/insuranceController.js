// Controller de SEGUROS do veículo (rotas em /api/veiculos/:veiculoId/seguros).
// Seguro com valor gera uma linha em gastos (categoria 'Seguro', origem_tipo = 'seguro'),
// datada pela data de contratação. A exclusão é soft delete (coluna ativo).
const pool = require('../config/database');

// Confere se o veículo pertence ao usuário logado (true/false)
async function veiculoPertenceAoUsuario(veiculoId, usuarioId) {
  const [veiculos] = await pool.query(
    'SELECT id FROM veiculos WHERE id = ? AND usuario_id = ?',
    [veiculoId, usuarioId]
  );
  return veiculos.length > 0;
}

// Calcula status de vencimento a partir de uma data
// Retorna os dias restantes e o status: Vencido, Vence em breve (até 30 dias) ou Em dia
function calcularStatusVencimento(dataVencimento) {
  // Zera as horas para contar dias inteiros entre hoje e o vencimento
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const vencimento = new Date(dataVencimento);
  vencimento.setHours(0, 0, 0, 0);

  // Diferença em milissegundos convertida para dias (negativo = já venceu)
  const diasRestantes = Math.round((vencimento - hoje) / (1000 * 60 * 60 * 24));

  let status = 'Em dia';
  if (diasRestantes < 0) status = 'Vencido';
  else if (diasRestantes <= 30) status = 'Vence em breve';

  return { dias_restantes: diasRestantes, status };
}

// ===== LISTAR SEGUROS DE UM VEÍCULO (com status calculado) =====
// Retorna os seguros ativos, do vencimento mais próximo para o mais distante
async function listar(req, res) {
  try {
    const { veiculoId } = req.params;

    const pertence = await veiculoPertenceAoUsuario(veiculoId, req.usuarioId);
    if (!pertence) {
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    const [seguros] = await pool.query(
      'SELECT * FROM seguros WHERE veiculo_id = ? AND ativo = TRUE ORDER BY data_vencimento ASC',
      [veiculoId]
    );

    // Acrescenta dias_restantes e status a cada seguro (calculados na hora, não ficam no banco)
    const comStatus = seguros.map(seguro => ({
      ...seguro,
      ...calcularStatusVencimento(seguro.data_vencimento)
    }));

    return res.json(comStatus);
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao listar seguros.' });
  }
}

// ===== CADASTRAR SEGURO =====
// Salva o seguro e, se tiver valor, lança o gasto em "Seguro"
async function cadastrar(req, res) {
  try {
    const { veiculoId } = req.params;
    const { seguradora, numero_apolice, data_contratacao, data_vencimento, valor, arquivo_pdf } = req.body;

    const pertence = await veiculoPertenceAoUsuario(veiculoId, req.usuarioId);
    if (!pertence) {
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    if (!seguradora || !data_contratacao || !data_vencimento) {
      return res.status(400).json({ erro: 'Seguradora, data de contratação e vencimento são obrigatórios.' });
    }

    const [resultado] = await pool.query(
      `INSERT INTO seguros (veiculo_id, seguradora, numero_apolice, data_contratacao, data_vencimento, valor, arquivo_pdf)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [veiculoId, seguradora, numero_apolice || null, data_contratacao, data_vencimento, valor || null, arquivo_pdf || null]
    );

    // Lança no controle financeiro, se tiver valor
    if (valor && valor > 0) {
      await pool.query(
        `INSERT INTO gastos (veiculo_id, categoria, descricao, valor, data_gasto, origem_tipo, origem_id)
         VALUES (?, 'Seguro', ?, ?, ?, 'seguro', ?)`,
        [veiculoId, `Seguro - ${seguradora}`, valor, data_contratacao, resultado.insertId]
      );
    }

    return res.status(201).json({
      mensagem: 'Seguro registrado com sucesso!',
      id: resultado.insertId
    });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao registrar seguro.' });
  }
}

// ===== EDITAR SEGURO =====
// Atualiza o seguro e mantém o gasto vinculado em sincronia
async function editar(req, res) {
  try {
    const { veiculoId, id } = req.params;
    const { seguradora, numero_apolice, data_contratacao, data_vencimento, valor, arquivo_pdf } = req.body;

    const pertence = await veiculoPertenceAoUsuario(veiculoId, req.usuarioId);
    if (!pertence) {
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    const [existentes] = await pool.query('SELECT id FROM seguros WHERE id = ? AND veiculo_id = ?', [id, veiculoId]);
    if (existentes.length === 0) {
      return res.status(404).json({ erro: 'Seguro não encontrado.' });
    }

    if (!seguradora || !data_contratacao || !data_vencimento) {
      return res.status(400).json({ erro: 'Seguradora, data de contratação e vencimento são obrigatórios.' });
    }

    await pool.query(
      `UPDATE seguros SET seguradora = ?, numero_apolice = ?, data_contratacao = ?, 
       data_vencimento = ?, valor = ?, arquivo_pdf = ? WHERE id = ? AND veiculo_id = ?`,
      [seguradora, numero_apolice || null, data_contratacao, data_vencimento, valor || null, arquivo_pdf || null, id, veiculoId]
    );

    // Mantém o gasto vinculado em sincronia: atualiza, cria (se agora tem valor) ou remove (se zerou)
    if (valor && valor > 0) {
      const [atualizado] = await pool.query(
        `UPDATE gastos SET descricao = ?, valor = ?, data_gasto = ? WHERE origem_tipo = 'seguro' AND origem_id = ?`,
        [`Seguro - ${seguradora}`, valor, data_contratacao, id]
      );
      // Nenhuma linha atualizada = o seguro ainda não tinha gasto (antes estava sem valor), então cria
      if (atualizado.affectedRows === 0) {
        await pool.query(
          `INSERT INTO gastos (veiculo_id, categoria, descricao, valor, data_gasto, origem_tipo, origem_id)
           VALUES (?, 'Seguro', ?, ?, ?, 'seguro', ?)`,
          [veiculoId, `Seguro - ${seguradora}`, valor, data_contratacao, id]
        );
      }
    } else {
      await pool.query(`DELETE FROM gastos WHERE origem_tipo = 'seguro' AND origem_id = ?`, [id]);
    }

    return res.json({ mensagem: 'Seguro atualizado com sucesso!' });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao atualizar seguro.' });
  }
}

// ===== EXCLUIR SEGURO =====
// Soft delete (ativo = FALSE): o seguro some da lista, mas continua no banco.
// Também remove o gasto e o alerta pendente ligados a ele.
async function excluir(req, res) {
  try {
    const { veiculoId, id } = req.params;

    const pertence = await veiculoPertenceAoUsuario(veiculoId, req.usuarioId);
    if (!pertence) {
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    const [existentes] = await pool.query('SELECT id FROM seguros WHERE id = ? AND veiculo_id = ?', [id, veiculoId]);
    if (existentes.length === 0) {
      return res.status(404).json({ erro: 'Seguro não encontrado.' });
    }

    // Soft delete: só marca como inativo
    await pool.query('UPDATE seguros SET ativo = FALSE WHERE id = ? AND veiculo_id = ?', [id, veiculoId]);

    // Seguro removido não conta mais nos gastos nem deixa alerta pendente para trás
    await pool.query(`DELETE FROM gastos WHERE origem_tipo = 'seguro' AND origem_id = ?`, [id]);
    await pool.query(
      `DELETE FROM alertas WHERE origem_tipo = 'seguro' AND origem_id = ? AND status = 'Pendente'`,
      [id]
    );

    return res.json({ mensagem: 'Seguro removido com sucesso!' });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao remover seguro.' });
  }
}

module.exports = { listar, cadastrar, editar, excluir };