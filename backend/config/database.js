// ===================== DATABASE =====================
// Configura a conexão com o banco de dados MySQL.
// Os controllers importam esta conexão sempre que
// precisam buscar, salvar, editar ou excluir dados.
// ====================================================

// Conexão com o MySQL, compartilhada por todos os controllers.
// Usa a versão com Promises do mysql2, então as consultas são feitas com await:
//   const [linhas] = await pool.query('SELECT ... WHERE id = ?', [id]);
// Os "?" são preenchidos pelo mysql2 a partir do array (protege contra SQL injection).
const mysql = require('mysql2/promise');
require('dotenv').config();

// Pool = conjunto de conexões reaproveitadas, em vez de abrir uma conexão nova por requisição
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true, // se as 10 conexões estiverem ocupadas, espera uma liberar
  connectionLimit: 10,      // no máximo 10 conexões abertas ao mesmo tempo
  queueLimit: 0             // fila de espera sem limite
});

// Testa a conexão ao iniciar (só registra no console; a API sobe mesmo se o banco falhar)
pool.getConnection()
  .then(conn => {
    console.log('✅ Conectado ao banco de dados MySQL');
    conn.release();
  })
  .catch(err => {
    console.error('❌ Erro ao conectar ao banco de dados:', err.message);
  });

module.exports = pool;