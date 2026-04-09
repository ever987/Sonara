require('dotenv').config();
const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');

// Conexión sin base de datos para crearla (con multipleStatements habilitado)
const connection = mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 3307,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    multipleStatements: true
});

connection.connect((err) => {
    if (err) {
        console.error('❌ Error conectando a MySQL:', err);
        process.exit(1);
    }

    console.log('✅ Conectado a MySQL');

    // Leer el archivo database.sql
    const sqlFile = path.join(__dirname, 'database.sql');
    const sql = fs.readFileSync(sqlFile, 'utf8');

    // Ejecutar el script completo
    connection.query(sql, (err) => {
        if (err) {
            console.error('❌ Error ejecutando script SQL:', err.sqlMessage || err.message);
            connection.end();
            process.exit(1);
        }

        console.log('✅ Base de datos y tablas creadas correctamente');
        connection.end(() => {
            console.log('✅ Conexión cerrada.\n🚀 Ahora puedes ejecutar: npx nodemon app.js');
            process.exit(0);
        });
    });
});
