/* 
 * PIXEL NOVA TOOLS - CONTROLADOR GENERAL SAAS (SPA ROUTER)
 * Autor: Antigravity AI
 */

// Variables de estado del usuario actual
let currentUser = null;

document.addEventListener('DOMContentLoaded', () => {
  // 1. Guard de Autenticación
  checkAuth();

  // 2. Inicializar Tema Visual
  initTheme();

  // 3. Revisar parámetros URL (ej: upgrade directo)
  checkUrlParams();

  // 4. Inicializar Estado de Red e Hilo de Sincronización
  initNetworkStatus();
});

// Guard: Validar sesión del usuario
async function checkAuth() {
  const token = localStorage.getItem(CONFIG.TOKEN_KEY);
  
  if (!token) {
    window.location.href = 'auth.html?view=login';
    return;
  }

  try {
    const response = await fetch(`${CONFIG.API_URL}/auth/me`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (data.success) {
      currentUser = data.user;
      
      // Renderizar datos del usuario en la UI
      updateUserUI();
      
      // Cargar historial en segundo plano
      loadHistorySilent();
      
      // Cargar clave de Gemini guardada
      loadGeminiKeyUI();
    } else {
      // Token corrupto o expirado
      handleLogout();
    }
  } catch (error) {
    console.error('Auth Guard AJAX Error:', error);
    showToast('Modo Offline', 'No se pudo verificar tu sesión en el servidor. Corriendo en modo offline.', 'warning');
    // Carga básica simulada si el backend está caído
    mockOfflineUser();
  }
}

// Cargar datos offline simulados si el backend no responde
function mockOfflineUser() {
  currentUser = {
    name: "Socio Invitado",
    email: "invitado@pixelnova.com",
    role: "free",
    createdAt: new Date().toISOString(),
    dailyUsage: 0,
    usageLimit: 5
  };
  updateUserUI();
}

// Cerrar Sesión
function handleLogout() {
  localStorage.removeItem(CONFIG.TOKEN_KEY);
  showToast('Sesión Cerrada', '¡Vuelve pronto!', 'info');
  setTimeout(() => {
    window.location.href = 'index.html';
  }, 800);
}

// ==========================================================================
// 🧭 SPA ROUTER: INTERCAMBIO DE VISTAS
// ==========================================================================
function showView(viewName) {
  // Cambiar clases activas en sidebar
  const links = document.querySelectorAll('.menu-link');
  links.forEach(link => link.classList.remove('active'));
  
  const activeLink = document.getElementById(`link-${viewName}`);
  if (activeLink) activeLink.classList.add('active');

  // Cambiar visibilidad de las vistas
  const views = document.querySelectorAll('.dashboard-view');
  views.forEach(view => view.classList.remove('active'));
  
  const targetView = document.getElementById(`view-${viewName}`);
  if (targetView) targetView.classList.add('active');

  // Cambiar título de cabecera
  const pageTitle = document.getElementById('page-title');
  switch(viewName) {
    case 'overview':
      pageTitle.innerText = "Resumen General";
      break;
    case 'bg-remover':
      pageTitle.innerText = "Removedor de Fondos (Canvas Segmenter)";
      break;
    case 'converter':
      pageTitle.innerText = "Convertidor de Archivos";
      break;
    case 'ai-writer':
      pageTitle.innerText = "Redactor Inteligente con IA";
      break;
    case 'history':
      pageTitle.innerText = "Bitácora de Uso e Historial";
      loadHistory(); // Cargar historial al abrir pestaña
      break;
    case 'profile':
      pageTitle.innerText = "Configuración del Perfil";
      break;
    case 'ai-local':
      pageTitle.innerText = "IA Local (Ollama - Offline)";
      break;
    case 'suite':
      pageTitle.innerText = "Suite de 20 Utilidades";
      loadNotes(); // Cargar notas en vista suite
      renderSuiteTools(); // Cargar herramientas de la suite
      break;
  }

  // Cerrar sidebar en móviles tras hacer clic
  if (window.innerWidth <= 768) {
    toggleSidebar(false);
  }

  // Re-inicializar iconos Lucide en el nuevo view
  lucide.createIcons();
}

// Toggle Sidebar en móviles
function toggleSidebar(open) {
  const sidebar = document.getElementById('sidebar');
  if (open) {
    sidebar.classList.add('active');
  } else {
    sidebar.classList.remove('active');
  }
}

// ==========================================================================
// 🎨 ADMINISTRADOR DE TEMAS (LIGHT / DARK)
// ==========================================================================
function initTheme() {
  const theme = localStorage.getItem(CONFIG.THEME_KEY) || 'dark';
  document.documentElement.setAttribute('data-theme', theme);
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem(CONFIG.THEME_KEY, newTheme);
  
  showToast('Tema Cambiado', `Se activó el modo ${newTheme === 'dark' ? 'oscuro' : 'claro'}.`, 'success', 2000);
}

// ==========================================================================
// 📊 RENDERIZACIÓN DE LA UI DEL USUARIO
// ==========================================================================
function updateUserUI() {
  if (!currentUser) return;

  const initial = currentUser.name.substring(0, 2).toUpperCase();

  // Sidebar
  document.getElementById('sidebar-user-name').innerText = currentUser.name;
  document.getElementById('sidebar-avatar').innerText = initial;
  
  const badgeText = currentUser.role === 'premium' ? 'Premium Pro 💎' : 'Plan Gratis';
  document.getElementById('sidebar-user-badge').innerText = badgeText;

  // Header Credits
  const headerCredits = document.getElementById('header-credits-badge');
  if (currentUser.role === 'premium') {
    headerCredits.className = 'badge badge-premium';
    headerCredits.innerText = 'PRO ILIMITADO';
  } else {
    headerCredits.className = 'badge badge-free';
    headerCredits.innerText = `Créditos: ${5 - currentUser.dailyUsage}/5`;
  }

  // Overview Welcome
  document.getElementById('welcome-user-name').innerText = currentUser.name;
  
  // Progress usage
  updateCreditsUI(currentUser.dailyUsage, currentUser.usageLimit);

  // Profile View
  document.getElementById('profile-user-name').innerText = currentUser.name;
  document.getElementById('profile-avatar').innerText = initial;
  document.getElementById('profile-user-email').value = currentUser.email;
  
  const createdDate = new Date(currentUser.createdAt).toLocaleDateString('es-ES', {
    day: 'numeric', month: 'long', year: 'numeric'
  });
  document.getElementById('profile-user-created').value = createdDate;

  // Actualizar insignias de perfil
  const profileBadge = document.getElementById('profile-user-badge');
  const overviewBadge = document.getElementById('overview-plan-badge');
  
  if (currentUser.role === 'premium') {
    profileBadge.className = 'badge badge-premium';
    profileBadge.innerText = 'Miembro Premium Pro 💎';
    
    overviewBadge.className = 'badge badge-premium';
    overviewBadge.innerText = 'Plan Premium Activo 💎';

    // Ocultar banners de compra si es premium
    document.getElementById('overview-upgrade-card').style.display = 'none';
    document.getElementById('profile-billing-card').style.display = 'none';
    
    // Cambiar grilla a 1 columna
    document.querySelector('.overview-grid').style.gridTemplateColumns = '1fr';
  } else {
    profileBadge.className = 'badge badge-free';
    profileBadge.innerText = 'Plan Gratis';

    overviewBadge.className = 'badge badge-free';
    overviewBadge.innerText = 'Plan Gratis';
    
    // Mostrar banners
    document.getElementById('overview-upgrade-card').style.display = 'block';
    document.getElementById('profile-billing-card').style.display = 'block';
    
    if (window.innerWidth > 768) {
      document.querySelector('.overview-grid').style.gridTemplateColumns = '2fr 1fr';
    }
  }

  lucide.createIcons();
}

// Actualizar barra de créditos
function updateCreditsUI(dailyUsage, usageLimit) {
  const percentText = document.getElementById('usage-percent-text');
  const progressFill = document.getElementById('usage-progress-fill');
  const progressText = document.getElementById('usage-progress-text');

  if (currentUser.role === 'premium') {
    percentText.innerText = '0%';
    progressFill.style.width = '0%';
    progressText.innerText = 'Consumo ilimitado activo';
  } else {
    const usage = dailyUsage || 0;
    const limit = usageLimit || 5;
    const percent = Math.min(Math.round((usage / limit) * 100), 100);
    
    percentText.innerText = `${percent}%`;
    progressFill.style.width = `${percent}%`;
    progressText.innerText = `Consumido: ${usage} de ${limit} créditos diarios`;
    
    // Color según nivel de consumo
    if (percent >= 90) {
      progressFill.style.background = 'var(--error)';
    } else if (percent >= 60) {
      progressFill.style.background = 'var(--warning)';
    } else {
      progressFill.style.background = 'linear-gradient(90deg, var(--primary), var(--accent))';
    }

    // Sincronizar cabecera
    const headerCredits = document.getElementById('header-credits-badge');
    if (headerCredits) {
      headerCredits.innerText = `Créditos: ${limit - usage}/${limit}`;
    }
  }
}

// Mostrar / Ocultar cargador AJAX
function toggleLoader(show, text = 'Procesando...') {
  const loader = document.getElementById('global-loader');
  const loaderText = document.getElementById('loader-text');
  
  if (show) {
    loaderText.innerText = text;
    loader.classList.add('active');
  } else {
    loader.classList.remove('active');
  }
}

// ==========================================================================
// 📊 INTEGRACIÓN DE HISTORIAL DE USO (HISTORY AJAX)
// ==========================================================================
async function loadHistory() {
  const tableBody = document.getElementById('history-table-body');
  const token = localStorage.getItem(CONFIG.TOKEN_KEY);

  try {
    const response = await fetch(`${CONFIG.API_URL}/user/history`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();

    if (data.success) {
      renderHistoryTable(data.history);
    } else {
      tableBody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--error);">Error al recuperar historial.</td></tr>`;
    }

  } catch (error) {
    console.error('History API Fetch Error:', error);
    tableBody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">Servidor offline. Historial local vacío.</td></tr>`;
  }
}

async function loadHistorySilent() {
  const token = localStorage.getItem(CONFIG.TOKEN_KEY);
  try {
    const response = await fetch(`${CONFIG.API_URL}/user/history`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();
    if (data.success && data.history.length > 0) {
      // Guardar en caché si se desea
    }
  } catch (e) {}
}

function renderHistoryTable(historyLogs) {
  const tableBody = document.getElementById('history-table-body');
  
  if (!historyLogs || historyLogs.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">Aún no has registrado ninguna actividad. Tus procesos aparecerán aquí.</td></tr>`;
    return;
  }

  tableBody.innerHTML = historyLogs.map(log => {
    const date = new Date(log.timestamp).toLocaleString('es-ES', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    
    let typeBadge = `<span class="badge badge-free" style="padding: 2px 8px; font-size: 0.7rem;">Estándar</span>`;
    if (log.isPremiumFeature) {
      typeBadge = `<span class="badge badge-premium" style="padding: 2px 8px; font-size: 0.7rem;">Premium</span>`;
    }

    return `
      <tr>
        <td style="font-family: var(--font-title); font-size: 0.85rem; color: var(--text-secondary);">${date}</td>
        <td style="font-weight: 600;">${log.tool}</td>
        <td>${typeBadge}</td>
        <td style="color: var(--success); font-weight: 550;">
          <span style="display: inline-flex; align-items: center; gap: 6px;">
            <span style="width: 6px; height: 6px; border-radius: 50%; background: var(--success);"></span> Procesado
          </span>
        </td>
      </tr>
    `;
  }).join('');
}

// ==========================================================================
// 🔑 AJUSTES DE PERFIL Y CLAVE DE GEMINI
// ==========================================================================
function loadGeminiKeyUI() {
  const savedKey = localStorage.getItem('pixel_nova_gemini_key');
  const keyInput = document.getElementById('profile-gemini-key');
  const statusLabel = document.getElementById('gemini-key-status');

  if (savedKey) {
    keyInput.value = savedKey;
    statusLabel.innerText = "💎 Conector Enlazado - Usando Inteligencia Artificial real de Gemini.";
    statusLabel.style.color = "var(--success)";
  } else {
    keyInput.value = "";
    statusLabel.innerText = "Clave ausente - Operando en modo simulado local.";
    statusLabel.style.color = "var(--text-muted)";
  }
}

function saveGeminiKey(key) {
  const trimmed = key.trim();
  
  if (trimmed) {
    localStorage.setItem('pixel_nova_gemini_key', trimmed);
    showToast('Clave Guardada', 'Se enlazó la API de Google Gemini.', 'success');
  } else {
    localStorage.removeItem('pixel_nova_gemini_key');
    showToast('Clave Eliminada', 'Volviendo a simulación de respuestas.', 'info');
  }
  
  loadGeminiKeyUI();
}

// ==========================================================================
// 💳 PASARELA DE STRIPE CHECKOUT Y COMPRAS
// ==========================================================================
function openStripeModal() {
  const modal = document.getElementById('stripe-modal');
  modal.classList.add('active');
  
  // Rellenar datos de tarjeta dummy
  document.getElementById('stripe-card-name').value = currentUser.name.toUpperCase();
  document.getElementById('card-name-visual').innerText = currentUser.name.toUpperCase();
}

function closeStripeModal() {
  const modal = document.getElementById('stripe-modal');
  modal.classList.remove('active');
}

// Formateadores interactivos para tarjeta de crédito
function formatCardNumber(input) {
  let value = input.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
  let matches = value.match(/\d{4,16}/g);
  let match = (matches && matches[0]) || '';
  let parts = [];

  for (let i = 0, len = match.length; i < len; i += 4) {
    parts.push(match.substring(i, i + 4));
  }

  if (parts.length > 0) {
    input.value = parts.join(' ');
  } else {
    input.value = value;
  }

  document.getElementById('card-number-visual').innerText = input.value || '•••• •••• •••• ••••';
}

function formatExpiry(input) {
  let value = input.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
  if (value.length >= 2) {
    input.value = value.substring(0, 2) + '/' + value.substring(2, 4);
  } else {
    input.value = value;
  }
  document.getElementById('card-date-visual').innerText = input.value || 'MM/AA';
}

// Lanzar upgrade Premium real hacia el servidor
async function processStripeUpgrade(event) {
  event.preventDefault();
  
  const token = localStorage.getItem(CONFIG.TOKEN_KEY);
  
  closeStripeModal();
  toggleLoader(true, 'Autorizando cargo en tarjeta con Stripe...');

  setTimeout(async () => {
    try {
      const response = await fetch(`${CONFIG.API_URL}/user/upgrade`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();

      if (data.success) {
        currentUser = data.user;
        
        toggleLoader(false);
        showToast('¡Upgrade Exitoso!', 'Suscripción Premium activada.', 'success');
        
        // Actualizar vistas del usuario
        updateUserUI();
        
        // Lanzar partículas de confeti de celebración
        startConfettiCelebration();
      } else {
        toggleLoader(false);
        showToast('Fallo de Pago', data.message || 'La tarjeta fue rechazada.', 'error');
      }

    } catch (error) {
      toggleLoader(false);
      console.error('Upgrade Stripe AJAX Error:', error);
      showToast('Error de Servidor', 'No pudimos validar tu compra. Servidor caído.', 'error');
    }
  }, 1800);
}

// Parámetros URL de upgrade directo
function checkUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const triggerUpgrade = params.get('upgrade') === 'true';

  if (triggerUpgrade) {
    // Retrasar levemente para permitir carga completa del usuario
    setTimeout(() => {
      openStripeModal();
      // Limpiar URL limpia
      window.history.replaceState({}, document.title, window.location.pathname);
    }, 1000);
  }
}

// ==========================================================================
// 🎇 MOTOR DE CONFETI EN CANVAS (PROPIO, SIN DEPENDENCIAS)
// ==========================================================================
let confettiActive = false;
const confettiCanvas = document.getElementById('confetti-canvas');
const confettiCtx = confettiCanvas.getContext('2d');
let particles = [];

function startConfettiCelebration() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
  
  particles = [];
  confettiActive = true;

  // Crear 120 partículas de confeti de colores variados
  const colors = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4'];
  for (let i = 0; i < 120; i++) {
    particles.push({
      x: Math.random() * confettiCanvas.width,
      y: Math.random() * confettiCanvas.height - confettiCanvas.height,
      r: Math.random() * 6 + 4,
      d: Math.random() * confettiCanvas.height,
      color: colors[Math.floor(Math.random() * colors.length)],
      tilt: Math.random() * 10 - 5,
      tiltAngleIncremental: Math.random() * 0.07 + 0.02,
      tiltAngle: 0
    });
  }

  animateConfetti();
  
  // Parar a los 5 segundos
  setTimeout(() => {
    confettiActive = false;
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }, 5000);
}

function animateConfetti() {
  if (!confettiActive) return;

  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    
    p.tiltAngle += p.tiltAngleIncremental;
    p.y += (Math.cos(p.d) + 3 + p.r / 2) / 2;
    p.x += Math.sin(p.tiltAngle);
    p.tilt = Math.sin(p.tiltAngle - i / 3) * 15;

    confettiCtx.beginPath();
    confettiCtx.lineWidth = p.r;
    confettiCtx.strokeStyle = p.color;
    confettiCtx.moveTo(p.x + p.tilt + p.r / 2, p.y);
    confettiCtx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r / 2);
    confettiCtx.stroke();

    // Reiniciar partícula al salir de pantalla
    if (p.y > confettiCanvas.height) {
      particles[i] = {
        ...p,
        x: Math.random() * confettiCanvas.width,
        y: -20,
        tilt: Math.random() * 10 - 5
      };
    }
  }

  requestAnimationFrame(animateConfetti);
}

