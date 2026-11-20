// Rotas de gastos de um veículo, montadas em /api/veiculos/:veiculoId/gastos (ver vehicleRoutes.js).
// mergeParams: true deixa este router ler o :veiculoId definido no router pai. A lógica fica em controllers/expenseController.js.
const express = require('express');
const router = express.Router({ mergeParams: true });
const expenseController = require('../controllers/expenseController');
const authMiddleware = require('../middlewares/authMiddleware');

// Todas as rotas abaixo exigem login (token JWT válido)
router.use(authMiddleware);

// GET /api/veiculos/:veiculoId/gastos — lista os gastos (filtros opcionais: ?categoria=, ?mes=, ?ano=)
router.get('/', expenseController.listar);
// GET /api/veiculos/:veiculoId/gastos/resumo-categoria — total e quantidade de gastos por categoria (filtro opcional ?ano=)
router.get('/resumo-categoria', expenseController.resumoPorCategoria);
// GET /api/veiculos/:veiculoId/gastos/resumo-mensal — total gasto por mês nos últimos 12 meses
router.get('/resumo-mensal', expenseController.resumoMensal);
// POST /api/veiculos/:veiculoId/gastos — lança um gasto manual
router.post('/', expenseController.cadastrar);
// DELETE /api/veiculos/:veiculoId/gastos/:id — exclui um gasto (só os lançados manualmente)
router.delete('/:id', expenseController.excluir);

module.exports = router;