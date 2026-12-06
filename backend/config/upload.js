// ===================== UPLOAD =====================
// Configura o envio de arquivos para o servidor usando o Multer.
// Define em qual pasta os arquivos serão salvos e
// qual nome cada arquivo vai receber (para não repetir nomes).
// ==================================================

// Configuração do multer para o upload de DOCUMENTOS do veículo (PDF, JPG ou PNG, até 10 MB).
// Usado em routes/documentRoutes.js como upload.single('arquivo'): o multer grava o arquivo
// no disco e preenche req.file antes de o controller rodar.
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Garante que a pasta uploads/documentos existe
const pastaDestino = path.join(__dirname, '..', 'uploads', 'documentos');
if (!fs.existsSync(pastaDestino)) {
  fs.mkdirSync(pastaDestino, { recursive: true });
}

// diskStorage: salva o arquivo em disco (cb = callback do multer: cb(erro, valor))
const storage = multer.diskStorage({
  // Pasta onde o arquivo enviado será salvo
  destination: (req, file, cb) => {
    cb(null, pastaDestino);
  },
  // Nome com que o arquivo será salvo no disco
  filename: (req, file, cb) => {
    // Nome aleatório e impossível de adivinhar: a pasta /uploads é pública, então o link do
    // arquivo é a única "senha" dele. O nome original fica salvo no banco (nome_arquivo).
    const extensao = path.extname(file.originalname).toLowerCase();
    const nomeUnico = `${crypto.randomBytes(16).toString('hex')}${extensao}`;
    cb(null, nomeUnico);
  }
});

// Só aceita PDF, JPG e PNG (conferido pelo tipo MIME informado no envio)
const filtroArquivo = (req, file, cb) => {
  const tiposPermitidos = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
  if (tiposPermitidos.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Tipo de arquivo não permitido. Envie apenas PDF, JPG ou PNG.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter: filtroArquivo,
  limits: { fileSize: 10 * 1024 * 1024 } // 10 MB máximo
});

module.exports = upload;