// Redimensionar canvas de confeti
window.addEventListener('resize', () => {
  if (confettiActive) {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
});

// ==========================================================================
// 🔌 SERVICE WORKER Y RED (OFFLINE-FIRST MANAGEMENT)
// ==========================================================================

// Registrar Service Worker para offline-first en panel
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('Service Worker registrado en Dashboard con éxito:', reg.scope))
      .catch(err => console.error('Error al registrar Service Worker:', err));
  });
}

function initNetworkStatus() {
  updateNetworkStatusBadge();
  window.addEventListener('online', () => {
    updateNetworkStatusBadge();
    showToast('Conexión Restablecida', '¡Estás en línea de nuevo! Sincronizando datos locales...', 'success');
    syncOfflineData();
  });
  window.addEventListener('offline', () => {
    updateNetworkStatusBadge();
    showToast('Modo Fuera de Línea', 'Has perdido la conexión. Los cambios se guardarán localmente.', 'warning');
  });
}

function updateNetworkStatusBadge() {
  const badge = document.getElementById('network-status-badge');
  const dot = document.getElementById('network-dot');
  const text = document.getElementById('network-text');
  
  if (!badge) return;

  if (navigator.onLine) {
    badge.style.background = 'rgba(16,185,129,0.1)';
    badge.style.borderColor = 'rgba(16,185,129,0.2)';
    badge.style.color = '#10b981';
    if (dot) dot.style.background = '#10b981';
    if (text) text.innerText = 'En Línea';
  } else {
    badge.style.background = 'rgba(245,158,11,0.1)';
    badge.style.borderColor = 'rgba(245,158,11,0.2)';
    badge.style.color = '#f59e0b';
    if (dot) dot.style.background = '#f59e0b';
    if (text) text.innerText = 'Modo Offline';
  }
}

