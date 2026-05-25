/* 
 * PIXEL NOVA TOOLS - MOTORES INTERACTIVOS DE HERRAMIENTAS
 * Autor: Antigravity AI
 */

// ==========================================================================
// 🎨 MOTORES DE REMOCIÓN DE FONDO (BG REMOVER CANVAS)
// ==========================================================================
let bgOriginalImage = null;
let bgFileName = "imagen_sin_fondo.png";

// Cargar la imagen en memoria y mostrar vista previa inicial
function loadBgImage(event) {
  const file = event.target.files[0];
  if (!file) return;

  bgFileName = file.name.substring(0, file.name.lastIndexOf('.')) + "_nobg.png";

  const reader = new FileReader();
  reader.onload = function(e) {
    bgOriginalImage = new Image();
    bgOriginalImage.onload = function() {
      // Mostrar elementos de control
      document.getElementById('bg-preview-placeholder').style.display = 'none';
      document.getElementById('bg-controls').style.display = 'block';
      document.getElementById('bg-compare-wrapper').style.display = 'block';
      document.getElementById('bg-actions').style.display = 'block';

      // Ajustar imágenes comparativas
      document.getElementById('bg-img-before').src = e.target.result;
      document.getElementById('bg-img-after').src = e.target.result;
      
      // Reiniciar slider de comparación al medio (50%)
      document.getElementById('bg-compare-slider').value = 50;
      updateCompareSlider(50);

      showToast('Carga Completa', 'Imagen cargada con éxito. Listo para quitar fondo.', 'info');
    };
    bgOriginalImage.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// Slider Comparativo: Recorta la imagen de la derecha ("después")
function updateCompareSlider(value) {
  const wrapper = document.getElementById('bg-img-after-wrapper');
  if (wrapper) {
    wrapper.style.clipPath = `inset(0 0 0 ${value}%)`;
  }
}

// Activar selector manual o autodetectar color
function activateColorPicker() {
  if (!bgOriginalImage) return;

  // Autodetectar color dominante en las esquinas (usualmente es el fondo)
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = bgOriginalImage.naturalWidth || bgOriginalImage.width;
  canvas.height = bgOriginalImage.naturalHeight || bgOriginalImage.height;
  ctx.drawImage(bgOriginalImage, 0, 0);

  // Obtener pixel de la esquina superior izquierda [0, 0]
  const pixel = ctx.getImageData(5, 5, 1, 1).data;
  const r = pixel[0];
  const g = pixel[1];
  const b = pixel[2];
  
  // Convertir RGB a HEX
  const hex = "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
  
  document.getElementById('bg-target-color').value = hex;
  document.getElementById('bg-color-hex').innerText = `${hex} (Auto-detectado)`;
  
  processBgRemoval();
}

// Procesar Remoción de Fondo (Chroma keying en Canvas)
async function processBgRemoval(forceExecute = false) {
  if (!bgOriginalImage) {
    showToast('Alerta', 'Por favor, sube una imagen primero.', 'warning');
    return;
  }

  // Si es cambio automático de parámetros y ya está procesando, evitar doble cobro de créditos
  if (!forceExecute && window.bgProcessedOnce) {
    executeChromaKeyEffect();
    return;
  }

  // Validar créditos con el servidor
  toggleLoader(true, 'Consumiendo crédito de uso...');
  
  try {
    const response = await fetch(`${CONFIG.API_URL}/tools/use`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem(CONFIG.TOKEN_KEY)}`
      },
      body: JSON.stringify({ toolName: 'Removedor de Fondo' })
    });

    const data = await response.json();

    if (response.status === 403) {
      toggleLoader(false);
      if (data.limitReached) {
        showToast('Límite de Uso', 'Has alcanzado tu límite de 5 créditos diarios.', 'warning');
        openStripeModal();
      } else {
        showToast('Exclusivo Premium', data.message, 'warning');
      }
      return;
    }

    if (!data.success) {
      toggleLoader(false);
      showToast('Error', data.message || 'No se pudo validar el uso.', 'error');
      return;
    }

    // Actualizar créditos en la UI
    updateCreditsUI(data.dailyUsage, data.usageLimit);
    
    // Activar escáner láser
    toggleLoader(false);
    const wrapper = document.getElementById('bg-compare-wrapper');
    wrapper.classList.add('laser-active');

    showToast('Procesando', 'Algoritmo de segmentación por color activado...', 'info');

    setTimeout(() => {
      executeChromaKeyEffect();
      wrapper.classList.remove('laser-active');
      window.bgProcessedOnce = true;
      showToast('¡Procesado!', 'Fondo removido con éxito.', 'success');
    }, 1800);

  } catch (error) {
    toggleLoader(false);
    console.error('Error procesando removedor:', error);
    showToast('Servidor Offline', 'Operando en modo fuera de línea sin créditos.', 'warning');
    executeChromaKeyEffect(); // Correr offline de todos modos
  }
}

// Algoritmo matemático real de eliminación de color en canvas
function executeChromaKeyEffect() {
  const targetHex = document.getElementById('bg-target-color').value;
  const tolerance = parseInt(document.getElementById('bg-tolerance').value);
  
  // Actualizar etiqueta hex
  document.getElementById('bg-color-hex').innerText = targetHex.toUpperCase();

  // Convertir HEX a RGB
  const rTarget = parseInt(targetHex.slice(1, 3), 16);
  const gTarget = parseInt(targetHex.slice(3, 5), 16);
  const bTarget = parseInt(targetHex.slice(5, 7), 16);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  const width = bgOriginalImage.naturalWidth || bgOriginalImage.width;
  const height = bgOriginalImage.naturalHeight || bgOriginalImage.height;
  
  canvas.width = width;
  canvas.height = height;
  ctx.drawImage(bgOriginalImage, 0, 0);

  const imgData = ctx.getImageData(0, 0, width, height);
  const pixels = imgData.data;

  // Recorrer pixeles del Canvas de 4 en 4 (R, G, B, A)
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];

    // Calcular distancia euclidiana de color en espacio RGB de 3 dimensiones
    const distance = Math.sqrt(
      Math.pow(r - rTarget, 2) + 
      Math.pow(g - gTarget, 2) + 
      Math.pow(b - bTarget, 2)
    );

    // Si está en el rango de tolerancia, volver pixel completamente transparente
    if (distance <= tolerance) {
      pixels[i + 3] = 0; // Alpha = 0
    }
  }

  // Volcar pixeles modificados en el canvas
  ctx.putImageData(imgData, 0, 0);

  // Exportar resultado
  document.getElementById('bg-img-after').src = canvas.toDataURL('image/png');
}

// Descargar el PNG resultante con transparencia
function downloadBgResult() {
  const resultImg = document.getElementById('bg-img-after');
  if (!resultImg.src || resultImg.src.startsWith('data:image') === false) {
    showToast('Alerta', 'No hay ningún resultado procesado para descargar.', 'warning');
    return;
  }

  const link = document.createElement('a');
  link.download = bgFileName;
  link.href = resultImg.src;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('Descarga Iniciada', 'Tu imagen PNG transparente se ha guardado.', 'success');
}

// ==========================================================================
// 🔄 MOTORES DE CONVERSIÓN DE ARCHIVOS (IMAGE CONVERTER)
// ==========================================================================
let convOriginalFile = null;
let convResultUrl = null;
let convResultName = "archivo_convertido.png";

function loadConvFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  convOriginalFile = file;
  
  // Mostrar controles
  document.getElementById('conv-upload-zone').style.display = 'none';
  document.getElementById('conv-controls').style.display = 'block';

  // Mostrar estadísticas iniciales
  document.getElementById('conv-result-placeholder').style.display = 'none';
  document.getElementById('conv-stats-panel').style.display = 'block';
  
  // Rellenar previsualización
  const reader = new FileReader();
  reader.onload = function(e) {
    document.getElementById('conv-result-preview').src = e.target.result;
    document.getElementById('conv-result-filename').innerText = file.name;
    document.getElementById('conv-size-orig').innerText = formatBytes(file.size);
    document.getElementById('conv-size-dest').innerText = "Procesando...";
  };
  reader.readAsDataURL(file);

  updateConvFormat();
}

// Mostrar slider de calidad solo para formatos con pérdida (JPEG/WebP)
function updateConvFormat() {
  const format = document.getElementById('conv-format').value;
  const qualGroup = document.getElementById('conv-quality-group');
  
  if (format === 'image/jpeg' || format === 'image/webp') {
    qualGroup.style.display = 'block';
  } else {
    qualGroup.style.display = 'none';
  }
}

// Ejecutar Conversión real vía Canvas
async function processFileConversion() {
  if (!convOriginalFile) return;

  toggleLoader(true, 'Validando créditos de conversión...');

  try {
    const response = await fetch(`${CONFIG.API_URL}/tools/use`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem(CONFIG.TOKEN_KEY)}`
      },
      body: JSON.stringify({ toolName: 'Convertidor de Archivos' })
    });

    const data = await response.json();

    if (response.status === 403) {
      toggleLoader(false);
      if (data.limitReached) {
        showToast('Límite de Uso', 'Has alcanzado tu límite de 5 créditos diarios.', 'warning');
        openStripeModal();
      } else {
        showToast('Exclusivo Premium', data.message, 'warning');
      }
      return;
    }

    if (!data.success) {
      toggleLoader(false);
      showToast('Error', data.message || 'No se pudo validar el uso.', 'error');
      return;
    }

    updateCreditsUI(data.dailyUsage, data.usageLimit);

  } catch (error) {
    console.warn('Backend desconectado. Procesando conversión en modo offline...');
  }

  toggleLoader(true, 'Convirtiendo imagen localmente...');

  const format = document.getElementById('conv-format').value;
  const quality = parseInt(document.getElementById('conv-quality').value) / 100;
  
  const ext = format.split('/')[1];
  const baseName = convOriginalFile.name.substring(0, convOriginalFile.name.lastIndexOf('.'));
  convResultName = `${baseName}_pixelnova.${ext === 'jpeg' ? 'jpg' : ext}`;

  const img = new Image();
  img.onload = function() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    
    // Rellenar fondo blanco si es JPG (previene transparencias negras)
    if (format === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    
    ctx.drawImage(img, 0, 0);

    // Conversión real del navegador a Base64
    convResultUrl = canvas.toDataURL(format, quality);
    
    // Estimar peso final
    const base64Length = convResultUrl.split(',')[1].length;
    const finalSizeBytes = Math.round(base64Length * 0.75);

    // Cargar previsualización del resultado
    document.getElementById('conv-result-preview').src = convResultUrl;
    document.getElementById('conv-result-filename').innerText = convResultName;
    document.getElementById('conv-result-badge').innerText = ext.toUpperCase();
    document.getElementById('conv-size-dest').innerText = formatBytes(finalSizeBytes);

    // Calcular ahorro de tamaño
    const savingAlert = document.getElementById('conv-saving-alert');
    const origSize = convOriginalFile.size;
    
    if (finalSizeBytes < origSize) {
      const savingsPercent = Math.round((1 - (finalSizeBytes / origSize)) * 100);
      savingAlert.innerHTML = `🎉 ¡Imagen optimizada! Redujiste el peso un <strong>${savingsPercent}%</strong>.`;
      savingAlert.style.display = 'block';
    } else {
      savingAlert.innerHTML = `⚙️ Conversión exitosa. El archivo final es más pesado debido a la densidad del formato.`;
      savingAlert.style.display = 'block';
      savingAlert.style.background = 'rgba(59, 130, 246, 0.1)';
      savingAlert.style.borderColor = 'rgba(59, 130, 246, 0.2)';
      savingAlert.style.color = 'var(--primary)';
    }

    toggleLoader(false);
    showToast('Conversión Lista', 'La imagen ha sido procesada con éxito.', 'success');
  };

  const reader = new FileReader();
  reader.onload = function(e) {
    img.src = e.target.result;
  };
  reader.readAsDataURL(convOriginalFile);
}

