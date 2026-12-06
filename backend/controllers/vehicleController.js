// Controller de VEÍCULOS (rotas em /api/veiculos).
// Todas as consultas filtram por usuario_id = req.usuarioId, então cada usuário só vê e altera
// os próprios veículos. A exclusão é soft delete (coluna ativo), para não perder o histórico.
const pool = require('../config/database');
const fs = require('fs');
const path = require('path');

// ===== LISTAR TODOS OS VEÍCULOS DO USUÁRIO LOGADO =====
// Retorna só os veículos ativos (os excluídos ficam escondidos), do mais novo para o mais antigo
async function listar(req, res) {
  try {
    const [veiculos] = await pool.query(
      'SELECT * FROM veiculos WHERE usuario_id = ? AND ativo = TRUE ORDER BY criado_em DESC',
      [req.usuarioId]
    );
    return res.json(veiculos);
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao listar veículos.' });
  }
}

// ===== CADASTRAR NOVO VEÍCULO =====
// Cria o veículo. Se a placa for de um veículo excluído do mesmo usuário, reativa esse veículo
async function cadastrar(req, res) {
  try {
    const {
      marca, modelo, ano_fabricacao, ano_modelo, cor, placa,
      quilometragem_atual, tipo_combustivel, data_aquisicao,
      valor_compra, chassi, renavam, foto_url
    } = req.body;

    if (!marca || !modelo || !placa || !tipo_combustivel) {
      return res.status(400).json({ erro: 'Marca, modelo, placa e tipo de combustível são obrigatórios.' });
    }

    // Verifica se já existe essa placa para esse usuário (ativo ou excluído)
    const [existentes] = await pool.query(
      'SELECT id, ativo FROM veiculos WHERE usuario_id = ? AND placa = ?',
      [req.usuarioId, placa]
    );
    if (existentes.length > 0 && existentes[0].ativo) {
      return res.status(409).json({ erro: 'Você já possui um veículo cadastrado com essa placa.' });
    }

    // A placa pertence a um veículo excluído (soft delete): reativa ele com os dados novos,
    // já que o banco não permite duas linhas com a mesma placa para o mesmo usuário
    if (existentes.length > 0) {
      await pool.query(
        `UPDATE veiculos SET
          marca = ?, modelo = ?, ano_fabricacao = ?, ano_modelo = ?, cor = ?,
          quilometragem_atual = ?, tipo_combustivel = ?, data_aquisicao = ?, valor_compra = ?,
          chassi = ?, renavam = ?, ativo = TRUE
         WHERE id = ?`,
        [
          marca, modelo, ano_fabricacao || null, ano_modelo || null, cor || null,
          quilometragem_atual || 0, tipo_combustivel, data_aquisicao || null, valor_compra || null,
          chassi || null, renavam || null, existentes[0].id
        ]
      );
      return res.status(201).json({
        mensagem: 'Veículo cadastrado com sucesso! (o histórico anterior desta placa foi restaurado)',
        id: existentes[0].id
      });
    }

    // Placa nova: cria o veículo. Campos opcionais vazios viram null (quilometragem vira 0)
    const [resultado] = await pool.query(
      `INSERT INTO veiculos 
        (usuario_id, marca, modelo, ano_fabricacao, ano_modelo, cor, placa, 
         quilometragem_atual, tipo_combustivel, data_aquisicao, valor_compra, 
         chassi, renavam, foto_url) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.usuarioId, marca, modelo, ano_fabricacao || null, ano_modelo || null,
        cor || null, placa, quilometragem_atual || 0, tipo_combustivel,
        data_aquisicao || null, valor_compra || null, chassi || null,
        renavam || null, foto_url || null
      ]
    );

    return res.status(201).json({
      mensagem: 'Veículo cadastrado com sucesso!',
      id: resultado.insertId
    });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao cadastrar veículo.' });
  }
}

// ===== EDITAR VEÍCULO =====
// Atualiza os dados do veículo. A foto tem rota própria (atualizarFoto)
async function editar(req, res) {
  try {
    const { id } = req.params;
    const {
      marca, modelo, ano_fabricacao, ano_modelo, cor, placa,
      quilometragem_atual, tipo_combustivel, data_aquisicao
    } = req.body;

    // Confirma que o veículo pertence ao usuário logado
    const [veiculos] = await pool.query(
      'SELECT * FROM veiculos WHERE id = ? AND usuario_id = ?',
      [id, req.usuarioId]
    );
    if (veiculos.length === 0) {
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    if (!marca || !modelo || !placa || !tipo_combustivel) {
      return res.status(400).json({ erro: 'Marca, modelo, placa e tipo de combustível são obrigatórios.' });
    }

    // A placa não pode repetir a de outro veículo do usuário (ativo ou excluído): o banco tem
    // UNIQUE (usuario_id, placa) e, sem esta checagem, o UPDATE falharia com erro 500
    const [mesmaPlaca] = await pool.query(
      'SELECT id FROM veiculos WHERE usuario_id = ? AND placa = ? AND id <> ?',
      [req.usuarioId, placa, id]
    );
    if (mesmaPlaca.length > 0) {
      return res.status(409).json({ erro: 'Já existe outro veículo seu (ativo ou excluído) com essa placa.' });
    }

    // Campos que não vieram na requisição mantêm o valor atual (a foto tem rota própria e nunca muda aqui)
    // manter(campo): não veio no body -> valor atual do banco; veio vazio -> null; veio preenchido -> valor novo
    const atual = veiculos[0];
    const manter = (campo) => (req.body[campo] !== undefined ? req.body[campo] || null : atual[campo]);

    await pool.query(
      `UPDATE veiculos SET
        marca = ?, modelo = ?, ano_fabricacao = ?, ano_modelo = ?, cor = ?,
        placa = ?, quilometragem_atual = ?, tipo_combustivel = ?,
        data_aquisicao = ?, valor_compra = ?, chassi = ?, renavam = ?
       WHERE id = ? AND usuario_id = ?`,
      [
        marca, modelo, ano_fabricacao || null, ano_modelo || null, cor || null,
        placa, quilometragem_atual || 0, tipo_combustivel, data_aquisicao || null,
        manter('valor_compra'), manter('chassi'), manter('renavam'),
        id, req.usuarioId
      ]
    );

    return res.json({ mensagem: 'Veículo atualizado com sucesso!' });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao atualizar veículo.' });
  }
}

// ===== UPLOAD/ATUALIZAÇÃO DA FOTO DO VEÍCULO =====
// Recebe a imagem pelo multer, apaga a foto antiga do disco e salva o novo caminho no banco
async function atualizarFoto(req, res) {
  try {
    const { id } = req.params;

    const [veiculos] = await pool.query(
      'SELECT * FROM veiculos WHERE id = ? AND usuario_id = ?',
      [id, req.usuarioId]
    );

    if (veiculos.length === 0) {
      // O multer já gravou a imagem no disco: apaga para não deixar arquivo solto
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    if (!req.file) {
      return res.status(400).json({ erro: 'Nenhuma imagem foi enviada.' });
    }

    // Remove a foto antiga do disco, se existir, pra não acumular arquivos órfãos
    const fotoAntiga = veiculos[0].foto_url;
    if (fotoAntiga) {
      const caminhoAntigo = path.join(__dirname, '..', 'uploads', 'veiculos', path.basename(fotoAntiga));
      if (fs.existsSync(caminhoAntigo)) {
        fs.unlinkSync(caminhoAntigo);
      }
    }

    // Caminho público da nova foto (servido por express.static em /uploads)
    const novaFotoUrl = `/uploads/veiculos/${req.file.filename}`;

    await pool.query(
      'UPDATE veiculos SET foto_url = ? WHERE id = ? AND usuario_id = ?',
      [novaFotoUrl, id, req.usuarioId]
    );

    return res.json({
      mensagem: 'Foto atualizada com sucesso!',
      foto_url: novaFotoUrl
    });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao atualizar foto.' });
  }
}

// ===== EXCLUIR VEÍCULO (soft delete) =====
// Marca como inativo (ativo = FALSE) em vez de apagar, preservando o histórico
async function excluir(req, res) {
  try {
    const { id } = req.params;

    const [veiculos] = await pool.query(
      'SELECT id FROM veiculos WHERE id = ? AND usuario_id = ?',
      [id, req.usuarioId]
    );
    if (veiculos.length === 0) {
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    // Soft delete: apenas marca como inativo, preservando o histórico
    await pool.query(
      'UPDATE veiculos SET ativo = FALSE WHERE id = ? AND usuario_id = ?',
      [id, req.usuarioId]
    );

    return res.json({ mensagem: 'Veículo removido com sucesso!' });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao remover veículo.' });
  }
}

module.exports = {
  listar,
  cadastrar,
  editar,
  atualizarFoto,
  excluir
};