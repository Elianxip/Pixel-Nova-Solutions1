const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

// Obtener ruta del archivo de la base de datos desde .env o usar valor por defecto
const dbPath = process.env.DB_PATH || './data/database.json';
const absoluteDbPath = path.resolve(__dirname, dbPath);
const dbDir = path.dirname(absoluteDbPath);

// ==========================================
// 📁 MÓDULO DE BASE DE DATOS JSON LOCAL (FALLBACK)
// ==========================================

// Asegurar que exista el directorio 'data' y el archivo database.json con la estructura básica
function initLocalDB() {
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  if (!fs.existsSync(absoluteDbPath)) {
    const initialData = {
      users: [],
      usageLogs: [],
      notes: []
    };
    fs.writeFileSync(absoluteDbPath, JSON.stringify(initialData, null, 2), 'utf-8');
    console.log(`[Database] Creada base de datos JSON local en: ${absoluteDbPath}`);
  }
}

// Leer datos del archivo JSON
function readData() {
  try {
    initLocalDB();
    const fileData = fs.readFileSync(absoluteDbPath, 'utf-8');
    const data = JSON.parse(fileData);
    if (!data.users) data.users = [];
    if (!data.usageLogs) data.usageLogs = [];
    if (!data.notes) data.notes = [];
    return data;
  } catch (error) {
    console.error('[Database Error] Error leyendo base de datos:', error);
    return { users: [], usageLogs: [], notes: [] };
  }
}

// Escribir datos al archivo JSON
function writeData(data) {
  try {
    initLocalDB();
    fs.writeFileSync(absoluteDbPath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error('[Database Error] Error escribiendo en base de datos:', error);
    return false;
  }
}

// Generador de ID simples e independientes
function generateId() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

const LocalDatabase = {
  getUsers() {
    const data = readData();
    return data.users;
  },

  getUserByEmail(email) {
    const users = this.getUsers();
    return users.find(u => u.email.toLowerCase() === email.toLowerCase());
  },

  getUserById(id) {
    const users = this.getUsers();
    return users.find(u => u.id === id);
  },

  createUser(userData) {
    const data = readData();
    
    // Verificar duplicado
    const exists = data.users.some(u => u.email.toLowerCase() === userData.email.toLowerCase());
    if (exists) {
      throw new Error('El correo electrónico ya está registrado.');
    }

    const newUser = {
      id: generateId(),
      name: userData.name,
      email: userData.email,
      password: userData.password, // Ya debe venir encriptado con bcrypt
      role: 'free',
      createdAt: new Date().toISOString()
    };

    data.users.push(newUser);
    writeData(data);
    
    const { password, ...userWithoutPassword } = newUser;
    return userWithoutPassword;
  },

  updateUserRole(userId, newRole) {
    const data = readData();
    const userIndex = data.users.findIndex(u => u.id === userId);
    
    if (userIndex === -1) {
      throw new Error('Usuario no encontrado.');
    }

    data.users[userIndex].role = newRole;
    writeData(data);
    
    const { password, ...userWithoutPassword } = data.users[userIndex];
    return userWithoutPassword;
  },

  getUsageLogs(userId) {
    const data = readData();
    return data.usageLogs
      .filter(log => log.userId === userId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  },

  getUserDailyUsageCount(userId) {
    const logs = this.getUsageLogs(userId);
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    
    const dailyLogs = logs.filter(log => new Date(log.timestamp) > oneDayAgo);
    return dailyLogs.length;
  },

  addUsageLog(userId, toolName, isPremiumFeature = false) {
    const data = readData();
    
    const newLog = {
      id: generateId(),
      userId,
      tool: toolName,
      timestamp: new Date().toISOString(),
      isPremiumFeature
    };

    data.usageLogs.push(newLog);
    writeData(data);
    return newLog;
  },

  // Operaciones de notas local
  getNotes(userId) {
    const data = readData();
    return data.notes
      .filter(n => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  createNote(userId, noteData) {
    const data = readData();
    const newNote = {
      id: generateId(),
      userId,
      title: noteData.title || 'Sin Título',
      content: noteData.content || '',
      createdAt: new Date().toISOString()
    };
    data.notes.push(newNote);
    writeData(data);
    return newNote;
  },

  deleteNote(userId, noteId) {
    const data = readData();
    const noteIndex = data.notes.findIndex(n => n.id === noteId && n.userId === userId);
    if (noteIndex === -1) {
      throw new Error('Nota no encontrada.');
    }
    const deleted = data.notes.splice(noteIndex, 1)[0];
    writeData(data);
    return deleted;
  }
};


// ==========================================
// 🍃 IMPLEMENTACIÓN DE MONGODB CON MONGOOSE
// ==========================================

// Esquemas de Mongoose
const UserSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: 'free' },
  createdAt: { type: String, default: () => new Date().toISOString() }
});

const UsageLogSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  tool: { type: String, required: true },
  timestamp: { type: String, default: () => new Date().toISOString() },
  isPremiumFeature: { type: Boolean, default: false }
});

const NoteSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  title: { type: String, default: 'Sin Título' },
  content: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() }
});

const MongoUser = mongoose.models.User || mongoose.model('User', UserSchema);
const MongoUsageLog = mongoose.models.UsageLog || mongoose.model('UsageLog', UsageLogSchema);
const MongoNote = mongoose.models.Note || mongoose.model('Note', NoteSchema);

const MongoDatabase = {
  async getUsers() {
    return await MongoUser.find().lean();
  },

  async getUserByEmail(email) {
    return await MongoUser.findOne({ email: new RegExp('^' + email + '$', 'i') }).lean();
  },

  async getUserById(id) {
    return await MongoUser.findOne({ id }).lean();
  },

  async createUser(userData) {
    const exists = await MongoUser.findOne({ email: new RegExp('^' + userData.email + '$', 'i') });
    if (exists) {
      throw new Error('El correo electrónico ya está registrado.');
    }

    const newUser = new MongoUser({
      id: generateId(),
      name: userData.name,
      email: userData.email,
      password: userData.password,
      role: 'free',
      createdAt: new Date().toISOString()
    });

    await newUser.save();
    const userObj = newUser.toObject();
    const { password, ...userWithoutPassword } = userObj;
    return userWithoutPassword;
  },

  async updateUserRole(userId, newRole) {
    const updatedUser = await MongoUser.findOneAndUpdate(
      { id: userId },
      { role: newRole },
      { new: true }
    ).lean();

    if (!updatedUser) {
      throw new Error('Usuario no encontrado.');
    }

    const { password, ...userWithoutPassword } = updatedUser;
    return userWithoutPassword;
  },

  async getUsageLogs(userId) {
    return await MongoUsageLog.find({ userId }).sort({ timestamp: -1 }).lean();
  },

  async getUserDailyUsageCount(userId) {
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    
    return await MongoUsageLog.countDocuments({
      userId,
      timestamp: { $gt: oneDayAgo.toISOString() }
    });
  },

  async addUsageLog(userId, toolName, isPremiumFeature = false) {
    const newLog = new MongoUsageLog({
      id: generateId(),
      userId,
      tool: toolName,
      timestamp: new Date().toISOString(),
      isPremiumFeature
    });

    await newLog.save();
    return newLog.toObject();
  },

  // Notas en Mongo
  async getNotes(userId) {
    return await MongoNote.find({ userId }).sort({ createdAt: -1 }).lean();
  },

  async createNote(userId, noteData) {
    const newNote = new MongoNote({
      id: generateId(),
      userId,
      title: noteData.title || 'Sin Título',
      content: noteData.content || '',
      createdAt: new Date().toISOString()
    });
    await newNote.save();
    return newNote.toObject();
  },

  async deleteNote(userId, noteId) {
    const deleted = await MongoNote.findOneAndDelete({ id: noteId, userId }).lean();
    if (!deleted) {
      throw new Error('Nota no encontrada.');
    }
    return deleted;
  }
};


// ==========================================
// 🔄 MIGRACIÓN Y CONECTOR HÍBRIDO
// ==========================================

let isMongoConnected = false;
const MONGO_URI = process.env.MONGO_URI;

function useMongo() {
  return !!MONGO_URI && isMongoConnected;
}