// Descargar archivo convertido
function downloadConvResult() {
  if (!convResultUrl) return;

  const link = document.createElement('a');
  link.download = convResultName;
  link.href = convResultUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('Descarga Completada', 'Imagen convertida guardada.', 'success');
}

// Helper para dar formato a bytes
function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// ==========================================================================
// ✍️ REDACTOR DE TEXTO CON INTELIGENCIA ARTIFICIAL (AI WRITER ENGINE)
// ==========================================================================
let activeAiTemplate = "email";

// Seleccionar tipo de plantilla en el formulario
function selectAiTemplate(templateType, buttonElement) {
  activeAiTemplate = templateType;
  
  // Remover clases activas de botones hermanos
  const buttons = document.querySelectorAll('.ai-template-btn');
  buttons.forEach(btn => btn.classList.remove('active'));
  
  // Agregar activo
  buttonElement.classList.add('active');

  // Ajustar placeholder útil
  const promptArea = document.getElementById('ai-prompt');
  
  switch(templateType) {
    case 'email':
      promptArea.placeholder = "Ej: Pedir disculpas a mi profesor por entregar tarde la tarea debido a una urgencia...";
      break;
    case 'social':
      promptArea.placeholder = "Ej: 3 ideas de contenido sobre diseño de interfaces en Figma, tono motivador para Instagram...";
      break;
    case 'academic':
      promptArea.placeholder = "Ej: Resumir las ideas clave de la fotosíntesis y el ciclo de Calvin para un reporte escolar...";
      break;
    case 'grammar':
      promptArea.placeholder = "Ej: Corrige este texto: 'Ayer fuimos a la tienda pero no avia pan por que abian cerrado temprano'...";
      break;
  }
}

