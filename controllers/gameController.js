const db = require('../config/db');
const visionController = require('./visionController');

const gameController = {
    // Procesar subasta por foto
    handlePhotoAuction: async (userId, trackId, bidPoints) => {
        try {
            // 1. Restar puntos al usuario
            await db.query('UPDATE users SET points = points - ? WHERE id = ?', [bidPoints, userId]);
            // 2. Insertar en la cola con los puntos de apuesta
            await db.query('INSERT INTO queue (track_id, user_id, bid_points) VALUES (?, ?, ?)', [trackId, userId, bidPoints]);
            return { success: true };
        } catch (err) {
            return { success: false, error: err };
        }
    },

    // Obtener el Ranking del Quiz
    getTopPlayers: async () => {
        const [rows] = await db.query("SELECT username, points FROM users WHERE role NOT IN ('jugador', 'admin') AND username NOT LIKE 'Invitado_%' ORDER BY points DESC LIMIT 5");
        return rows;
    }
};

module.exports = gameController;