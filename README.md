# 🚀 Pixel Nova Tools — Plataforma SaaS Digital Premium

**Pixel Nova Tools** es una suite de herramientas digitales de alta fidelidad diseñada específicamente para estudiantes, desarrolladores y creadores de contenido tecnológico. Estructurada bajo el modelo **SaaS (Software as a Service)**, la plataforma integra control de límites diarios, suscripciones premium simuladas por pasarela de pago y herramientas interactivas 100% funcionales basadas en motores de procesamiento local y conexiones IA.

La aplicación destaca por su estética moderna **Dark Mode/Glassmorphism**, transiciones suaves, notificaciones flotantes, y un loader animado de procesamiento de transacciones.

---

## 💎 Características Principales y Funcionales

### 1. 🖼️ Removedor de Fondos (Chroma Canvas Engine)
- **Motor Real**: Manipula los píxeles de una imagen cargada en un Canvas HTML5 en tiempo real.
- **Interactividad**: Permite seleccionar un color del fondo a eliminar mediante un cuentagotas automatizado o un selector manual.
- **Ajustes**: Un slider de sensibilidad (tolerancia) recalcula la distancia euclidiana de color en el espacio RGB para suavizar siluetas.
- **Visuales**: Barra deslizadora interactiva de "Antes y Después" (Split image) y escáner láser de luz azul.
- **Descargas**: Exportación instantánea en formato PNG con transparencias transparentes nativas.

### 2. 🔄 Convertidor de Archivos (Multi-Format Compressor)
- **Motor Real**: Conversión directa por GPU mediante renderizado Canvas.
- **Flujos**: Transforma imágenes entre formatos PNG, JPEG y WebP de forma local.
- **Ajustes**: Slider de porcentaje de compresión útil para ajustar el peso del archivo final.
- **Estadísticas**: Panel comparativo que detalla el tamaño original vs. final, y calcula el porcentaje exacto de ahorro en disco (ej. *"🎉 ¡Ahorraste 52% de espacio!"*).

### 3. ✍️ Redactor de Texto con IA (Gemini API Hybrid)
- **Modo Híbrido**: Opera en dos niveles según la configuración del usuario:
  - **Modo Simulado**: Genera plantillas altamente estructuradas con variables personalizadas (Emails corporativos, post de redes, reportes académicos, corrección de ortografía con diccionarios sintácticos).
  - **Modo Real**: En la pestaña de perfil, el usuario puede pegar su **API Key de Google Gemini** de forma segura. Si está presente, el cliente realiza consultas directas de Inteligencia Artificial utilizando el modelo ultra rápido `gemini-2.5-flash` del SDK oficial de Google.
- **Visuales**: Terminal de salida estilo consola de programación con efecto de tipeado letra por letra y botón de copiado rápido al portapapeles.

### 4. 🔐 Sistema de Usuarios, Roles y Límites SaaS
- **Backend Seguro**: Implementado en Node.js + Express con contraseñas cifradas vía `bcryptjs` y sesiones controladas por **JWT (JSON Web Tokens)**.
- **Límites de Suscripción**:
  - **Plan Gratis**: Límite de 5 ejecuciones de herramientas al día. El backend intercepta los consumos, los descuenta del perfil y bloquea el uso si se agotan, sugiriendo el plan Premium.
  - **Plan Premium**: Créditos ilimitados, accesos libres y descargas HD garantizadas.

### 5. 💰 Monetización (Simulador de Stripe Checkout)
- Flujo interactivo que imita fielmente la pasarela de **Stripe Checkout**.
- Formulario de tarjeta de crédito visual con actualizaciones de texto e insignias premium doradas.
- Confirmación instantánea por API y celebración visual con un **motor de partículas de confeti animadas en canvas**.

---

## 🛠️ Estructura del Código

