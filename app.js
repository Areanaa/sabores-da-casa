// Importar bibliotecas
const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');

const app = express();

// Configurações
app.use(bodyParser.urlencoded({ extended: true }));

app.use(session({
    secret: 'segredo123', 
    resave: false,
    saveUninitialized: true
}));

app.set('view engine', 'ejs');      // Configura EJS
app.use(express.static('public'));  // Permite usar CSS e imagens

// Arrays para guardar usuários e receitas (temporário, sem banco de dados)
const usuarios = [];
const receitas = [];

// --- Middleware para checar login ---
function checarLogin(req, res, next) {
    if (req.session.usuario) {
        next(); // usuário logado, continua
    } else {
        res.send('Você precisa estar logado para acessar esta página. <a href="/login">Login</a>');
    }
}

// --- ROTAS ---

// Página inicial
app.get('/', (req, res) => {
    res.render('index', { usuarioLogado: req.session.usuario });
});

// Logout
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

// Mostrar página de cadastro
app.get('/cadastro', (req, res) => {
    res.render('cadastro');  // views/cadastro.ejs
});

// Receber dados do formulário de cadastro
app.post('/cadastro', async (req, res) => {
    const { usuario, senha } = req.body;

    if (usuarios.find(u => u.usuario === usuario)) {
        return res.send('Usuário já existe! <a href="/cadastro">Tente novamente</a>');
    }

    const hash = await bcrypt.hash(senha, 10);
    usuarios.push({ usuario, senha: hash });

    res.send('Cadastro realizado com sucesso! <a href="/login">Login</a>');
});

// Mostrar página de login
app.get('/login', (req, res) => {
    res.render('login'); // views/login.ejs
});

// Receber dados do formulário de login
app.post('/login', async (req, res) => {
    const { usuario, senha } = req.body;
    const user = usuarios.find(u => u.usuario === usuario);

    if (!user) {
        return res.send('Usuário não encontrado! <a href="/login">Tente novamente</a>');
    }

    const senhaCorreta = await bcrypt.compare(senha, user.senha);
    if (!senhaCorreta) {
        return res.send('Senha incorreta! <a href="/login">Tente novamente</a>');
    }

    req.session.usuario = user.usuario;
    res.redirect('/');
});

// Mostrar página de postar receita (protegida)
app.get('/postar', checarLogin, (req, res) => {
    res.render('postar'); // views/postar.ejs
});

// Receber dados do formulário de postar receita
app.post('/postar', checarLogin, (req, res) => {
    const { titulo, descricao } = req.body;
    const autor = req.session.usuario;

    receitas.push({ titulo, descricao, autor });

    res.send(`Receita "${titulo}" postada com sucesso por ${autor}! <a href="/postar">Postar outra</a>`);
});

// Página de receitas
app.get('/receitas', (req, res) => {
    res.render('receitas', { receitas, usuarioLogado: req.session.usuario });
});

// Comentar em uma receita
app.post('/comentar/:id', checarLogin, (req, res) => {
    const id = req.params.id;
    const { comentario } = req.body;

    if (!receitas[id].comentarios) {
        receitas[id].comentarios = [];
    }

    receitas[id].comentarios.push({
        usuario: req.session.usuario,
        texto: comentario
    });

    res.redirect('/receitas');
});

// --- INICIAR SERVIDOR ---
// --- INICIAR SERVIDOR ---
app.listen(3000, () => {
    console.log('Servidor rodando! Acesse em: http://localhost:3000' );
});

