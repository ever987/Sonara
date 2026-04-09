const db = require('../config/db');

const adminController = {
    // Listar todo (Canciones y Preguntas)
    index: async (req, res) => {
        try {
            const [tracks] = await db.query('SELECT * FROM tracks ORDER BY id DESC');
            const [questions] = await db.query('SELECT q.*, t.title as track_title FROM quiz_questions q LEFT JOIN tracks t ON q.track_id = t.id ORDER BY q.id DESC');
            res.render('admin', { tracks, questions });
        } catch (err) {
            res.status(500).send('Error en la base de datos');
        }
    },

    // Guardar nueva canción (Crear)
    store: async (req, res) => {
        const { title, artist, preview_url, mood_tag } = req.body;

        // Validación básica
        if (!title || !artist) {
            req.session.error = "El título y el artista son obligatorios.";
            return res.redirect('/admin');
        }

        try {
            await db.query(
                'INSERT INTO tracks (title, artist, preview_url, mood_tag) VALUES (?, ?, ?, ?)',
                [title, artist, preview_url, mood_tag]
            );
            req.session.success = "¡Canción agregada correctamente!";
            res.redirect('/admin');
        } catch (err) {
            req.session.error = "Error al guardar en la base de datos.";
            res.redirect('/admin');
        }
    },

    // Vista para editar canción
    edit: async (req, res) => {
        const { id } = req.params;
        try {
            const [rows] = await db.query('SELECT * FROM tracks WHERE id = ?', [id]);
            if (rows.length === 0) return res.redirect('/admin');
            res.render('editTrack', { track: rows[0] });
        } catch (err) {
            res.redirect('/admin');
        }
    },

    // Actualizar canción (Editar)
    update: async (req, res) => {
        const { id } = req.params;
        const { title, artist, preview_url, mood_tag } = req.body;

        try {
            await db.query(
                'UPDATE tracks SET title = ?, artist = ?, preview_url = ?, mood_tag = ? WHERE id = ?',
                [title, artist, preview_url, mood_tag, id]
            );
            req.session.success = "¡Registro actualizado!";
            res.redirect('/admin');
        } catch (err) {
            req.session.error = "No se pudo actualizar.";
            res.redirect('/admin');
        }
    },

    // Eliminar canción (Borrar)
    delete: async (req, res) => {
        const { id } = req.params;
        try {
            await db.query('DELETE FROM tracks WHERE id = ?', [id]);
            req.session.success = "Eliminado correctamente.";
            res.redirect('/admin');
        } catch (err) {
            req.session.error = "Error al eliminar.";
            res.redirect('/admin');
        }
    },

    // --- MÉTODOS PARA PREGUNTAS DEL QUIZ ---

    storeQuestion: async (req, res) => {
        const { track_id, question, option_a, option_b, option_c, option_d, correct_answer, points_reward } = req.body;
        try {
            await db.query(
                'INSERT INTO quiz_questions (track_id, question, option_a, option_b, option_c, option_d, correct_answer, points_reward) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [track_id, question, option_a, option_b, option_c, option_d, correct_answer, points_reward]
            );
            req.session.success = "Pregunta añadida correctamente.";
            res.redirect('/admin');
        } catch (err) {
            console.error(err);
            req.session.error = "Error al guardar la pregunta.";
            res.redirect('/admin');
        }
    },

    editQuestion: async (req, res) => {
        const { id } = req.params;
        try {
            const [questions] = await db.query('SELECT * FROM quiz_questions WHERE id = ?', [id]);
            const [tracks] = await db.query('SELECT id, title FROM tracks');
            if (questions.length === 0) return res.redirect('/admin');
            res.render('editQuestion', { question: questions[0], tracks });
        } catch (err) {
            res.redirect('/admin');
        }
    },

    updateQuestion: async (req, res) => {
        const { id } = req.params;
        const { track_id, question, option_a, option_b, option_c, option_d, correct_answer, points_reward } = req.body;
        try {
            await db.query(
                `UPDATE quiz_questions SET 
                track_id = ?, question = ?, option_a = ?, option_b = ?, 
                option_c = ?, option_d = ?, correct_answer = ?, points_reward = ? 
                WHERE id = ?`,
                [track_id, question, option_a, option_b, option_c, option_d, correct_answer, points_reward, id]
            );
            req.session.success = "Pregunta actualizada.";
            res.redirect('/admin');
        } catch (err) {
            req.session.error = "Error al actualizar la pregunta.";
            res.redirect('/admin');
        }
    },

    deleteQuestion: async (req, res) => {
        const { id } = req.params;
        try {
            await db.query('DELETE FROM quiz_questions WHERE id = ?', [id]);
            req.session.success = "Pregunta eliminada.";
            res.redirect('/admin');
        } catch (err) {
            req.session.error = "Error al eliminar la pregunta.";
            res.redirect('/admin');
        }
    }
};

module.exports = adminController;