// ==========================================================================
// 📝 GESTOR DE NOTAS SAAS (CRUD CON COLAS OFFLINE)
// ==========================================================================

// MODAL CONTROLS FOR NOTES
function openCreateNoteModal() {
  document.getElementById('note-title').value = '';
  document.getElementById('note-content').value = '';
  document.getElementById('note-modal').classList.add('active');
}

function closeNoteModal() {
  document.getElementById('note-modal').classList.remove('active');
}

// CARGAR NOTAS (ONLINE / OFFLINE)
async function loadNotes() {
  const container = document.getElementById('notes-container');
  if (!container) return;

  container.innerHTML = '<p style="color: var(--text-muted); font-style: italic;">Cargando notas...</p>';
  
  const token = localStorage.getItem(CONFIG.TOKEN_KEY);
  
  // Si estamos offline, cargamos directo de LocalStorage
  if (!navigator.onLine) {
    renderNotesFromLocalStorage();
    return;
  }

  try {
    const response = await fetch(`${CONFIG.API_URL}/tools/notes`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();

    if (data.success) {
      // Guardar en cache local
      localStorage.setItem('pixel_nova_cached_notes', JSON.stringify(data.notes));
      renderNotes(data.notes);
    } else {
      renderNotesFromLocalStorage();
    }
  } catch (error) {
    console.error('Error loading notes from server, falling back to local storage:', error);
    renderNotesFromLocalStorage();
  }
}

// Renderizar notas locales cacheadas + notas offline no sincronizadas
function renderNotesFromLocalStorage() {
  const cached = JSON.parse(localStorage.getItem('pixel_nova_cached_notes') || '[]');
  const unsynced = JSON.parse(localStorage.getItem('pixel_nova_offline_notes') || '[]');
  
  // Evitar duplicados por ID
  const allNotes = [...unsynced];
  cached.forEach(cNote => {
    if (!allNotes.some(n => n._id === cNote._id || n.id === cNote._id || n.id === cNote.id)) {
      allNotes.push(cNote);
    }
  });

  // Filtrar las que fueron eliminadas offline
  const deletedQueue = JSON.parse(localStorage.getItem('pixel_nova_offline_deleted') || '[]');
  const activeNotes = allNotes.filter(n => {
    const id = n._id || n.id;
    return !deletedQueue.includes(id);
  });

  renderNotes(activeNotes);
}

// Renderizar las notas en el grid HTML
function renderNotes(notes) {
  const container = document.getElementById('notes-container');
  if (!container) return;

  if (notes.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted);">
        <i data-lucide="file-text" style="width: 48px; height: 48px; margin-bottom: 12px; opacity: 0.5;"></i>
        <p>Aún no tienes notas guardadas.</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  container.innerHTML = notes.map(note => {
    const noteId = note._id || note.id;
    const isUnsynced = note.unsynced ? '<span class="badge badge-warning" style="font-size:0.65rem; padding: 2px 6px;">Pendiente</span>' : '';
    
    // Escapar caracteres para evitar XSS
    const title = escapeHTML(note.title || 'Sin Título');
    const content = escapeHTML(note.content || '');
    
    return `
      <div class="card card-glow note-card" style="display: flex; flex-direction: column; justify-content: space-between; border: 1px solid var(--border-color); padding: 18px; border-radius: var(--radius-md);">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
            <h4 style="font-weight: 700; font-size: 1.1rem; color: var(--text-primary);">${title}</h4>
            ${isUnsynced}
          </div>
          <p style="color: var(--text-secondary); font-size: 0.85rem; margin-top: 10px; line-height: 1.4; white-space: pre-wrap;">${content}</p>
        </div>
        <div style="display: flex; justify-content: flex-end; margin-top: 15px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 12px;">
          <button class="btn btn-secondary" onclick="deleteNote('${noteId}')" style="padding: 6px 10px; font-size: 0.75rem; border-color: rgba(239, 68, 68, 0.2); color: var(--error);">
            <i data-lucide="trash-2" style="width: 14px; height: 14px; margin-right: 4px;"></i> Borrar
          </button>
        </div>
      </div>
    `;
  }).join('');
  
  lucide.createIcons();
}

// Helper para escapar HTML contra XSS
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// GUARDAR NUEVA NOTA
async function saveNewNote() {
  const titleInput = document.getElementById('note-title');
  const contentInput = document.getElementById('note-content');
  
  const title = titleInput.value.trim();
  const content = contentInput.value.trim();

  if (!title || !content) {
    showToast('Campos vacíos', 'El título y el contenido son obligatorios.', 'warning');
    return;
  }

  const token = localStorage.getItem(CONFIG.TOKEN_KEY);
  
  // Cerrar modal
  closeNoteModal();

  // Si estamos offline
  if (!navigator.onLine) {
    const tempId = 'temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const newOfflineNote = {
      id: tempId,
      title,
      content,
      unsynced: true,
      createdAt: new Date().toISOString()
    };

    // Guardar en cola offline
    const unsyncedQueue = JSON.parse(localStorage.getItem('pixel_nova_offline_notes') || '[]');
    unsyncedQueue.push(newOfflineNote);
    localStorage.setItem('pixel_nova_offline_notes', JSON.stringify(unsyncedQueue));

    showToast('Guardado Local', 'Nota guardada en tu dispositivo. Se sincronizará al recuperar internet.', 'info');
    loadNotes();
    return;
  }

  // Si estamos online
  toggleLoader(true, 'Guardando nota en el servidor...');

  try {
    const response = await fetch(`${CONFIG.API_URL}/tools/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ title, content })
    });

    const data = await response.json();
    toggleLoader(false);

    if (data.success) {
      showToast('Nota Guardada', '¡Nota registrada con éxito en la nube!', 'success');
      
      // Actualizar créditos en la UI si se devolvió
      if (data.dailyUsage !== undefined) {
        updateCreditsUI(data.dailyUsage, currentUser.usageLimit);
      }
      
      loadNotes();
    } else {
      showToast('Error', data.message || 'No se pudo guardar la nota.', 'error');
    }
  } catch (error) {
    toggleLoader(false);
    console.error('Error saving note online:', error);
    showToast('Error de Servidor', 'No se pudo contactar al servidor. Guardando nota en modo offline.', 'warning');
    
    // Guardado local de respaldo si falla el fetch
    const tempId = 'temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const newOfflineNote = {
      id: tempId,
      title,
      content,
      unsynced: true,
      createdAt: new Date().toISOString()
    };

    const unsyncedQueue = JSON.parse(localStorage.getItem('pixel_nova_offline_notes') || '[]');
    unsyncedQueue.push(newOfflineNote);
    localStorage.setItem('pixel_nova_offline_notes', JSON.stringify(unsyncedQueue));

    loadNotes();
  }
}

// BORRAR NOTA
async function deleteNote(id) {
  const token = localStorage.getItem(CONFIG.TOKEN_KEY);

  // Si es una nota offline local
  if (id.startsWith('temp_')) {
    let unsyncedQueue = JSON.parse(localStorage.getItem('pixel_nova_offline_notes') || '[]');
    unsyncedQueue = unsyncedQueue.filter(note => note.id !== id);
    localStorage.setItem('pixel_nova_offline_notes', JSON.stringify(unsyncedQueue));
    
    showToast('Nota Eliminada', 'Nota local eliminada correctamente.', 'success');
    loadNotes();
    return;
  }

  // Si estamos offline pero es una nota sincronizada
  if (!navigator.onLine) {
    // Añadir a la cola de eliminación offline
    const deletedQueue = JSON.parse(localStorage.getItem('pixel_nova_offline_deleted') || '[]');
    deletedQueue.push(id);
    localStorage.setItem('pixel_nova_offline_deleted', JSON.stringify(deletedQueue));

    showToast('Eliminación Pendiente', 'Se eliminará la nota del servidor al recuperar internet.', 'info');
    loadNotes();
    return;
  }

  // Si estamos online
  toggleLoader(true, 'Eliminando nota...');

  try {
    const response = await fetch(`${CONFIG.API_URL}/tools/notes/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();
    toggleLoader(false);

    if (data.success) {
      showToast('Nota Eliminada', 'Nota borrada del servidor.', 'success');
      loadNotes();
    } else {
      showToast('Error', data.message || 'No se pudo eliminar la nota.', 'error');
    }
  } catch (error) {
    toggleLoader(false);
    console.error('Error deleting note online:', error);
    
    // Respaldar delete offline si falla
    const deletedQueue = JSON.parse(localStorage.getItem('pixel_nova_offline_deleted') || '[]');
    deletedQueue.push(id);
    localStorage.setItem('pixel_nova_offline_deleted', JSON.stringify(deletedQueue));

    showToast('Servidor Offline', 'No se pudo contactar al servidor. Eliminación agendada localmente.', 'warning');
    loadNotes();
  }
}

// SINCRONIZAR COLA OFFLINE AL VOLVER A ESTAR ONLINE
async function syncOfflineData() {
  const unsyncedNotes = JSON.parse(localStorage.getItem('pixel_nova_offline_notes') || '[]');
  const deletedNotes = JSON.parse(localStorage.getItem('pixel_nova_offline_deleted') || '[]');
  
  if (unsyncedNotes.length === 0 && deletedNotes.length === 0) return;

  const token = localStorage.getItem(CONFIG.TOKEN_KEY);
  if (!token) return;

  console.log('[Sync] Iniciando sincronización de datos offline...');
  let syncCount = 0;
  let deleteCount = 0;

  // 1. Sincronizar eliminaciones
  for (const id of deletedNotes) {
    try {
      const response = await fetch(`${CONFIG.API_URL}/tools/notes/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) deleteCount++;
    } catch (e) {
      console.error('[Sync] Error al eliminar nota offline:', id, e);
    }
  }
  // Limpiar cola de eliminación
  localStorage.removeItem('pixel_nova_offline_deleted');

  // 2. Sincronizar inserciones
  const remainingOfflineNotes = [];
  for (const note of unsyncedNotes) {
    try {
      const response = await fetch(`${CONFIG.API_URL}/tools/notes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ title: note.title, content: note.content })
      });
      const data = await response.json();
      if (data.success) {
        syncCount++;
        // Si devolvió el conteo de créditos, actualizar
        if (data.dailyUsage !== undefined) {
          updateCreditsUI(data.dailyUsage, currentUser.usageLimit);
        }
      } else {
        remainingOfflineNotes.push(note);
      }
    } catch (e) {
      console.error('[Sync] Error al crear nota offline:', note, e);
      remainingOfflineNotes.push(note);
    }
  }

  // Guardar en la cola sólo las notas que fallaron
  if (remainingOfflineNotes.length > 0) {
    localStorage.setItem('pixel_nova_offline_notes', JSON.stringify(remainingOfflineNotes));
  } else {
    localStorage.removeItem('pixel_nova_offline_notes');
  }

  if (syncCount > 0 || deleteCount > 0) {
    showToast(
      'Sincronización Exitosa ⚡', 
      `Se subieron ${syncCount} notas nuevas y se eliminaron ${deleteCount} notas en la nube.`, 
      'success',
      4000
    );
    loadNotes();
  }
}

