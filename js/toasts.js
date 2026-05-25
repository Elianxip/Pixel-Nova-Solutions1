// Sistema de Notificaciones Toast - Pixel Nova Tools
// Autor: Antigravity AI

(function() {
  // Asegurar que exista el contenedor de Toasts en el DOM
  function getOrCreateContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  // Definir SVGs para cada tipo de notificación
  const icons = {
    success: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
    error: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`,
    warning: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
    info: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`
  };

  /**
   * Mostrar una notificación Toast flotante en pantalla
   * @param {string} title Título de la notificación
   * @param {string} message Mensaje o descripción
   * @param {'success'|'error'|'warning'|'info'} type Tipo de alerta
   * @param {number} duration Tiempo en milisegundos en pantalla (0 para permanente)
   */
  function showToast(title, message, type = 'info', duration = 4000) {
    const container = getOrCreateContainer();

    // Validar tipo de toast
    const toastType = ['success', 'error', 'warning', 'info'].includes(type) ? type : 'info';

    // Crear elemento toast
    const toast = document.createElement('div');
    toast.className = `toast toast-${toastType}`;
    
    // Contruir HTML interno
    toast.innerHTML = `
      <div class="toast-icon">
        ${icons[toastType]}
      </div>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-message">${message}</div>
      </div>
      <div class="toast-close">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </div>
    `;

    // Agregar al contenedor
    container.appendChild(toast);

    // Evento de cierre manual al hacer clic en la X
    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => {
      dismissToast(toast);
    });

    // Auto-cierre por tiempo
    let autoCloseTimer;
    if (duration > 0) {
      autoCloseTimer = setTimeout(() => {
        dismissToast(toast);
      }, duration);
    }

    // Remover temporizador al pasar el cursor (opcional, previene cierre inesperado mientras lee)
    toast.addEventListener('mouseenter', () => {
      if (autoCloseTimer) clearTimeout(autoCloseTimer);
    });

    toast.addEventListener('mouseleave', () => {
      if (duration > 0) {
        autoCloseTimer = setTimeout(() => {
          dismissToast(toast);
        }, 1500); // Dar 1.5s extra al salir
      }
    });
  }

  // Animación de salida y remoción del DOM
  function dismissToast(toast) {
    if (toast.classList.contains('toast-leave')) return;
    
    toast.classList.add('toast-leave');
    
    // Esperar a que termine la transición de salida en CSS
    toast.addEventListener('animationend', () => {
      toast.remove();
      
      // Limpiar contenedor si no quedan toasts activos
      const container = document.getElementById('toast-container');
      if (container && container.childNodes.length === 0) {
        container.remove();
      }
    });
  }

  // Exponer globalmente en window
  window.showToast = showToast;
})();
