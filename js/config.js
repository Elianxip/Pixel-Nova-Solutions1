// Configuración global del cliente Pixel Nova Tools
const CONFIG = {
  // URL base para consumir la API de Node/Express
  API_URL: 'http://localhost:5000/api',
  
  // Clave del Local Storage donde se almacena el token JWT
  TOKEN_KEY: 'pixel_nova_auth_token',
  
  // Clave del Local Storage para almacenar el tema seleccionado (light/dark)
  THEME_KEY: 'pixel_nova_theme'
};

// Hacerlo accesible globalmente en el navegador
window.CONFIG = CONFIG;
