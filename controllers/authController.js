const db = require('../config/db');
const bcrypt = require('bcryptjs'); // Importar bcrypt

const authController = {
    login: async (req, res) => {
        try {
            const { username, password } = req.body;
            // Permitir inicio de sesión por nombre de usuario o correo electrónico
            const [rows] = await db.query('SELECT * FROM users WHERE username = ? OR email = ?', [username, username]);
            const user = rows[0];

            if (user && await bcrypt.compare(password, user.password)) {
                // Guardamos datos específicos en la sesión para asegurar la consistencia
                req.session.user = {
                    id: user.id,
                    username: user.username,
                    role: user.role,
                    points: user.points
                };
                req.session.success = `Bienvenido, ${user.username}!`;
                
                // Forzamos el guardado de la sesión antes de redireccionar
                return req.session.save((err) => {
                    if (err) console.error('Error al guardar sesión:', err);
                    res.redirect(user.role === 'admin' ? '/admin' : '/');
                });
            }

            req.session.error = 'Credenciales inválidas';
            res.redirect('/auth/login');
        } catch (err) {
            console.error('Error en el proceso de login:', err);
            req.session.error = 'Ocurrió un error en el servidor';
            res.redirect('/auth/login');
        }
    },

    register: async (req, res) => {
        const { username, first_name, last_name_pat, last_name_mat, phone_number, date_of_birth, email, password, confirm_password } = req.body;

        if (password !== confirm_password) {
            req.session.error = 'Las contraseñas no coinciden.';
            return res.redirect('/auth/register');
        }

        try {
            const [existingUser] = await db.query('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
            if (existingUser.length > 0) {
                req.session.error = 'El nombre de usuario o correo electrónico ya están registrados.';
                return res.redirect('/auth/register');
            }

            const hashedPassword = await bcrypt.hash(password, 10); // Hashear la contraseña

            await db.query(
                'INSERT INTO users (username, email, password, first_name, last_name_pat, last_name_mat, phone_number, date_of_birth) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [username, email, hashedPassword, first_name, last_name_pat, last_name_mat, phone_number, date_of_birth || null] // date_of_birth puede ser null
            );

            req.session.success = '¡Registro exitoso! Por favor, inicia sesión.';
            res.redirect('/auth/login');
        } catch (err) {
            console.error('Error al registrar usuario:', err);
            req.session.error = 'Error al registrar usuario. Inténtalo de nuevo.';
            res.redirect('/auth/register');
        }
    },

    guestLogin: async (req, res) => {
        try {
            const randomSuffix = Math.floor(Math.random() * 10000);
            const guestUsername = `Invitado_${randomSuffix}`;
            const guestEmail = `guest_${randomSuffix}@sonara.temp`;
            // Hash pre-calculado para 'guest_access_only' para ahorrar CPU
            const dummyPasswordHash = '$2b$10$wReqR0GowhuA8VH2VupIEOBrItsgDwC1rs5M9na7hXLKBhnI1847y';

            // Insertamos como 'user' en la DB para evitar el error de ENUM (Data truncated)
            // pero lo mantendremos como 'guest' en la sesión para las restricciones.
            const [result] = await db.query(
                'INSERT INTO users (username, email, password, role, points) VALUES (?, ?, ?, ?, ?)',
                [guestUsername, guestEmail, dummyPasswordHash, 'user', 100]
            );

            req.session.user = {
                id: result.insertId, 
                username: guestUsername,
                role: 'guest',
                points: 100
            };

            req.session.success = 'Has ingresado como invitado. ¡Disfruta del Quiz y la música!';
            
            return req.session.save(() => {
                res.redirect('/');
            });
        } catch (err) {
            console.error('Error al crear invitado:', err);
            res.redirect('/auth/login');
        }
    }
};

module.exports = authController;