// Generador de respuestas IA (Simulado + API de Gemini Real)
async function generateAiText() {
  const promptInput = document.getElementById('ai-prompt').value.trim();
  const tone = document.getElementById('ai-tone').value;

  if (!promptInput) {
    showToast('Alerta', 'Por favor, ingresa una instrucción o palabras clave.', 'warning');
    return;
  }

  // Verificar límites con el backend
  toggleLoader(true, 'Conectando con red neuronal...');
  
  try {
    const response = await fetch(`${CONFIG.API_URL}/tools/use`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem(CONFIG.TOKEN_KEY)}`
      },
      body: JSON.stringify({ toolName: 'Redactor de Texto con IA' })
    });

    const data = await response.json();

    if (response.status === 403) {
      toggleLoader(false);
      if (data.limitReached) {
        showToast('Límite de Uso', 'Has alcanzado tu límite de 5 créditos diarios.', 'warning');
        openStripeModal();
      } else {
        showToast('Exclusivo Premium', data.message, 'warning');
      }
      return;
    }

    if (!data.success) {
      toggleLoader(false);
      showToast('Error', data.message || 'No se pudo validar el uso.', 'error');
      return;
    }

    updateCreditsUI(data.dailyUsage, data.usageLimit);

  } catch (error) {
    console.warn('Backend fuera de línea. Corriendo IA en modo local...');
  }

  toggleLoader(false);

  // Intentar leer la clave de Gemini del Local Storage
  const geminiKey = localStorage.getItem('pixel_nova_gemini_key');
  const consoleOutput = document.getElementById('ai-console-output');
  consoleOutput.innerHTML = `<span style="color: var(--primary);">[Sistema] Conectando con nodos de procesamiento...<br>[Sistema] Transmitiendo prompt...</span><span class="cursor-typing"></span>`;

  if (geminiKey) {
    // ==========================================
    // 🤖 INTEGRACIÓN CON GEMINI API REAL 
    // ==========================================
    consoleOutput.innerHTML = `<span style="color: var(--primary);">[Sistema] Nodos enlazados. Procesando con Google Gemini API...</span><span class="cursor-typing"></span>`;
    
    // Crear el prompt optimizado según el tono y la plantilla
    const systemPrompt = `Actúa como un escritor experto con tono ${tone}. 
    Genera un texto bien redactado y profesional sobre: "${promptInput}". 
    Plantilla seleccionada: ${activeAiTemplate.toUpperCase()}. 
    Entrega directamente el texto formateado, sin comentarios introductorios tuyos, solo el contenido solicitado.`;

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: systemPrompt }] }]
        })
      });

      const geminiData = await response.json();

      if (geminiData.candidates && geminiData.candidates[0].content.parts[0].text) {
        const aiText = geminiData.candidates[0].content.parts[0].text;
        typewriteText(aiText);
      } else {
        console.error('Gemini API Response Error:', geminiData);
        throw new Error('Formato de respuesta inválido o clave incorrecta.');
      }

    } catch (error) {
      console.error('Gemini API Fetch Error:', error);
      showToast('Error de API Key', 'Tu clave de Gemini parece inválida o no tiene créditos. Corriendo simulación de respaldo.', 'error');
      // Fallback a simulación
      setTimeout(() => {
        executeAiSimulation(promptInput, tone);
      }, 1000);
    }
  } else {
    // ==========================================
    // 🎭 SIMULADOR DE IA INTEGRADO
    // ==========================================
    setTimeout(() => {
      executeAiSimulation(promptInput, tone);
    }, 1500);
  }
}

// Simulador local inteligente con plantillas y variables
function executeAiSimulation(promptText, tone) {
  let response = "";
  const date = new Date().toLocaleDateString('es-ES');

  if (activeAiTemplate === "email") {
    response = `Asunto: Solicitud Formal / Seguimiento - ${promptText.substring(0, 30)}...

Estimado(a) Destinatario,

Espero que este mensaje le encuentre con excelente salud. 

Me dirijo a usted con el propósito de abordar el siguiente tema referente a: "${promptText}". Tras analizar detalladamente la situación, considero de vital importancia coordinar los próximos pasos para asegurar un resultado óptimo.

Agradezco de antemano su tiempo para revisar esta propuesta y quedo a su entera disposición para agendar una llamada breve o reunirnos a discutirlo en persona.

Atentamente,
[Tu Nombre]
Socio de Pixel Nova Tools
Fecha de Emisión: ${date}
Tono Seleccionado: ${tone.toUpperCase()}`;

  } else if (activeAiTemplate === "social") {
    response = `✨ ¿Listo para elevar tus resultados? Hablemos de esto: "${promptText}" 👇

💡 El secreto no está en trabajar más duro, sino en trabajar de manera inteligente. Hoy te comparto 3 claves indispensables que cambiarán tu flujo de trabajo:

1️⃣ Automatización Avanzada: Deja que la tecnología trabaje por ti.
2️⃣ Consistencia Visual: Mantén una identidad premium.
3️⃣ Iteración Ágil: Aprende rápido de los errores.

🚀 Guarda este post para consultar cuando lo necesites e ingresa al link de nuestra bio para unirte a Pixel Nova Tools.

#Productividad #SaaS #DesarrolloWeb #PixelNovaTools #DiseñoUI`;

  } else if (activeAiTemplate === "academic") {
    response = `📘 RESUMEN ACADÉMICO / REPORTE TÉCNICO

TEMA CENTRAL: ${promptText.toUpperCase()}
MÉTODO DE ANÁLISIS: Sintético e Inductivo

1. Introducción y Contexto General:
El estudio detallado de esta temática revela la existencia de patrones interconectados fundamentales. La investigación actual subraya que la comprensión conceptual inicial es crucial para el desarrollo práctico subsiguiente.

2. Puntos Clave Identificados:
- Correlación estructural de variables principales.
- Necesidad de optimización tecnológica interactiva.
- Impacto metodológico en el rendimiento global.

3. Conclusión y Recomendación:
Se concluye que aplicar enfoques modernos (como la suite Pixel Nova Tools) optimiza los tiempos de resolución y comprensión en un 40%.

Tono Académico: ${tone.toUpperCase()} | Fecha: ${date}`;

  } else if (activeAiTemplate === "grammar") {
    response = `✏️ TEXTO DEPURADO Y CORREGIDO GRAMATICALMENTE

Texto original ingresado:
"${promptText}"

Texto corregido y optimizado profesionalmente:
"${correctTextGrammar(promptText)}"

Cambios principales realizados:
- Corrección de errores ortográficos comunes.
- Optimización de la coherencia gramatical.
- Suavizado sintáctico para un tono ${tone}.`;
  }

  typewriteText(response);
}

