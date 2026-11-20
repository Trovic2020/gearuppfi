// Rotas de relatórios de um veículo, montadas em /api/veiculos/:veiculoId/relatorios (ver vehicleRoutes.js).
// mergeParams: true deixa este router ler o :veiculoId definido no router pai. A lógica fica em controllers/reportController.js.
const express = require('express');
const router = express.Router({ mergeParams: true });
const reportController = require('../controllers/reportController');
const authMiddleware = require('../middlewares/authMiddleware');

// Todas as rotas abaixo exigem login (token JWT válido)
router.use(authMiddleware);

// GET /api/veiculos/:veiculoId/relatorios/completo — gera e baixa o relatório completo do veículo em PDF
router.get('/completo', reportController.gerarRelatorioCompleto);

module.exports = router;