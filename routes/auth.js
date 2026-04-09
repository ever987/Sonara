const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const db = require('../config/db');

router.get('/login', (req, res) => {
    // Si ya está logueado, lo mandamos al inicio en lugar de mostrar login de nuevo
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('login', { error: req.session.error, success: req.session.success });
});

router.post('/login', authController.login);

router.get('/guest', authController.guestLogin); // Nueva ruta para el modo invitado

router.get('/logout', async (req, res) => {
    const user = req.session.user;
    // Si es un invitado, lo borramos de la base de datos antes de cerrar sesión
    if (user && user.role === 'guest') {
        try { await db.query('DELETE FROM users WHERE id = ?', [user.id]); } 
        catch (err) { console.error('Error al limpiar invitado:', err); }
    }
    req.session.destroy(() => {
        res.redirect('/auth/login');
    });
});

router.get('/register', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('register', { error: req.session.error, success: req.session.success });
});

router.post('/register', authController.register); // Nueva ruta para el envío del registro

module.exports = router;