```
Pixel Nova Tools/
├── backend/
│   ├── data/                 # Archivo de base de datos JSON autogenerado
│   ├── middleware/
│   │   └── auth.js           # Middleware de verificación JWT
│   ├── database.js           # Capa de datos flexible (JSON / Swappable MongoDB)
│   ├── server.js             # Rutas Express (Auth, Limitadores, Stripe Upgrade)
│   └── package.json          # Dependencias y scripts del backend
└── frontend/
    ├── css/
    │   ├── styles.css        # Variables HSL de diseño, resets, scrolls y modos
    │   ├── landing.css       # Estilos específicos de Landing Page y Hero
    │   ├── auth.css          # Animaciones de tabuladores de ingreso
    │   └── components.css    # Botones, loaders, modales y alertas toast
    ├── js/
    │   ├── config.js         # Endpoints y tokens del cliente
    │   ├── toasts.js         # Notificaciones flotantes inyectadas
    │   ├── tools.js          # Lógica interactiva de las 3 herramientas
    │   └── dashboard.js      # Controlador central, routers y confeti
    ├── index.html            # Landing Page de presentación
    ├── auth.html             # Pantalla de acceso y creación de cuentas
    └── dashboard.html        # Panel de control SaaS SPA
```

---

## 🚀 Instrucciones de Instalación y Ejecución

Sigue estos sencillos pasos para poner en marcha la plataforma en tu entorno local.

### 📦 Requisitos Previos
- Tener instalado [Node.js](https://nodejs.org/) (Versión 16 o superior).

---

### Paso 1: Configurar y Arrancar el Servidor Backend
Abre una terminal en tu equipo, navega hasta la carpeta del backend y pon en marcha la API.

1. **Entrar a la carpeta del backend**:
   ```bash
   cd backend
   ```

2. **Instalar las dependencias de Node.js**:
   ```bash
   npm install
   ```

3. **Ejecutar el servidor en modo desarrollo**:
   ```bash
   npm run dev
   ```

*(Verás un mensaje en consola confirmando que la base de datos local JSON se ha inicializado y que el servidor se encuentra escuchando peticiones en `http://localhost:5000`).*

---

### Paso 2: Ejecutar el Frontend Cliente
Dado que el frontend está construido en arquitectura **HTML/CSS/JS nativo**, puedes abrir la aplicación de varias formas:

- **Opción A (Recomendada)**: Usa la extensión **Live Server** de Visual Studio Code sobre la carpeta `frontend/` y abre `index.html`. Esto previene advertencias CORS locales al redirigir peticiones AJAX al backend.
- **Opción B**: Simplemente haz doble clic sobre `frontend/index.html` en tu navegador.
- **Opción C**: Sirve la carpeta `frontend` mediante un mini servidor local de npm:
  ```bash
  # Instalar un servidor estático rápido
  npm install -g serve
  # Correr sobre la carpeta frontend
  serve frontend
  ```

---

## 🗄️ Arquitectura de Base de Datos y Escalabilidad

Para garantizar un inicio con **cero configuración**, el proyecto utiliza una base de datos local en archivos estructurados JSON (`backend/data/database.json`). Sin embargo, el archivo `backend/database.js` está programado usando un patrón de abstracción.

### 🔄 Cómo Migrar a MongoDB Atlas en Producción:
Si decides desplegar este proyecto en una startup real, migrar a una base de datos en la nube es extremadamente sencillo:

1. Modifica el archivo `backend/.env`.
2. Descomenta la variable `MONGO_URI` y coloca tu enlace de conexión de MongoDB Atlas:
   ```env
   MONGO_URI=mongodb+srv://tu_usuario:tu_contraseña@cluster0.abcde.mongodb.net/pixelnova?retryWrites=true&w=majority
   ```
3. En `backend/database.js`, instala `mongoose` (`npm install mongoose`) e integra el conector correspondiente. Toda la lógica del servidor seguirá operando de forma idéntica porque consume la misma firma de métodos del objeto `Database`.

---

## 🧠 Integración Directa de Google Gemini

Para probar el **Redactor de Texto** con Inteligencia Artificial real:

1. Ve a la plataforma de desarrolladores de Google y obtén una clave gratuita en [Google AI Studio](https://aistudio.google.com/).
2. Inicia sesión en **Pixel Nova Tools**, navega al apartado **Mi Perfil** (Sidebar lateral).
3. Introduce tu clave en el campo **Google Gemini API Key**.
4. ¡Listo! Al presionar "Generar Redacción" en el escritor, el sistema llamará de forma nativa a los modelos generativos de Google y devolverá respuestas reales basadas en tus prompts. Si borras la clave, el sistema regresará al modo simulación premium de forma automática.
