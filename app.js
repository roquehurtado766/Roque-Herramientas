const DB_NAME = "roque_herramientas_db";
const DB_VERSION = 1;
const STORE_NAME = "herramientas";
const THEME_KEY = "roque_tema";

const SINONIMOS = {
  cortar: ["machete", "cuchillo", "navaja", "sierra", "segueta", "tijera", "filo", "podar"],
  monte: ["machete", "rozar", "maleza", "campo", "selva", "desmalezar"],
  golpear: ["martillo", "maceta", "mazo", "cincel", "clavo"],
  medir: ["metro", "cinta", "nivel", "escuadra", "calibrador"],
  ajustar: ["llave", "alicate", "pinza", "destornillador", "copa"]
};

const els = {
  body: document.body,
  selectorTema: document.getElementById("selector-tema"),
  contador: document.getElementById("contador-total"),
  buscador: document.getElementById("buscador"),
  lista: document.getElementById("lista-herramientas"),
  btnNueva: document.getElementById("btn-nueva"),
  btnExportar: document.getElementById("btn-exportar"),
  inputImportar: document.getElementById("input-importar"),
  modal: document.getElementById("modal-form"),
  form: document.getElementById("form-herramienta"),
  modalTitulo: document.getElementById("modal-titulo"),
  btnCerrar: document.getElementById("btn-cerrar-modal"),
  btnCancelar: document.getElementById("btn-cancelar"),
  campoId: document.getElementById("campo-id"),
  campoNombre: document.getElementById("campo-nombre"),
  campoUso: document.getElementById("campo-uso"),
  campoValor: document.getElementById("campo-valor"),
  campoEtiquetas: document.getElementById("campo-etiquetas"),
  campoImagen: document.getElementById("campo-imagen"),
  previewWrap: document.getElementById("preview-wrap"),
  previewImg: document.getElementById("preview-img"),
  btnAgregarCaract: document.getElementById("btn-agregar-caract"),
  listaCaractForm: document.getElementById("lista-caract-form")
};

let herramientas = [];
let imagenActualDataUrl = "";

function abrirDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function obtenerTodas() {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function guardarItem(item) {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function eliminarItem(id) {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function normalizar(texto = "") {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function expandirTerminos(consulta) {
  const limpia = normalizar(consulta);
  if (!limpia) return [];
  const palabras = limpia.split(/\s+/);
  const expandidas = new Set(palabras);
  for (const p of palabras) {
    if (SINONIMOS[p]) {
      SINONIMOS[p].forEach((s) => expandidas.add(normalizar(s)));
    }
  }
  return [...expandidas];
}

function coincideBusqueda(item, consulta) {
  const terminos = expandirTerminos(consulta);
  if (!terminos.length) return true;
  const texto = normalizar([
    item.nombre,
    item.uso,
    item.valor,
    item.etiquetas,
    ...(item.caracteristicas || [])
  ].join(" "));
  return terminos.some((t) => texto.includes(t));
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderizar() {
  const total = herramientas.length;
  els.contador.textContent = `${total} ${total === 1 ? "herramienta registrada" : "herramientas registradas"}`;

  const filtradas = herramientas.filter((item) => coincideBusqueda(item, els.buscador.value));

  if (!filtradas.length) {
    els.lista.innerHTML = `<div class="card empty-state">No hay herramientas que coincidan con la búsqueda.</div>`;
    return;
  }

  els.lista.innerHTML = filtradas.map((item) => {
    const caracts = (item.caracteristicas || [])
      .filter(Boolean)
      .map((c) => `<li>${escapeHtml(c)}</li>`)
      .join("");

    const media = item.imagen
      ? `<img src="${item.imagen}" alt="${escapeHtml(item.nombre)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';"><span class="tool-fallback" style="display:none;">Imagen no disponible</span>`
      : `<span class="tool-fallback">Sin fotografía</span>`;

    return `
      <article class="tool-card">
        <div class="tool-photo-wrap">${media}</div>
        <div class="tool-body">
          <div class="tool-top">
            <h2 class="tool-name">${escapeHtml(item.nombre)}</h2>
            <span class="tool-value">${escapeHtml(item.valor)}</span>
          </div>
          <p class="tool-use">${escapeHtml(item.uso)}</p>
          ${caracts ? `<ol class="tool-features">${caracts}</ol>` : ""}
          <div class="tool-actions">
            <button type="button" class="btn btn-ghost" data-editar="${item.id}">Editar</button>
            <button type="button" class="btn btn-danger" data-eliminar="${item.id}">Eliminar</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function agregarFilaCaracteristica(valor = "") {
  const li = document.createElement("li");
  li.innerHTML = `
    <div class="caract-row">
      <input type="text" class="caract-input" value="${escapeHtml(valor)}" placeholder="Describe una característica">
      <button type="button" class="btn btn-small btn-ghost btn-subir" title="Subir">↑</button>
      <button type="button" class="btn btn-small btn-ghost btn-bajar" title="Bajar">↓</button>
      <button type="button" class="btn btn-small btn-danger btn-quitar" title="Quitar">✕</button>
    </div>
  `;
  els.listaCaractForm.appendChild(li);
}

function establecerPreview(dataUrl) {
  imagenActualDataUrl = dataUrl || "";
  if (imagenActualDataUrl) {
    els.previewImg.src = imagenActualDataUrl;
    els.previewWrap.classList.add("has-img");
  } else {
    els.previewImg.removeAttribute("src");
    els.previewWrap.classList.remove("has-img");
  }
}

function abrirModal(item = null) {
  els.form.reset();
  els.listaCaractForm.innerHTML = "";

  if (item) {
    els.modalTitulo.textContent = "Editar herramienta";
    els.campoId.value = item.id;
    els.campoNombre.value = item.nombre || "";
    els.campoUso.value = item.uso || "";
    els.campoValor.value = item.valor || "";
    els.campoEtiquetas.value = item.etiquetas || "";
    establecerPreview(item.imagen || "");
    const list = item.caracteristicas && item.caracteristicas.length ? item.caracteristicas : [""];
    list.forEach((c) => agregarFilaCaracteristica(c));
  } else {
    els.modalTitulo.textContent = "Nueva herramienta";
    els.campoId.value = "";
    establecerPreview("");
    agregarFilaCaracteristica("");
  }

  els.modal.showModal();
}

function leerArchivoComoDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function aplicarTema(tema) {
  els.body.setAttribute("data-theme", tema);
  els.selectorTema.value = tema;
  localStorage.setItem(THEME_KEY, tema);
}

async function init() {
  const temaGuardado = localStorage.getItem(THEME_KEY) || "oscuro";
  aplicarTema(temaGuardado);

  herramientas = await obtenerTodas();
  herramientas.sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0));
  renderizar();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

els.selectorTema.addEventListener("change", (e) => aplicarTema(e.target.value));
els.buscador.addEventListener("input", renderizar);
els.btnNueva.addEventListener("click", () => abrirModal(null));
els.btnCerrar.addEventListener("click", () => els.modal.close());
els.btnCancelar.addEventListener("click", () => els.modal.close());
els.btnAgregarCaract.addEventListener("click", () => agregarFilaCaracteristica(""));

els.listaCaractForm.addEventListener("click", (e) => {
  const li = e.target.closest("li");
  if (!li) return;
  if (e.target.classList.contains("btn-quitar")) {
    li.remove();
  } else if (e.target.classList.contains("btn-subir") && li.previousElementSibling) {
    li.parentNode.insertBefore(li, li.previousElementSibling);
  } else if (e.target.classList.contains("btn-bajar") && li.nextElementSibling) {
    li.parentNode.insertBefore(li.nextElementSibling, li);
  }
});

els.campoImagen.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const dataUrl = await leerArchivoComoDataUrl(file);
  establecerPreview(dataUrl);
});

els.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const caracteristicas = [...els.listaCaractForm.querySelectorAll(".caract-input")]
    .map((input) => input.value.trim())
    .filter(Boolean);

  const id = els.campoId.value || `tool-${Date.now()}`;
  const item = {
    id,
    nombre: els.campoNombre.value.trim(),
    uso: els.campoUso.value.trim(),
    valor: els.campoValor.value.trim(),
    etiquetas: els.campoEtiquetas.value.trim(),
    imagen: imagenActualDataUrl,
    caracteristicas,
    actualizado: Date.now()
  };

  await guardarItem(item);
  herramientas = await obtenerTodas();
  herramientas.sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0));
  renderizar();
  els.modal.close();
});

els.lista.addEventListener("click", async (e) => {
  const editId = e.target.dataset.editar;
  const delId = e.target.dataset.eliminar;

  if (editId) {
    const item = herramientas.find((h) => h.id === editId);
    if (item) abrirModal(item);
  } else if (delId) {
    if (confirm("¿Eliminar esta herramienta del inventario?")) {
      await eliminarItem(delId);
      herramientas = herramientas.filter((h) => h.id !== delId);
      renderizar();
    }
  }
});

els.btnExportar.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(herramientas, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "roque-herramientas-respaldo.json";
  a.click();
  URL.revokeObjectURL(url);
});

els.inputImportar.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const datos = JSON.parse(await file.text());
    if (!Array.isArray(datos)) throw new Error("Formato inválido");
    for (const item of datos) {
      if (item && item.nombre) {
        await guardarItem({
          id: item.id || `tool-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          nombre: String(item.nombre),
          uso: String(item.uso || ""),
          valor: String(item.valor || ""),
          etiquetas: String(item.etiquetas || ""),
          imagen: item.imagen || "",
          caracteristicas: Array.isArray(item.caracteristicas) ? item.caracteristicas : [],
          actualizado: item.actualizado || Date.now()
        });
      }
    }
    herramientas = await obtenerTodas();
    herramientas.sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0));
    renderizar();
    alert("Respaldo importado correctamente.");
  } catch {
    alert("No se pudo importar el archivo JSON.");
  } finally {
    e.target.value = "";
  }
});

init();
