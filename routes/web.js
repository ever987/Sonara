const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const db = require('../config/db');

// Middleware para verificar si el usuario ha iniciado sesión
const isAuthenticated = (req, res, next) => {
    if (req.session.user) {
        return next();
    }
    res.redirect('/auth/login');
};

// Middleware para restringir acceso de invitados a zonas sensibles
const isAdmin = (req, res, next) => {
    if (req.session.user && req.session.user.role === 'admin') {
        return next();
    }
    req.session.error = 'Acceso denegado. Esta sección es solo para administradores.';
    res.redirect('/');
};

// Vistas principales
router.get('/', isAuthenticated, (req, res) => res.render('index')); // Móvil
router.get('/tv', isAuthenticated, (req, res) => res.render('tv'));      // PC

// Vista de Favoritos
router.get('/favorites', isAuthenticated, async (req, res) => {
    // Evitar que los invitados guarden favoritos basándonos en su rol
    if (req.session.user.role === 'guest') {
        req.session.error = 'Crea una cuenta para guardar y ver tus canciones favoritas.';
        return res.redirect('/');
    }

    try {
        const [rows] = await db.query('SELECT * FROM favorites WHERE user_id = ? ORDER BY id DESC', [req.session.user.id]);
        res.render('favorites', { favorites: rows });
    } catch (err) {
        console.error('Error al obtener favoritos:', err);
        res.status(500).send('Error al cargar la lista de favoritos');
    }
});

// Rutas CRUD Admin
router.get('/admin', isAuthenticated, isAdmin, adminController.index);
router.post('/admin/store', isAuthenticated, isAdmin, adminController.store);
router.get('/admin/edit/:id', isAuthenticated, isAdmin, adminController.edit);
router.post('/admin/update/:id', isAuthenticated, isAdmin, adminController.update);
router.get('/admin/delete/:id', isAuthenticated, isAdmin, adminController.delete);

// Rutas CRUD Quiz Questions
router.post('/admin/questions/store', isAuthenticated, isAdmin, adminController.storeQuestion);
router.get('/admin/questions/edit/:id', isAuthenticated, isAdmin, adminController.editQuestion);
router.post('/admin/questions/update/:id', isAuthenticated, isAdmin, adminController.updateQuestion);
router.get('/admin/questions/delete/:id', isAuthenticated, isAdmin, adminController.deleteQuestion);

module.exports = router;