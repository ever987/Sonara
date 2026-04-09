require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const session = require('express-session');
const db = require('./config/db');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Configuración
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Sesión básica para mensajes de éxito/error
app.use(session({
    secret: 'sonara_ultra_secret',
    resave: false,
    saveUninitialized: false, // Cambiado a false para mejor control de login
    cookie: { maxAge: 1000 * 60 * 60 * 24 } // 24 horas
}));

app.use(async (req, res, next) => {
    res.locals.success = req.session.success || null;
    res.locals.error = req.session.error || null;
    res.locals.user = req.session.user || null;
    delete req.session.success;
    delete req.session.error;
    next();
});

// Rutas
const apiRoutes = require('./routes/api');
const webRoutes = require('./routes/web');
const authRoutes = require('./routes/auth');

app.use('/api', apiRoutes);  // Verifica que routes/api.js tenga module.exports = router;
app.use('/auth', authRoutes); // Verifica que routes/auth.js tenga module.exports = router;
app.use('/', webRoutes);     // Verifica que routes/web.js tenga module.exports = router;

app.set('io', io);

// Socket.io (Lógica de tiempo real)
io.on('connection', (socket) => {
    socket.on('quiz_answer_submitted', (data) => io.emit('quiz_answer_submitted', data));
});

const PORT = process.env.PORT || 3001;
const HOST = '0.0.0.0'; // Escuchar en todas las interfaces (permite acceso por IP)
server.listen(PORT, HOST, () => {
    console.log(`🚀 Sonara corriendo en http://10.0.35.249:${PORT}`);
});