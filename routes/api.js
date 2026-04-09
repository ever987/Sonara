const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ dest: 'public/uploads/' });
const axios = require('axios');
const visionController = require('../controllers/visionController');
const db = require('../config/db');

// Endpoint para recibir fotos del móvil
router.post('/upload-photo', upload.single('photo'), async (req, res) => {
    try {
        if (!req.session.user) {
            return res.status(400).json({ success: false, error: 'Usuario no identificado' });
        }

        if (req.session.user.role === 'guest') {
            return res.status(403).json({ success: false, error: 'El análisis de Vibe es solo para usuarios registrados' });
        }

        if (!req.file?.path) {
            return res.status(400).json({ success: false, error: 'No se recibió ninguna imagen' });
        }

        const mood = await visionController.analyzeImage(req.file.path);

        const [tracksByMood] = await db.query(
            'SELECT * FROM tracks WHERE mood_tag = ? AND is_active = 1 ORDER BY RAND() LIMIT 1',
            [mood]
        );

        let track = tracksByMood[0];

        if (!track) {
            const [fallbackTracks] = await db.query(
                'SELECT * FROM tracks WHERE is_active = 1 ORDER BY RAND() LIMIT 1'
            );
            track = fallbackTracks[0];
        }

        if (!track) {
            return res.status(404).json({ success: false, error: 'No hay canciones disponibles en la base de datos' });
        }

        const bidPoints = 10;
        const [userRows] = await db.query('SELECT points FROM users WHERE id = ?', [req.session.user.id]);
        const currentPoints = userRows[0]?.points ?? 0;

        if (currentPoints < bidPoints) {
            return res.status(400).json({ success: false, error: 'No tienes suficientes puntos para apostar' });
        }

        await db.query('UPDATE users SET points = points - ? WHERE id = ?', [bidPoints, req.session.user.id]);
        await db.query('INSERT INTO queue (track_id, user_id, bid_points) VALUES (?, ?, ?)', [track.id, req.session.user.id, bidPoints]);

        const [queue] = await db.query(
            'SELECT q.id, t.title, t.artist, q.bid_points, u.username FROM queue q JOIN tracks t ON q.track_id = t.id JOIN users u ON q.user_id = u.id WHERE q.status = "pending" ORDER BY q.bid_points DESC'
        );

        const io = req.app.get('io');
        if (io) io.emit('queue_updated', queue);

        const [updatedUser] = await db.query('SELECT username, points FROM users WHERE id = ?', [req.session.user.id]);
        if (req.session.user) req.session.user.points = updatedUser[0]?.points ?? currentPoints;

        res.json({
            success: true,
            mood,
            track: {
                id: track.id,
                title: track.title,
                artist: track.artist,
                mood_tag: track.mood_tag
            },
            user: updatedUser[0],
            queue
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Error interno del servidor' });
    }
});

router.get('/ranking', async (req, res) => {
    // Como ahora el invitado se guarda como 'user' en la DB, los filtramos por el prefijo 'Invitado_'
    const [rows] = await db.query("SELECT username, points FROM users WHERE role NOT IN ('jugador', 'admin') AND username NOT LIKE 'Invitado_%' ORDER BY points DESC LIMIT 10");
    res.json(rows);
});

router.get('/queue', async (req, res) => {
    const [rows] = await db.query(
        'SELECT q.id, t.title, t.artist, q.bid_points, u.username FROM queue q JOIN tracks t ON q.track_id = t.id JOIN users u ON q.user_id = u.id WHERE q.status = "pending" ORDER BY q.bid_points DESC'
    );
    res.json(rows);
});

router.get('/me', async (req, res) => {
    if (!req.session.user) {
        return res.json({ username: 'Invitado', points: 0 });
    }

    const [rows] = await db.query('SELECT username, points FROM users WHERE id = ?', [req.session.user.id]);
    const user = rows[0];
    if (!user) {
        return res.json({ username: req.session.user.username || 'Invitado', points: req.session.user.points || 0 });
    }

    res.json(user);
});

router.post('/quiz/start', async (req, res) => {
    try {
        const [questions] = await db.query('SELECT id, track_id, question, option_a, option_b, option_c, option_d FROM quiz_questions ORDER BY RAND() LIMIT 5');
        
        if (!questions.length) {
            return res.status(404).json({ success: false, error: 'No hay preguntas disponibles' });
        }

        req.session.currentQuiz = questions;
        req.session.quizIndex = 0;
        
        const io = req.app.get('io');
        if (io) io.emit('quiz_started', { totalQuestions: questions.length });
        
        res.json({ success: true, quiz: questions });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Error al iniciar el quiz' });
    }
});

router.post('/quiz/answer', async (req, res) => {
    try {
        const { questionId, userAnswer } = req.body;
        if (!req.session.user) {
            return res.status(400).json({ success: false, error: 'Usuario no identificado' });
        }

        const [questionRows] = await db.query('SELECT correct_answer, points_reward FROM quiz_questions WHERE id = ?', [questionId]);
        if (!questionRows.length) {
            return res.status(404).json({ success: false, error: 'Pregunta no encontrada' });
        }

        const question = questionRows[0];
        const isCorrect = userAnswer === question.correct_answer;
        const pointsEarned = isCorrect ? question.points_reward : 0;

        await db.query(
            'INSERT INTO quiz_responses (user_id, question_id, user_answer, is_correct, points_earned) VALUES (?, ?, ?, ?, ?)',
            [req.session.user.id, questionId, userAnswer, isCorrect, pointsEarned]
        );

        if (isCorrect) {
            await db.query('UPDATE users SET points = points + ? WHERE id = ?', [pointsEarned, req.session.user.id]);
            if (req.session.user) req.session.user.points = (req.session.user.points || 0) + pointsEarned;
        }

        const io = req.app.get('io');
        if (io) io.emit('quiz_answer_submitted', { userId: req.session.user.id, username: req.session.user.username, isCorrect, points: pointsEarned });

        res.json({ success: true, isCorrect, pointsEarned });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Error al enviar respuesta' });
    }
});

router.get('/quiz/results', async (req, res) => {
    try {
        const [results] = await db.query(
            `SELECT qr.user_id, u.username, COUNT(qr.id) as total_answered, 
             SUM(qr.is_correct) as correct_answers, SUM(qr.points_earned) as total_points 
             FROM quiz_responses qr 
             JOIN users u ON qr.user_id = u.id 
             WHERE u.role NOT IN ('jugador', 'admin') AND u.username NOT LIKE 'Invitado_%'
             GROUP BY qr.user_id, u.id, u.username 
             ORDER BY total_points DESC LIMIT 10`
        );
        res.json(results);
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Error al obtener resultados' });
    }
});

// BUSCADOR DE MÚSICA REAL (iTunes Search API)
router.get('/search-music', async (req, res) => {
    const { q } = req.query;
    try {
        const response = await axios.get(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=20`);
        // Limpiamos la data para que el frontend la lea fácil
        const results = response.data.results.map(item => ({
            title: item.trackName,
            artist: item.artistName,
            preview: item.previewUrl,
            cover: item.artworkUrl100
        }));
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: "Error en la API de iTunes" });
    }
});

// GUARDAR FAVORITOS
router.post('/favorites', async (req, res) => {
    const { title, artist, preview, cover } = req.body;
    
    if (!req.session.user) {
        return res.status(401).json({ success: false, error: "Inicia sesión para guardar favoritos" });
    }
    
    if (req.session.user.role === 'guest') {
        return res.status(403).json({ success: false, error: "Regístrate para usar la lista de favoritos" });
    }

    const userId = req.session.user.id;
    try {
        await db.query(
            'INSERT INTO favorites (user_id, track_title, artist_name, preview_url, album_cover) VALUES (?, ?, ?, ?, ?)',
            [userId, title, artist, preview, cover]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

// OBTENER FAVORITOS
router.get('/favorites', async (req, res) => {
    if (!req.session.user) return res.json([]);
    try {
        const [rows] = await db.query('SELECT * FROM favorites WHERE user_id = ? ORDER BY id DESC', [req.session.user.id]);
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json([]);
    }
});

module.exports = router;