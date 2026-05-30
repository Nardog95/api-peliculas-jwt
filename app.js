const express = require('express');
const { Sequelize, DataTypes } = require('sequelize');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// CLAVE SECRETA JWT
const SECRET_KEY = 'mi_clave_super_secreta';

// Conexion SQLite
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './database.sqlite'
});

// ======================
// MODELO USUARIO
// ======================
const Usuario = sequelize.define('Usuario', {
    username: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    }
});

// ======================
// MODELO PELICULA
// ======================
const Pelicula = sequelize.define('Pelicula', {
    titulo: {
        type: DataTypes.STRING,
        allowNull: false
    },
    director: {
        type: DataTypes.STRING,
        allowNull: false
    },
    anio: {
        type: DataTypes.INTEGER,
        allowNull: false
    }
});

// ======================
// CREAR USUARIO POR DEFECTO
// ======================
async function crearUsuario() {

    const usuarioExiste = await Usuario.findOne({
        where: { username: 'admin' }
    });

    if (!usuarioExiste) {

        const passwordHash = await bcrypt.hash('123456', 10);

        await Usuario.create({
            username: 'admin',
            password: passwordHash
        });

        console.log('Usuario admin creado');
    }
}

// ======================
// MIDDLEWARE JWT
// ======================
function verificarToken(req, res, next) {

    const authHeader = req.headers['authorization'];

    if (!authHeader) {
        return res.status(401).json({
            mensaje: 'Token requerido'
        });
    }

    const token = authHeader.split(' ')[1];

    jwt.verify(token, SECRET_KEY, (err, usuario) => {

        if (err) {
            return res.status(403).json({
                mensaje: 'Token inválido'
            });
        }

        req.usuario = usuario;

        next();
    });
}

// ======================
// LOGIN
// ======================
app.post('/login', async (req, res) => {

    const { username, password } = req.body;

    const usuario = await Usuario.findOne({
        where: { username }
    });

    if (!usuario) {
        return res.status(404).json({
            mensaje: 'Usuario no encontrado'
        });
    }

    const passwordValida = await bcrypt.compare(
        password,
        usuario.password
    );

    if (!passwordValida) {
        return res.status(401).json({
            mensaje: 'Contraseña incorrecta'
        });
    }

    const token = jwt.sign(
        {
            id: usuario.id,
            username: usuario.username
        },
        SECRET_KEY,
        {
            expiresIn: '1h'
        }
    );

    res.json({
        mensaje: 'Login exitoso',
        token
    });
});


// ======================
// GET PELICULAS
// ======================
app.get('/peliculas', verificarToken, async (req, res) => {

    const peliculas = await Pelicula.findAll();

    res.json(peliculas);
});


// ======================
// POST PELICULA
// ======================
app.post('/peliculas', verificarToken, async (req, res) => {

    const { titulo, director, anio } = req.body;

    const pelicula = await Pelicula.create({
        titulo,
        director,
        anio
    });

    res.json(pelicula);
});


// ======================
// PUT PELICULA
// ======================
app.put('/peliculas/:id', verificarToken, async (req, res) => {

    const { id } = req.params;

    const pelicula = await Pelicula.findByPk(id);

    if (!pelicula) {
        return res.status(404).json({
            mensaje: 'Película no encontrada'
        });
    }

    await pelicula.update(req.body);

    res.json(pelicula);
});


// ======================
// DELETE PELICULA
// ======================
app.delete('/peliculas/:id', verificarToken, async (req, res) => {

    const { id } = req.params;

    const pelicula = await Pelicula.findByPk(id);

    if (!pelicula) {
        return res.status(404).json({
            mensaje: 'Película no encontrada'
        });
    }

    await pelicula.destroy();

    res.json({
        mensaje: 'Película eliminada'
    });
});


// ======================
// INICIAR SERVIDOR
// ======================
sequelize.sync()
.then(async () => {

    console.log('Base de datos sincronizada');

    await crearUsuario();

    app.listen(PORT, () => {
        console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });

})
.catch((error) => {
    console.log(error);
});