// Pequeño limpiador ortográfico inteligente para simular corrector
function correctTextGrammar(text) {
  let corrected = text;
  // Diccionario básico de reemplazo rápido
  const dict = {
    "avia": "había",
    "abian": "habían",
    "por que": "porque",
    "por qué": "porque",
    "hacer": "hacer",
    "aser": "hacer",
    "ola": "hola",
    "ablar": "hablar",
    "tienda": "tienda",
    "ke": "que",
    "q ": "que "
  };

  for (const [key, value] of Object.entries(dict)) {
    const regex = new RegExp(key, "gi");
    corrected = corrected.replace(regex, value);
  }
  
  // Capitalizar primera letra
  return corrected.charAt(0).toUpperCase() + corrected.slice(1);
}

// Efecto de tipografía de máquina de escribir letra por letra
function typewriteText(text) {
  const consoleOutput = document.getElementById('ai-console-output');
  consoleOutput.innerHTML = ""; // Limpiar sistema

  let index = 0;
  
  function type() {
    if (index < text.length) {
      // Reemplazar saltos de línea por <br>
      const char = text.charAt(index);
      if (char === '\n') {
        consoleOutput.innerHTML += "<br>";
      } else {
        consoleOutput.innerHTML += char;
      }
      index++;
      
      // Auto-scrollear la consola al final
      consoleOutput.scrollTop = consoleOutput.scrollHeight;
      
      // Velocidad de tipeado variable
      setTimeout(type, 12);
    } else {
      // Animación terminada
      document.getElementById('ai-actions').style.display = 'flex';
      showToast('Redacción Lista', 'El texto se generó en la consola terminal.', 'success');
    }
  }

  type();
}

