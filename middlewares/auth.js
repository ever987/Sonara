module.exports = {
    isAdmin: (req, res, next) => {
        if (req.session.user && req.session.user.role === 'admin') {
            return next();
        }
        req.session.error = "Acceso restringido. Solo administradores.";
        res.redirect('/login');
    },
    isLogged: (req, res, next) => {
        if (req.session.user) return next();
        res.redirect('/login');
    }
};