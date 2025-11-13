// ==============================================
// BLOG DE RECEITAS 3 - com upload real de imagens
// ==============================================

const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const fs = require('fs/promises');
const multer = require('multer');
const path = require('path');
const app = express();

const DB_FILE = 'db.json';

// ==============================
// Funções para ler/escrever DB
// ==============================
async function lerDB() {
  try {
    const data = await fs.readFile(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.log(`Criando arquivo ${DB_FILE} com dados iniciais.`);
      const inicial = { usuarios: [], receitas: [] };
      await escreverDB(inicial);
      return inicial;
    } else {
      console.error('Erro ao ler DB:', error.message);
      return { usuarios: [], receitas: [] };
    }
  }
}

async function escreverDB(data) {
  await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ==============================
// Configuração do upload (Multer)
// ==============================
const uploadDir = path.join(__dirname, 'public', 'uploads');
import_fs = require('fs');
if (!import_fs.existsSync(uploadDir)) import_fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    const tiposPermitidos = /jpeg|jpg|png|gif/;
    const mimetype = tiposPermitidos.test(file.mimetype);
    const extname = tiposPermitidos.test(path.extname(file.originalname).toLowerCase());
    if (mimetype && extname) return cb(null, true);
    cb(new Error('Apenas arquivos de imagem (JPG, PNG, GIF) são permitidos.'));
  }
});

// ==============================
// Middlewares e Configurações
// ==============================
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

app.use(session({
  secret: 'segredo123',
  resave: false,
  saveUninitialized: true
}));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static('public'));

app.use(async (req, res, next) => {
  req.db = await lerDB();
  res.locals.mensagem = req.session.message;
  delete req.session.message;
  res.locals.usuarioLogado = req.session.usuario;
  next();
});

function checarLogin(req, res, next) {
  if (req.session.usuario) return next();
  req.session.message = { tipo: 'erro', texto: 'Você precisa estar logado para acessar esta página.' };
  res.redirect('/login');
}

// ==============================
// ROTAS PRINCIPAIS
// ==============================
app.get('/', async (req, res) => {
  const receitas = req.db.receitas.map((r, index) => ({ ...r, id: index }));
  const receitasRecentes = receitas
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 6);
  res.render('index', { receitasRecentes });
});

app.get('/login', (req, res) => res.render('login'));
app.get('/cadastro', (req, res) => res.render('cadastro'));
app.get('/postar', checarLogin, (req, res) => res.render('postar'));
app.get('/receitas', (req, res) => {
  const receitas = req.db.receitas.map((r, index) => ({ ...r, id: index }));
  res.render('receitas', { receitas });
});
app.get('/historico', checarLogin, (req, res) => {
  const usuario = req.session.usuario;
  const receitas = req.db.receitas
    .map((r, index) => ({ ...r, id: index }))
    .filter(r => r.autor === usuario);
  res.render('historico', { receitas });
});
app.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) console.error(err);
    res.redirect('/');
  });
});

// ==============================
// ROTAS POST
// ==============================
app.post('/cadastro', async (req, res) => {
  const { usuario, senha } = req.body;
  let db = req.db;

  if (db.usuarios.find(u => u.usuario === usuario)) {
    req.session.message = { tipo: 'erro', texto: 'Usuário já existe. Tente outro nome.' };
    return res.redirect('/cadastro');
  }

  const hash = await bcrypt.hash(senha, 10);
  db.usuarios.push({ usuario, senha: hash });
  await escreverDB(db);

  req.session.message = { tipo: 'sucesso', texto: 'Cadastro realizado! Faça login abaixo.' };
  res.redirect('/login');
});

app.post('/login', async (req, res) => {
  const { usuario, senha } = req.body;
  const user = req.db.usuarios.find(u => u.usuario === usuario);

  if (!user) {
    req.session.message = { tipo: 'erro', texto: 'Usuário não encontrado.' };
    return res.redirect('/login');
  }

  const senhaCorreta = await bcrypt.compare(senha, user.senha);
  if (!senhaCorreta) {
    req.session.message = { tipo: 'erro', texto: 'Senha incorreta!' };
    return res.redirect('/login');
  }

  req.session.usuario = user.usuario;
  req.session.message = { tipo: 'sucesso', texto: `Bem-vindo, ${user.usuario}!` };
  res.redirect('/');
});

// --- POSTAR RECEITA (com upload real)
app.post('/postar', checarLogin, upload.single('imagem'), async (req, res) => {
  const { titulo, descricao } = req.body;
  const autor = req.session.usuario;
  const createdAt = new Date().toISOString();
  let db = req.db;

  let imagemPath = '';
  if (req.file) imagemPath = '/uploads/' + req.file.filename;

  db.receitas.push({ titulo, descricao, autor, imagem: imagemPath, createdAt, comentarios: [] });
  await escreverDB(db);

  req.session.message = { tipo: 'sucesso', texto: `Receita "${titulo}" postada com sucesso!` };
  res.redirect('/historico');
});

// --- COMENTAR RECEITA ---
app.post('/comentar/:id', checarLogin, async (req, res) => {
  const id = parseInt(req.params.id);
  const { comentario } = req.body;
  let db = req.db;

  if (id >= 0 && id < db.receitas.length) {
    db.receitas[id].comentarios.push({
      usuario: req.session.usuario,
      texto: comentario,
      createdAt: new Date().toISOString()
    });
    await escreverDB(db);
    req.session.message = { tipo: 'sucesso', texto: 'Comentário adicionado!' };
  } else {
    req.session.message = { tipo: 'erro', texto: 'Receita não encontrada.' };
  }

  res.redirect('/receitas');
});

// ==============================
// INICIAR SERVIDOR
// ==============================
const PORT = process.env.PORT || 3000;
app.listen(PORT,() => {
  console.log(`Servidor rodando com upload! Acesse: http://localhost:${PORT}`);
});
