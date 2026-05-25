require('dotenv').config();
const express = require('express');
const cors = require('cors');

// Inicializar base de datos e híbrido (Mongo/JSON)
// Nota: database.js inicia la conexión al requerirse
const Database = require('./database');

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares globales
app.use(cors());
app.use(express.json());

// Log de solicitudes para desarrollo y debugging
app.use((req, res, next) => {
  console.log(`[API Request] ${req.method} ${req.url}`);
  next();
});

// Importar rutas modulares
const authRoutes = require('./routes/auth');
const toolsRoutes = require('./routes/tools');
const aiRoutes = require('./routes/ai');

// Montar rutas de la API bajo el prefijo /api
app.use('/api', authRoutes);
app.use('/api', toolsRoutes);
app.use('/api', aiRoutes);

// Ruta raíz informativa del backend
app.get('/', (req, res) => {
  res.json({
    name: "Pixel Nova Tools API",
    version: "2.0.0",
    status: "online",
    message: "Servidor SaaS Modular con soporte Offline-First e IA Local activo"
  });
});

// Manejo global de rutas no encontradas (404)
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Ruta no encontrada: ${req.method} ${req.url}`
  });
});

// Iniciar el servidor
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 Pixel Nova Tools backend iniciado en puerto ${PORT}`);
  console.log(`👉 http://localhost:${PORT}`);
  console.log(`⚙️  Servidor modular y listo para peticiones.`);
  console.log(`====================================================`);
});
