// Ponto de entrada da API do GearUp (npm start / npm run dev).
// Configura os middlewares globais, serve os arquivos enviados e monta os grupos de rotas.
const express = require('express');
const cors = require('cors');
require('dotenv').config(); // carrega as variáveis do backend/.env em process.env

const app = express();

// Middlewares globais
// CORS: libera o frontend (FRONTEND_URL) a chamar a API; sem a variável, aceita qualquer origem
const corsOptions = { origin: process.env.FRONTEND_URL || '*', optionsSuccessStatus: 200 }; app.use(cors(corsOptions));
app.use(express.json()); // lê o corpo das requisições em JSON para req.body
app.use(express.urlencoded({ extended: true })); // lê corpo de formulário (application/x-www-form-urlencoded); uploads com arquivo são lidos pelo multer

// Rota de teste: GET /api/health confirma que a API está no ar (não exige login)
app.get('/api/health', (req, res) => {
  res.json({ status: 'GearUp API rodando 🚗' });
});

// Servir arquivos de upload (documentos, fotos)
// Atenção: a pasta é pública (sem login). Os nomes aleatórios dos arquivos são a proteção
// (ver config/upload.js). O caminho 'uploads' é relativo à pasta de onde o node foi iniciado
app.use('/uploads', express.static('uploads'));

// Rotas
// /api/auth: cadastro, login e perfil
app.use('/api/auth', require('./routes/authRoutes'));

// /api/veiculos: veículos e todos os módulos por veículo (/api/veiculos/:veiculoId/...)
app.use('/api/veiculos', require('./routes/vehicleRoutes'));
// /api/oficinas: oficinas do usuário (não ficam presas a um veículo)
app.use('/api/oficinas', require('./routes/workshopRoutes'));

const PORT = process.env.PORT || 3000;
// Inicia o servidor HTTP na porta configurada
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});