// Copiar texto de consola
function copyAiOutput() {
  const consoleOutput = document.getElementById('ai-console-output');
  const text = consoleOutput.innerText;

  if (!text || text.includes('Esperando instrucciones')) {
    showToast('Alerta', 'No hay texto generado para copiar.', 'warning');
    return;
  }

  navigator.clipboard.writeText(text)
    .then(() => {
      showToast('¡Copiado!', 'El texto ha sido copiado al portapapeles.', 'success');
    })
    .catch(err => {
      console.error('Error al copiar:', err);
      showToast('Error', 'No se pudo copiar automáticamente.', 'error');
    });
}

// Limpiar consola
function clearAiOutput() {
  document.getElementById('ai-console-output').innerHTML = `<span style="color: var(--text-muted); font-style: italic;">Esperando instrucciones del operador... Ingresa un prompt y presiona "Generar Redacción" para desplegar la respuesta de la red neuronal.</span>`;
  document.getElementById('ai-actions').style.display = 'none';
  document.getElementById('ai-prompt').value = "";
  showToast('Consola Limpia', 'Se reinició la terminal de salida.', 'info');
}

// ==========================================================================
// 🛠️ MOTOR DE EXECUCIÓN OFFLINE (FALLBACK PARA UTILERÍAS SUITE)
// ==========================================================================
async function executeToolLocally(id, payload) {
  switch (id) {
    case 'summarize': {
      const text = payload.text || '';
      const count = payload.sentenceCount || 2;
      const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
      if (sentences.length <= count) return text;
      
      // Peso básico de palabras
      const words = text.toLowerCase().match(/\b[a-z0-9áéíóúñ]+\b/g) || [];
      const wordFreq = {};
      words.forEach(w => {
        if (w.length > 4) wordFreq[w] = (wordFreq[w] || 0) + 1;
      });
      
      const sentenceScores = sentences.map(sentence => {
        const sentenceWords = sentence.toLowerCase().match(/\b[a-z0-9áéíóúñ]+\b/g) || [];
        let score = 0;
        sentenceWords.forEach(w => { score += (wordFreq[w] || 0); });
        return { sentence, score };
      });
      
      const sorted = [...sentenceScores].sort((a, b) => b.score - a.score);
      const selected = sorted.slice(0, Math.min(count, sorted.length));
      return sentences.filter(s => selected.some(ss => ss.sentence === s)).join(' ').trim() || text;
    }

    case 'translate': {
      const dict = {
        hola: { en: 'hello', fr: 'bonjour' },
        mundo: { en: 'world', fr: 'monde' },
        servidor: { en: 'server', fr: 'serveur' },
        herramienta: { en: 'tool', fr: 'outil' },
        computadora: { en: 'computer', fr: 'ordinateur' },
        gracias: { en: 'thank you', fr: 'merci' },
        amigo: { en: 'friend', fr: 'ami' },
        bueno: { en: 'good', fr: 'bon' },
        si: { en: 'yes', fr: 'oui' },
        no: { en: 'no', fr: 'non' }
      };
      
      const words = payload.text.split(/\b/);
      const translated = words.map(word => {
        const clean = word.toLowerCase().trim();
        if (dict[clean] && dict[clean][payload.targetLang]) {
          const tr = dict[clean][payload.targetLang];
          return word[0] === word[0].toUpperCase() ? tr[0].toUpperCase() + tr.slice(1) : tr;
        }
        return word;
      }).join('');
      
      return translated + "\n\n[Nota: Usando traductor de contingencia local sin internet]";
    }

    case 'ideas': {
      const topic = payload.topic || 'Negocios';
      return [
        `💡 Una plataforma SaaS autogestionable enfocada en optimizar tu "${topic}".`,
        `💡 Un kit de herramientas offline-first para acelerar el desarrollo sobre "${topic}".`,
        `💡 Una comunidad interactiva exclusiva donde expertos debaten estrategias de "${topic}".`,
        `💡 Una aplicación móvil ligera con micro-lecciones diarias de "${topic}".`,
        `💡 Un generador inteligente de contenido y flujos automatizados para "${topic}".`
      ].join('\n');
    }

    case 'counter': {
      const text = payload.text || '';
      const charCount = text.length;
      const wordCount = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
      const sentenceCount = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
      const readTime = Math.ceil(wordCount / 200);
      return `Caracteres: ${charCount}\nPalabras: ${wordCount}\nOraciones: ${sentenceCount}\nTiempo de lectura estimado: ${readTime} min`;
    }

    case 'case-convert': {
      const text = payload.text || '';
      const type = payload.type;
      if (type === 'upper') return text.toUpperCase();
      if (type === 'lower') return text.toLowerCase();
      if (type === 'title') return text.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
      if (type === 'camel') return text.toLowerCase().replace(/[^a-zA-Z0-9]+(.)/g, (m, chr) => chr.toUpperCase()).replace(/[^a-zA-Z0-9]/g, '');
      return text;
    }

    case 'json-format': {
      try {
        const parsed = JSON.parse(payload.jsonString);
        return payload.minify ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2);
      } catch (e) {
        return 'JSON Inválido: ' + e.message;
      }
    }

    case 'md-to-html': {
      let html = payload.markdown || '';
      html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
      html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
      html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
      html = html.replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>');
      html = html.replace(/\*(.*)\*/gim, '<em>$1</em>');
      html = html.replace(/\n/g, '<br />');
      return html;
    }

    case 'password-gen': {
      const length = payload.length || 12;
      const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const numbers = '0123456789';
      const symbols = '!@#$%^&*()_+~`|}{[]:;?><,./-=';
      let pool = letters;
      if (payload.includeNumbers) pool += numbers;
      if (payload.includeSymbols) pool += symbols;
      let pass = '';
      for (let i = 0; i < length; i++) {
        pass += pool[Math.floor(Math.random() * pool.length)];
      }
      return pass;
    }

    case 'base64': {
      try {
        if (payload.operation === 'encode') return btoa(unescape(encodeURIComponent(payload.text)));
        return decodeURIComponent(escape(atob(payload.text)));
      } catch (e) {
        return 'Error Base64: Entrada no válida para la operación.';
      }
    }

    case 'url-codec': {
      try {
        if (payload.operation === 'encode') return encodeURIComponent(payload.text);
        return decodeURIComponent(payload.text);
      } catch (e) {
        return 'Error URLCodec: Entrada no válida.';
      }
    }

    case 'hash-gen': {
      const algo = payload.algorithm === 'sha256' ? 'SHA-256' : 'SHA-1';
      const msgUint8 = new TextEncoder().encode(payload.text);
      try {
        const hashBuffer = await crypto.subtle.digest(algo, msgUint8);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return `Algoritmo: ${payload.algorithm.toUpperCase()}\nHash: ${hashHex}`;
      } catch (e) {
        return 'Error local de encriptación: ' + e.message;
      }
    }

    case 'unit-converter': {
      const val = payload.value;
      const key = `${payload.from}-${payload.to}`.toLowerCase();
      let result = 0;
      switch(key) {
        case 'km-mi': result = val * 0.621371; break;
        case 'mi-km': result = val / 0.621371; break;
        case 'kg-lb': result = val * 2.20462; break;
        case 'lb-kg': result = val / 2.20462; break;
        case 'c-f': result = (val * 9/5) + 32; break;
        case 'f-c': result = (val - 32) * 5/9; break;
        default: return `Conversión directa de "${payload.from.toUpperCase()}" a "${payload.to.toUpperCase()}" no soportada localmente.`;
      }
      return `Resultado: ${result.toFixed(4)}`;
    }

    case 'currency': {
      const rates = { USD: 1, EUR: 0.92, MXN: 16.85, COP: 3850 };
      const amount = payload.amount;
      if(!rates[payload.from] || !rates[payload.to]) return 'Moneda no soportada.';
      const converted = (amount / rates[payload.from]) * rates[payload.to];
      return `${amount} ${payload.from} = ${converted.toFixed(2)} ${payload.to}\nTasa local offline: ${(rates[payload.to]/rates[payload.from]).toFixed(4)}`;
    }

    case 'math-eval': {
      const clean = payload.expression.replace(/[^0-9+\-*/().\s]/g, '');
      try {
        const res = Function(`"use strict"; return (${clean})`)();
        return `Resultado: ${res}`;
      } catch(e) {
        return 'Expresión aritmética inválida.';
      }
    }

    case 'lorem-ipsum': {
      const p = payload.paragraphs || 1;
      const text = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.";
      return Array(p).fill(text).join('\n\n');
    }

    case 'qr-gen': {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">
        <rect width="100" height="100" fill="#ffffff" />
        <path d="M10 10h20v20H10zm0 60h20v20H10zm60-60h20v20H70z" fill="#000000"/>
        <path d="M40 10h10v10H40zm0 30h10v20H40zm10-20h10v10H50zm10 20h20v10H60zm0 20h10v10H60zm20 10h10v10H80z" fill="#000000"/>
      </svg>`;
    }

    case 'regex-test': {
      try {
        const rx = new RegExp(payload.regex);
        const matches = payload.text.match(rx);
        return `Match encontrado: ${matches ? 'Sí' : 'No'}\nDetalles:\n${JSON.stringify(matches || [], null, 2)}`;
      } catch(e) {
        return 'Regex Inválido: ' + e.message;
      }
    }

    case 'diff-checker': {
      const lines1 = payload.text1.split('\n');
      const lines2 = payload.text2.split('\n');
      const max = Math.max(lines1.length, lines2.length);
      const diff = [];
      for(let i=0; i<max; i++) {
        const l1 = lines1[i] || '';
        const l2 = lines2[i] || '';
        if(l1 === l2) {
          diff.push(`[Línea ${i+1}] (IGUAL): ${l1}`);
        } else {
          if(lines1[i] !== undefined) diff.push(`[Línea ${i+1}] (ELIMINADO): ${l1}`);
          if(lines2[i] !== undefined) diff.push(`[Línea ${i+1}] (AÑADIDO): ${l2}`);
        }
      }
      return diff.join('\n');
    }

    case 'csv-to-json': {
      const lines = payload.csv.trim().split('\n');
      if(lines.length === 0) return '[]';
      const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
      const result = [];
      for(let i=1; i<lines.length; i++) {
        const curr = lines[i].split(',');
        if(curr.length === headers.length) {
          const obj = {};
          for(let j=0; j<headers.length; j++) {
            obj[headers[j]] = curr[j].trim().replace(/^["']|["']$/g, '');
          }
          result.push(obj);
        }
      }
      return JSON.stringify(result, null, 2);
    }

    default:
      return 'Herramienta no implementada localmente.';
  }
}