// ==========================================================================
// 🛠️ SUITE DE 20 UTILERÍAS SAAS (RENDERING & SELECCIÓN DINÁMICA)
// ==========================================================================

const SUITE_TOOLS = [
  {
    id: 'summarize',
    name: 'Resumidor de Texto 📄',
    desc: 'Acorta párrafos y conserva las ideas más relevantes del contenido.',
    icon: 'file-text',
    inputs: [
      { name: 'text', label: 'Texto original', type: 'textarea', placeholder: 'Escribe o pega tu texto extenso aquí...' },
      { name: 'sentenceCount', label: 'Número de oraciones objetivo', type: 'number', value: 2 }
    ],
    endpoint: '/tools/summarize'
  },
  {
    id: 'translate',
    name: 'Traductor Básico 🌐',
    desc: 'Traduce palabras y frases comunes localmente.',
    icon: 'languages',
    inputs: [
      { name: 'text', label: 'Texto en español', type: 'text', placeholder: 'Ej: Hola mundo, gracias por el servidor...' },
      { name: 'targetLang', label: 'Idioma destino', type: 'select', options: [{value:'en', label:'Inglés (EN)'}, {value:'fr', label:'Francés (FR)'}] }
    ],
    endpoint: '/tools/translate'
  },
  {
    id: 'ideas',
    name: 'Generador de Ideas 💡',
    desc: 'Genera propuestas innovadoras basadas en tu nicho o palabra clave.',
    icon: 'lightbulb',
    inputs: [
      { name: 'topic', label: 'Tema / Palabra Clave', type: 'text', placeholder: 'Ej: Inteligencia Artificial, Recetas saludables...' }
    ],
    endpoint: '/tools/ideas'
  },
  {
    id: 'counter',
    name: 'Contador de Texto 📊',
    desc: 'Analiza caracteres, palabras, oraciones y calcula el tiempo de lectura estimado.',
    icon: 'binary',
    inputs: [
      { name: 'text', label: 'Ingresa tu texto', type: 'textarea', placeholder: 'Pega tu texto para contar palabras...' }
    ],
    endpoint: '/tools/counter'
  },
  {
    id: 'case-convert',
    name: 'Conversor de Caja 🔠',
    desc: 'Transforma el formato del texto: MAYÚSCULAS, minúsculas, camelCase y Tipo Título.',
    icon: 'case-sensitive',
    inputs: [
      { name: 'text', label: 'Texto original', type: 'text', placeholder: 'Ej: hola mundo desde pixel nova tools' },
      { name: 'type', label: 'Tipo de Caja', type: 'select', options: [
        {value: 'upper', label: 'MAYÚSCULAS'},
        {value: 'lower', label: 'minúsculas'},
        {value: 'title', label: 'Tipo Título'},
        {value: 'camel', label: 'camelCase'}
      ]}
    ],
    endpoint: '/tools/case-convert'
  },
  {
    id: 'json-format',
    name: 'Validador JSON ⚙️',
    desc: 'Formatea y embellece tu código JSON haciéndolo legible, o minifícalo.',
    icon: 'braces',
    inputs: [
      { name: 'jsonString', label: 'Código JSON', type: 'textarea', placeholder: '{"clave": "valor", "lista": [1,2,3]}' },
      { name: 'minify', label: 'Minificar salida', type: 'checkbox', value: false }
    ],
    endpoint: '/tools/json-format'
  },
  {
    id: 'md-to-html',
    name: 'Markdown a HTML 📝',
    desc: 'Transforma código Markdown clásico a marcado limpio de etiquetas HTML.',
    icon: 'file-code',
    inputs: [
      { name: 'markdown', label: 'Código Markdown', type: 'textarea', placeholder: '# Título Principal\\n## Subtítulo\\nEste es un texto con **negrita**.' }
    ],
    endpoint: '/tools/md-to-html'
  },
  {
    id: 'password-gen',
    name: 'Generador de Contraseñas 🔑',
    desc: 'Crea contraseñas criptográficamente seguras y configurables al instante.',
    icon: 'key',
    inputs: [
      { name: 'length', label: 'Longitud de clave', type: 'number', value: 12 },
      { name: 'includeNumbers', label: 'Incluir números', type: 'checkbox', value: true },
      { name: 'includeSymbols', label: 'Incluir símbolos', type: 'checkbox', value: true }
    ],
    endpoint: '/tools/password-gen'
  },
  {
    id: 'base64',
    name: 'Codificador Base64 💾',
    desc: 'Codifica cualquier texto plano a Base64 o decodifica cadenas existentes.',
    icon: 'archive',
    inputs: [
      { name: 'text', label: 'Texto de entrada', type: 'textarea', placeholder: 'Ingresa texto plano o Base64...' },
      { name: 'operation', label: 'Operación', type: 'select', options: [
        {value: 'encode', label: 'Codificar (Encode)'},
        {value: 'decode', label: 'Decodificar (Decode)'}
      ]}
    ],
    endpoint: '/tools/base64'
  },
  {
    id: 'url-codec',
    name: 'Codificador de URL 🔗',
    desc: 'Codifica caracteres especiales para URL seguras o decodifícalos de vuelta.',
    icon: 'link',
    inputs: [
      { name: 'text', label: 'Texto / Parámetro URL', type: 'text', placeholder: 'Ej: hola mundo & compañía' },
      { name: 'operation', label: 'Operación', type: 'select', options: [
        {value: 'encode', label: 'Codificar (Encode URL)'},
        {value: 'decode', label: 'Decodificar (Decode URL)'}
      ]}
    ],
    endpoint: '/tools/url-codec'
  },
  {
    id: 'hash-gen',
    name: 'Generador de Hashes 🔐',
    desc: 'Calcula huellas digitales del texto usando los algoritmos SHA256 o MD5.',
    icon: 'lock',
    inputs: [
      { name: 'text', label: 'Texto original', type: 'text', placeholder: 'Escribe el texto secreto...' },
      { name: 'algorithm', label: 'Algoritmo', type: 'select', options: [
        {value: 'sha256', label: 'SHA-256'},
        {value: 'md5', label: 'MD-5'}
      ]}
    ],
    endpoint: '/tools/hash-gen'
  },
  {
    id: 'unit-converter',
    name: 'Conversor de Unidades ⚖️',
    desc: 'Convierte rápidamente unidades de kilómetros, millas, kilogramos, libras y grados.',
    icon: 'scale',
    inputs: [
      { name: 'value', label: 'Monto / Valor numérico', type: 'number', value: 1 },
      { name: 'from', label: 'Desde', type: 'select', options: [
        {value: 'km', label: 'Kilómetros (km)'},
        {value: 'mi', label: 'Millas (mi)'},
        {value: 'kg', label: 'Kilogramos (kg)'},
        {value: 'lb', label: 'Libras (lb)'},
        {value: 'c', label: 'Celsius (°C)'},
        {value: 'f', label: 'Fahrenheit (°F)'}
      ]},
      { name: 'to', label: 'Hacia', type: 'select', options: [
        {value: 'mi', label: 'Millas (mi)'},
        {value: 'km', label: 'Kilómetros (km)'},
        {value: 'lb', label: 'Libras (lb)'},
        {value: 'kg', label: 'Kilogramos (kg)'},
        {value: 'f', label: 'Fahrenheit (°F)'},
        {value: 'c', label: 'Celsius (°C)'}
      ]}
    ],
    endpoint: '/tools/unit-converter'
  },
  {
    id: 'currency',
    name: 'Conversor de Divisas 💵',
    desc: 'Calcula equivalencias monetarias entre USD, EUR, MXN y COP de forma local.',
    icon: 'coins',
    inputs: [
      { name: 'amount', label: 'Monto a cambiar', type: 'number', value: 100 },
      { name: 'from', label: 'Moneda origen', type: 'select', options: [
        {value: 'USD', label: 'Dólar Americano (USD)'},
        {value: 'EUR', label: 'Euro (EUR)'},
        {value: 'MXN', label: 'Peso Mexicano (MXN)'},
        {value: 'COP', label: 'Peso Colombiano (COP)'}
      ]},
      { name: 'to', label: 'Moneda destino', type: 'select', options: [
        {value: 'EUR', label: 'Euro (EUR)'},
        {value: 'USD', label: 'Dólar Americano (USD)'},
        {value: 'MXN', label: 'Peso Mexicano (MXN)'},
        {value: 'COP', label: 'Peso Colombiano (COP)'}
      ]}
    ],
    endpoint: '/tools/currency'
  },
  {
    id: 'math-eval',
    name: 'Calculadora de Expresión 🧮',
    desc: 'Evalúa de forma segura expresiones matemáticas complejas.',
    icon: 'calculator',
    inputs: [
      { name: 'expression', label: 'Expresión aritmética', type: 'text', placeholder: 'Ej: (20 * 5) + (100 / 4)' }
    ],
    endpoint: '/tools/math-eval'
  },
  {
    id: 'lorem-ipsum',
    name: 'Lorem Ipsum Generator ✍️',
    desc: 'Genera texto simulado de relleno en párrafos estructurados para tus diseños web.',
    icon: 'text',
    inputs: [
      { name: 'paragraphs', label: 'Cantidad de párrafos', type: 'number', value: 2 }
    ],
    endpoint: '/tools/lorem-ipsum'
  },
  {
    id: 'qr-gen',
    name: 'Generador de Códigos QR 🔳',
    desc: 'Obtén la representación en código QR para tus enlaces web o credenciales.',
    icon: 'qr-code',
    inputs: [
      { name: 'data', label: 'Enlace / Información', type: 'text', placeholder: 'https://pixelnova.tools' }
    ],
    endpoint: '/tools/qr-gen'
  },
  {
    id: 'regex-test',
    name: 'Probador de Regex 🔍',
    desc: 'Prueba la coincidencia de expresiones regulares personalizadas contra tu texto.',
    icon: 'search-code',
    inputs: [
      { name: 'regex', label: 'Expresión Regular (sin /)', type: 'text', placeholder: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\\\\\.[a-zA-Z]{2,}$' },
      { name: 'text', label: 'Texto de validación', type: 'textarea', placeholder: 'contacto@pixelnova.tools' }
    ],
    endpoint: '/tools/regex-test'
  },
  {
    id: 'diff-checker',
    name: 'Comparador de Diff ↔️',
    desc: 'Compara detalladamente las diferencias de líneas entre dos bloques de texto.',
    icon: 'columns',
    inputs: [
      { name: 'text1', label: 'Texto Original (Lado A)', type: 'textarea', placeholder: 'Primera versión...' },
      { name: 'text2', label: 'Texto Modificado (Lado B)', type: 'textarea', placeholder: 'Segunda versión...' }
    ],
    endpoint: '/tools/diff-checker'
  },
  {
    id: 'csv-to-json',
    name: 'Conversor CSV a JSON 📋',
    desc: 'Transforma tus hojas de cálculo separadas por comas (CSV) en JSON legible.',
    icon: 'file-spreadsheet',
    inputs: [
      { name: 'csv', label: 'Código CSV', type: 'textarea', placeholder: 'nombre,edad,pais\\nElian,24,Colombia\\nJuan,30,México' }
    ],
    endpoint: '/tools/csv-to-json'
  }
];

function renderSuiteTools() {
  const container = document.getElementById('suite-tools-container');
  if (!container) return;

  container.innerHTML = SUITE_TOOLS.map(tool => {
    return `
      <div class="card card-glow suite-tool-card" onclick="openToolModal('${tool.id}')" style="cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; height: 100%;">
        <div>
          <div style="color: var(--primary); margin-bottom: 12px; display: inline-flex; background: rgba(59,130,246,0.08); padding: 10px; border-radius: var(--radius-sm);">
            <i data-lucide="${tool.icon}" style="width: 24px; height: 24px;"></i>
          </div>
          <h4 style="font-weight: 700; margin-bottom: 6px;">${tool.name}</h4>
          <p style="color: var(--text-secondary); font-size: 0.82rem; line-height: 1.4;">${tool.desc}</p>
        </div>
        <div style="display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 0.78rem; color: var(--primary); margin-top: 16px; border-top: 1px solid rgba(255,255,255,0.03); padding-top: 10px;">
          <span>Abrir herramienta</span>
          <i data-lucide="chevron-right" style="width: 14px; height: 14px;"></i>
        </div>
      </div>
    `;
  }).join('');

  lucide.createIcons();
}

// Filtrar herramientas en tiempo real
function filterSuiteTools(query) {
  const cleanQuery = query.toLowerCase().trim();
  const cards = document.querySelectorAll('.suite-tool-card');
  
  SUITE_TOOLS.forEach((tool, idx) => {
    const card = cards[idx];
    if (!card) return;

    if (tool.name.toLowerCase().includes(cleanQuery) || tool.desc.toLowerCase().includes(cleanQuery)) {
      card.style.display = 'flex';
    } else {
      card.style.display = 'none';
    }
  });
}

let selectedTool = null;

function openToolModal(toolId) {
  selectedTool = SUITE_TOOLS.find(t => t.id === toolId);
  if (!selectedTool) return;

  document.getElementById('tool-modal-title').innerText = selectedTool.name;
  document.getElementById('tool-modal-desc').innerText = selectedTool.desc;

  // Actualizar icono del modal
  const iconWrapper = document.getElementById('tool-modal-icon-wrapper');
  iconWrapper.innerHTML = `<i data-lucide="${selectedTool.icon}" style="width: 24px; height: 24px;"></i>`;

  const inputsContainer = document.getElementById('tool-modal-inputs');
  inputsContainer.innerHTML = selectedTool.inputs.map(input => {
    let fieldHtml = '';
    
    if (input.type === 'text' || input.type === 'number') {
      const defVal = input.value !== undefined ? `value="${input.value}"` : '';
      fieldHtml = `<input type="${input.type}" id="tool-input-${input.name}" class="input-field" placeholder="${input.placeholder || ''}" ${defVal} style="background: var(--bg-primary);">`;
    } else if (input.type === 'textarea') {
      fieldHtml = `<textarea id="tool-input-${input.name}" class="input-field" style="min-height: 100px; resize: vertical;" placeholder="${input.placeholder || ''}"></textarea>`;
    } else if (input.type === 'checkbox') {
      const checked = input.value ? 'checked' : '';
      fieldHtml = `
        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--text-secondary); font-size: 0.9rem;">
          <input type="checkbox" id="tool-input-${input.name}" ${checked} style="width: 18px; height: 18px; accent-color: var(--primary);">
          <span>${input.label}</span>
        </label>
      `;
    } else if (input.type === 'select') {
      const optionsHtml = input.options.map(opt => `<option value="${opt.value}">${opt.label}</option>`).join('');
      fieldHtml = `<select id="tool-input-${input.name}" class="input-field" style="background: var(--bg-primary); cursor: pointer;">${optionsHtml}</select>`;
    }

    // Si es checkbox, el label se renderiza dentro
    if (input.type === 'checkbox') {
      return `<div class="form-group" style="margin-top: 14px;">${fieldHtml}</div>`;
    }

    return `
      <div class="form-group" style="margin-top: 14px;">
        <label class="form-label" for="tool-input-${input.name}">${input.label}</label>
        ${fieldHtml}
      </div>
    `;
  }).join('');

  // Limpiar resultados anteriores
  document.getElementById('tool-modal-result-wrapper').style.display = 'none';
  document.getElementById('tool-modal-result').innerText = '';

  // Mostrar modal
  document.getElementById('tool-modal').classList.add('active');
  lucide.createIcons();
}

function closeToolModal() {
  document.getElementById('tool-modal').classList.remove('active');
  selectedTool = null;
}

async function executeSelectedTool() {
  if (!selectedTool) return;

  const payload = {};
  
  // Extraer valores de los inputs
  for (const input of selectedTool.inputs) {
    const el = document.getElementById(`tool-input-${input.name}`);
    if (!el) continue;

    if (input.type === 'checkbox') {
      payload[input.name] = el.checked;
    } else if (input.type === 'number') {
      payload[input.name] = Number(el.value);
    } else {
      payload[input.name] = el.value;
    }

    // Validación básica de campos vacíos
    if (input.type !== 'checkbox' && (payload[input.name] === '' || payload[input.name] === undefined)) {
      showToast('Campo Requerido', `Por favor completa el campo "${input.label}"`, 'warning');
      return;
    }
  }

  // Activar animación en el botón
  const processBtn = document.getElementById('tool-modal-btn');
  const originalBtnHtml = processBtn.innerHTML;
  processBtn.disabled = true;
  processBtn.innerHTML = `<i data-lucide="refresh-cw" class="animate-spin" style="width: 16px; height: 16px; margin-right: 8px;"></i> Procesando...`;
  lucide.createIcons();

  const token = localStorage.getItem(CONFIG.TOKEN_KEY);
  let resultText = '';

  // 1. SI ESTÁ FUERA DE LÍNEA -> EJECUTAR LOGICA LOCAL DEL NAVEGADOR
  if (!navigator.onLine) {
    showToast('Modo Offline', 'Ejecutando proceso localmente en el navegador.', 'info');
    setTimeout(async () => {
      try {
        resultText = await executeToolLocally(selectedTool.id, payload);
        displayToolResult(resultText);
      } catch (err) {
        displayToolResult('Error local: ' + err.message);
      }
      processBtn.disabled = false;
      processBtn.innerHTML = originalBtnHtml;
      lucide.createIcons();
    }, 800);
    return;
  }

  // 2. SI ESTÁ EN LÍNEA -> CONSUMIR ENDPOINT EXPRESS
  try {
    const response = await fetch(`${CONFIG.API_URL}${selectedTool.endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    processBtn.disabled = false;
    processBtn.innerHTML = originalBtnHtml;
    lucide.createIcons();

    if (response.status === 403) {
      if (data.limitReached) {
        showToast('Límite de Uso', 'Has alcanzado tu límite diario de 5 usos gratuitos.', 'warning');
        closeToolModal();
        openStripeModal();
      } else {
        showToast('Exclusivo Premium', data.message, 'warning');
      }
      return;
    }

    if (data.success) {
      showToast('¡Procesado!', 'Acción ejecutada correctamente en el servidor.', 'success');
      
      // Actualizar barra de créditos si viene en la respuesta
      if (data.dailyUsage !== undefined) {
        updateCreditsUI(data.dailyUsage, currentUser.usageLimit);
      }

      // Procesar resultado según tipo
      let finalResult = '';
      if (selectedTool.id === 'summarize') finalResult = data.summary;
      else if (selectedTool.id === 'translate') finalResult = data.translatedText;
      else if (selectedTool.id === 'ideas') finalResult = data.ideas.map((idea, idx) => `${idx + 1}. ${idea}`).join('\n');
      else if (selectedTool.id === 'counter') finalResult = `Caracteres: ${data.stats.characters}\\nPalabras: ${data.stats.words}\\nOraciones: ${data.stats.sentences}\\nTiempo lectura: ${data.stats.estimatedReadTime}`;
      else if (selectedTool.id === 'case-convert') finalResult = data.result;
      else if (selectedTool.id === 'json-format') finalResult = data.result || `JSON Inválido: ${data.error}`;
      else if (selectedTool.id === 'md-to-html') finalResult = data.html;
      else if (selectedTool.id === 'password-gen') finalResult = data.password;
      else if (selectedTool.id === 'base64') finalResult = data.result;
      else if (selectedTool.id === 'url-codec') finalResult = data.result;
      else if (selectedTool.id === 'hash-gen') finalResult = `Algoritmo: ${payload.algorithm.toUpperCase()}\\nHash: ${data.hash}`;
      else if (selectedTool.id === 'unit-converter') finalResult = `Resultado: ${data.result}`;
      else if (selectedTool.id === 'currency') finalResult = `${payload.amount} ${payload.from} = ${data.result} ${payload.to}\\nTasa usada: ${data.rateUsed}`;
      else if (selectedTool.id === 'math-eval') finalResult = `Resultado: ${data.result}`;
      else if (selectedTool.id === 'lorem-ipsum') finalResult = data.text;
      else if (selectedTool.id === 'qr-gen') {
        finalResult = data.svg;
        displayToolResult(finalResult, true);
        return;
      }
      else if (selectedTool.id === 'regex-test') finalResult = `Match encontrado: ${data.matches ? 'Sí' : 'No'}\\nDetalles:\\n${JSON.stringify(data.matchDetails, null, 2)}`;
      else if (selectedTool.id === 'diff-checker') {
        finalResult = data.diff.map(line => `[Línea ${line.line}] (${line.type.toUpperCase()}): ${line.text}`).join('\n');
      }
      else if (selectedTool.id === 'csv-to-json') finalResult = JSON.stringify(data.result, null, 2);

      displayToolResult(finalResult);
    } else {
      showToast('Error', data.message || 'Error procesando la herramienta.', 'error');
    }

  } catch (error) {
    console.error('Fetch error during tools processing, executing locally:', error);
    showToast('Servidor Desconectado', 'No se pudo contactar al servidor. Corriendo en modo local offline.', 'warning');
    
    // Fallback local en caso de error de red
    try {
      resultText = await executeToolLocally(selectedTool.id, payload);
      displayToolResult(resultText);
    } catch (err) {
      displayToolResult('Error local: ' + err.message);
    }
    processBtn.disabled = false;
    processBtn.innerHTML = originalBtnHtml;
    lucide.createIcons();
  }
}

// Renderizar el resultado en el modal
function displayToolResult(result, isSVG = false) {
  const resultWrapper = document.getElementById('tool-modal-result-wrapper');
  const resultBox = document.getElementById('tool-modal-result');

  resultWrapper.style.display = 'block';
  if (isSVG) {
    resultBox.innerHTML = `<div style="display:flex; justify-content:center; background:#fff; padding:15px; border-radius:6px; margin-bottom:10px;">${result}</div>`;
  } else {
    resultBox.innerText = result;
  }
  
  resultWrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Copiar resultado al portapapeles
function copyToolResult() {
  const resultBox = document.getElementById('tool-modal-result');
  const text = resultBox.innerText;

  if (!text) {
    showToast('Alerta', 'No hay resultado para copiar.', 'warning');
    return;
  }

  navigator.clipboard.writeText(text)
    .then(() => {
      showToast('¡Copiado!', 'El resultado ha sido copiado al portapapeles.', 'success');
    })
    .catch(err => {
      console.error('Error al copiar:', err);
      showToast('Error', 'No se pudo copiar automáticamente.', 'error');
    });
}

// ==========================================================================
// 🤖 CONSOLA DE IA LOCAL (OLLAMA CLIENT)
// ==========================================================================
async function generateLocalAiResponse() {
  const promptInput = document.getElementById('ai-local-prompt');
  const consoleOutput = document.getElementById('ai-local-console');
  const actionButtons = document.getElementById('ai-local-actions');

  const prompt = promptInput.value.trim();
  const model = document.getElementById('ai-local-model').value;

  if (!prompt) {
    showToast('Alerta', 'Por favor ingresa una consulta para la IA local.', 'warning');
    return;
  }

  // Ocultar botones de acciones
  actionButtons.style.display = 'none';
  
  consoleOutput.innerHTML = `
    <span style="color: var(--primary);">[Sistema] Conectando con el motor de IA local (Ollama)...</span><br>
    <span style="color: var(--primary);">[Sistema] Usando modelo: "${model}"</span><br>
    <span style="color: var(--primary);">[Sistema] Generando respuesta offline (este proceso puede tardar segundos)...</span><br>
    <span class="cursor-typing"></span>
  `;
  consoleOutput.scrollTop = consoleOutput.scrollHeight;

  const token = localStorage.getItem(CONFIG.TOKEN_KEY);

  // Si el navegador está completamente offline (sin internet), intentamos consultar directa u offline
  try {
    const response = await fetch(`${CONFIG.API_URL}/ai/local`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ prompt, model })
    });

    const data = await response.json();

    if (response.status === 403) {
      if (data.limitReached) {
        showToast('Límite de Uso', 'Has alcanzado tu límite diario de 5 usos gratuitos.', 'warning');
        openStripeModal();
      } else {
        showToast('Exclusivo Premium', data.message, 'warning');
      }
      consoleOutput.innerHTML = `<span style="color: var(--error);">[Error] Créditos insuficientes. Hazte Premium para continuar usando la IA local.</span>`;
      return;
    }

    if (data.success) {
      // Actualizar créditos en la UI
      updateCreditsUI(data.dailyUsage, currentUser.usageLimit);
      
      // Mostrar respuesta con efecto máquina de escribir
      typewriteLocalAiText(data.response);
    } else {
      if (data.offlineTroubleshoot) {
        renderTroubleshootInstructions(data.instructions, data.errorDetails);
      } else {
        consoleOutput.innerHTML = `<span style="color: var(--error);">[Error] ${data.message || 'Error desconocido de la IA local.'}</span>`;
      }
    }

  } catch (error) {
    console.error('Local AI Express Call Failed:', error);
    consoleOutput.innerHTML += `<br><span style="color: var(--warning);">[Aviso] Backend Express inalcanzable. Intentando consulta directa a Ollama (CORS permitido)...</span><br>`;
    consoleOutput.scrollTop = consoleOutput.scrollHeight;

    try {
      const ollamaDirectResponse = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: model,
          prompt: prompt,
          stream: false
        })
      });

      const ollamaData = await ollamaDirectResponse.json();
      if (ollamaData && ollamaData.response) {
        showToast('Conexión Directa', '¡Respuesta recuperada directamente de Ollama local!', 'success');
        typewriteLocalAiText(ollamaData.response);
      } else {
        throw new Error('Respuesta directa de Ollama inválida.');
      }
    } catch (directError) {
      console.error('Ollama direct connection failed:', directError);
      
      const offlineInstructions = {
        step1: 'Descarga e instala Ollama desde https://ollama.com si no lo has hecho.',
        step2: 'Asegúrate de que la aplicación Ollama esté abierta en tu barra de tareas.',
        step3: 'Abre tu terminal y ejecuta: <code>ollama run ' + model + '</code> para descargar e iniciar el modelo.',
        step4: 'Verifica que Ollama funcione ingresando a <a href="http://localhost:11434" target="_blank" style="color: var(--primary);">http://localhost:11434</a> en tu navegador.'
      };
      renderTroubleshootInstructions(offlineInstructions, 'No se pudo establecer conexión con Ollama en el puerto 11434.');
    }
  }
}

function renderTroubleshootInstructions(instructions, errorDetails) {
  const consoleOutput = document.getElementById('ai-local-console');
  
  consoleOutput.innerHTML = `
    <div style="background: rgba(239, 68, 68, 0.05); border: 1px solid rgba(239, 68, 68, 0.15); padding: 16px; border-radius: 8px; margin-top: 10px;">
      <h4 style="color: var(--error); margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
        <i data-lucide="alert-triangle"></i> ¡IA Local Fuera de Línea!
      </h4>
      <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 14px;">
        El motor de inteligencia artificial no se pudo contactar. Sigue estos pasos para solucionarlo:
      </p>
      
      <ol style="font-size: 0.82rem; line-height: 1.6; color: var(--text-primary); padding-left: 20px; display: flex; flex-direction: column; gap: 8px;">
        <li><strong>Paso 1:</strong> ${instructions.step1}</li>
        <li><strong>Paso 2:</strong> ${instructions.step2}</li>
        <li><strong>Paso 3:</strong> ${instructions.step3}</li>
        <li><strong>Paso 4:</strong> ${instructions.step4}</li>
      </ol>
      
      <div style="margin-top: 14px; padding-top: 12px; border-top: 1px dashed rgba(255,255,255,0.05); font-size: 0.75rem; color: var(--text-muted);">
        <strong>Detalle Técnico:</strong> ${errorDetails || 'Sin detalles adicionales.'}
      </div>
    </div>
  `;
  
  lucide.createIcons();
  consoleOutput.scrollTop = consoleOutput.scrollHeight;
}

function typewriteLocalAiText(text) {
  const consoleOutput = document.getElementById('ai-local-console');
  consoleOutput.innerHTML = ""; // Limpiar sistema

  let index = 0;
  
  function type() {
    if (index < text.length) {
      const char = text.charAt(index);
      if (char === '\\n') {
        consoleOutput.innerHTML += "<br>";
      } else {
        consoleOutput.innerHTML += char;
      }
      index++;
      consoleOutput.scrollTop = consoleOutput.scrollHeight;
      setTimeout(type, 10);
    } else {
      document.getElementById('ai-local-actions').style.display = 'flex';
      showToast('Respuesta Generada', 'La respuesta local de la IA está lista.', 'success');
    }
  }

  type();
}

function copyLocalAiOutput() {
  const consoleOutput = document.getElementById('ai-local-console');
  const text = consoleOutput.innerText;

  if (!text || text.includes('Consola iniciada')) {
    showToast('Alerta', 'No hay texto generado para copiar.', 'warning');
    return;
  }

  navigator.clipboard.writeText(text)
    .then(() => {
      showToast('¡Copiado!', 'La respuesta se copió al portapapeles.', 'success');
    })
    .catch(err => {
      showToast('Error', 'No se pudo copiar automáticamente.', 'error');
    });
}

function clearLocalAiOutput() {
  document.getElementById('ai-local-console').innerHTML = `<span style="color: var(--text-muted); font-style: italic;">Consola iniciada. Esperando consultas locales...</span>`;
  document.getElementById('ai-local-actions').style.display = 'none';
  document.getElementById('ai-local-prompt').value = "";
  showToast('Consola Limpia', 'Se reinició la terminal de la IA local.', 'info');
}