// Script de Migración automática local -> Atlas
async function migrateLocalToMongo() {
  if (!fs.existsSync(absoluteDbPath)) {
    return;
  }
  
  try {
    const fileData = fs.readFileSync(absoluteDbPath, 'utf-8');
    const localData = JSON.parse(fileData);
    
    let migratedUsersCount = 0;
    let migratedLogsCount = 0;
    let migratedNotesCount = 0;
    
    // Migrar Usuarios
    if (localData.users && localData.users.length > 0) {
      console.log(`[Database Migration] Se encontraron ${localData.users.length} usuarios locales en database.json. Iniciando migración...`);
      for (const u of localData.users) {
        const exists = await MongoUser.findOne({ email: new RegExp('^' + u.email + '$', 'i') });
        if (!exists) {
          const newUser = new MongoUser({
            id: u.id,
            name: u.name,
            email: u.email,
            password: u.password,
            role: u.role || 'free',
            createdAt: u.createdAt || new Date().toISOString()
          });
          await newUser.save();
          migratedUsersCount++;
        }
      }
    }
    
    // Migrar Logs
    if (localData.usageLogs && localData.usageLogs.length > 0) {
      console.log(`[Database Migration] Se encontraron ${localData.usageLogs.length} logs de uso locales. Iniciando migración...`);
      for (const log of localData.usageLogs) {
        const exists = await MongoUsageLog.findOne({ id: log.id });
        if (!exists) {
          const newLog = new MongoUsageLog({
            id: log.id,
            userId: log.userId,
            tool: log.tool,
            timestamp: log.timestamp || new Date().toISOString(),
            isPremiumFeature: !!log.isPremiumFeature
          });
          await newLog.save();
          migratedLogsCount++;
        }
      }
    }

    // Migrar Notas
    if (localData.notes && localData.notes.length > 0) {
      console.log(`[Database Migration] Se encontraron ${localData.notes.length} notas locales. Iniciando migración...`);
      for (const n of localData.notes) {
        const exists = await MongoNote.findOne({ id: n.id });
        if (!exists) {
          const newNote = new MongoNote({
            id: n.id,
            userId: n.userId,
            title: n.title,
            content: n.content,
            createdAt: n.createdAt || new Date().toISOString()
          });
          await newNote.save();
          migratedNotesCount++;
        }
      }
    }
    
    if (migratedUsersCount > 0 || migratedLogsCount > 0 || migratedNotesCount > 0) {
      console.log(`====================================================`);
      console.log(`🎉 [Database Migration] ¡Migración completada con éxito!`);
      console.log(`💎 Usuarios migrados: ${migratedUsersCount}`);
      console.log(`📊 Logs de uso migrados: ${migratedLogsCount}`);
      console.log(`📝 Notas migradas: ${migratedNotesCount}`);
      console.log(`====================================================`);
    }
    
    // Crear backup y renombrar archivo local para evitar re-migración futura
    const backupPath = absoluteDbPath + '.bak';
    fs.renameSync(absoluteDbPath, backupPath);
    console.log(`[Database Migration] Archivo local renombrado como backup en: ${backupPath}`);
    
  } catch (error) {
    console.error('[Database Migration Error] Error procesando archivo JSON local para migración:', error);
  }
}

// Conectar a la base de datos apropiada
if (MONGO_URI) {
  console.log('[Database] Intentando conectar a MongoDB Atlas...');
  mongoose.connect(MONGO_URI)
    .then(async () => {
      console.log('[Database] Conectado exitosamente a MongoDB Atlas');
      isMongoConnected = true;
      try {
        await migrateLocalToMongo();
      } catch (err) {
        console.error('[Database Migration Error] Error en la rutina de migración:', err);
      }
    })
    .catch(err => {
      console.error('[Database Error] Error conectando a MongoDB Atlas:', err);
      console.log('[Database] Usando fallback de base de datos JSON local debido a fallo de conexión.');
      isMongoConnected = false;
      initLocalDB();
    });
} else {
  console.log('[Database] MONGO_URI no definida en .env. Iniciando base de datos JSON local.');
  isMongoConnected = false;
  initLocalDB();
}

// Interfaz pública unificada y asíncrona
const Database = {
  async getUsers() {
    if (useMongo()) {
      return await MongoDatabase.getUsers();
    }
    return LocalDatabase.getUsers();
  },

  async getUserByEmail(email) {
    if (useMongo()) {
      return await MongoDatabase.getUserByEmail(email);
    }
    return LocalDatabase.getUserByEmail(email);
  },

  async getUserById(id) {
    if (useMongo()) {
      return await MongoDatabase.getUserById(id);
    }
    return LocalDatabase.getUserById(id);
  },

  async createUser(userData) {
    if (useMongo()) {
      return await MongoDatabase.createUser(userData);
    }
    return LocalDatabase.createUser(userData);
  },

  async updateUserRole(userId, newRole) {
    if (useMongo()) {
      return await MongoDatabase.updateUserRole(userId, newRole);
    }
    return LocalDatabase.updateUserRole(userId, newRole);
  },

  async getUsageLogs(userId) {
    if (useMongo()) {
      return await MongoDatabase.getUsageLogs(userId);
    }
    return LocalDatabase.getUsageLogs(userId);
  },

  async getUserDailyUsageCount(userId) {
    if (useMongo()) {
      return await MongoDatabase.getUserDailyUsageCount(userId);
    }
    return LocalDatabase.getUserDailyUsageCount(userId);
  },

  async addUsageLog(userId, toolName, isPremiumFeature = false) {
    if (useMongo()) {
      return await MongoDatabase.addUsageLog(userId, toolName, isPremiumFeature);
    }
    return LocalDatabase.addUsageLog(userId, toolName, isPremiumFeature);
  },

  // Notas
  async getNotes(userId) {
    if (useMongo()) {
      return await MongoDatabase.getNotes(userId);
    }
    return LocalDatabase.getNotes(userId);
  },

  async createNote(userId, noteData) {
    if (useMongo()) {
      return await MongoDatabase.createNote(userId, noteData);
    }
    return LocalDatabase.createNote(userId, noteData);
  },

  async deleteNote(userId, noteId) {
    if (useMongo()) {
      return await MongoDatabase.deleteNote(userId, noteId);
    }
    return LocalDatabase.deleteNote(userId, noteId);
  }
};

module.exports = Database;
