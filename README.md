# GAMIX — Frontend Panel Usuario

Documentación del módulo `panelUsuario` del proyecto GAMIX. Este panel es la interfaz principal que ve el usuario tras iniciar sesión: permite explorar el catálogo de juegos y gestionar su biblioteca personal.

---

## Estructura de archivos

```
FRONTUSUARIOS/
├── css/
│   └── styleUsuario.css      ← Estilos completos del panel
├── html/
│   └── panelUsuario.html     ← Estructura HTML del panel
├── js/
│   └── panelusuario.js       ← Lógica y conexión a microservicios
└── img/
    └── logo.png
```

---

## Microservicios conectados

El panel se comunica con 3 microservicios Node.js independientes:

| Microservicio | Puerto | Auth       | Descripción                        |
|---------------|--------|------------|------------------------------------|
| Usuarios      | 3003   | JWT        | Login, registro  |
| Catálogo      | 3002   | -  | Lista de todos los juegos          |
| Biblioteca    | 3004   | JWT Bearer | Juegos del usuario autenticado   |

Las URLs base están declaradas al inicio de `panelusuario.js`:

```js
const API_CATALOGO   = 'http://localhost:3002';
const API_BIBLIOTECA = 'http://localhost:3004';
```

---

## HTML — `panelUsuario.html`

Estructura semántica dividida en 4 zonas:

### 1. Capas de fondo decorativo
```html
<div class="bg-layer"></div>      <!-- Gradientes radiales de color -->
<div class="bg-grid"></div>       <!-- Cuadrícula sutil de fondo -->
<div class="particles" id="particles"></div>  <!-- Partículas generadas por JS -->
<div class="bg-watermark">GAMIX</div>         <!-- Texto marca de agua -->
```
Estas capas son puramente visuales, con `position: fixed` y `pointer-events: none`, sin interferir con la UI.

### 2. Navbar
```html
<nav class="navbar">
    <!-- Izquierda: logo + buscador global -->
    <!-- Centro: tabs Store / Library -->
    <!-- Derecha: chip de usuario + botón Salir -->
</nav>
```
- El **buscador global** (`#globalSearch`) sincroniza su valor con el buscador interno del catálogo y hace `switchTab('store')` automáticamente.
- Los **tabs** (`Store`, `Library`) llaman a `switchTab(tab, this)` al hacer clic.
- El **chip de usuario** muestra el nombre e inicial extraídos del JWT.
- El **botón Salir** llama a `cerrarSesion()`.

### 3. Sidebar
```html
<aside class="sidebar">
    <!-- Navegación: links Store y Library con badge contador -->
    <!-- Géneros: lista dinámica generada por JS -->
</aside>
```
- El **badge** (`#libBadge`) muestra en tiempo real cuántos juegos hay en la biblioteca.
- La **lista de géneros** (`#genreList`) se construye dinámicamente desde los géneros únicos del catálogo.

### 4. Main — Panels
```html
<main class="main">
    <div class="panel active" id="panelStore">   <!-- Store -->
    <div class="panel"        id="panelLibrary"> <!-- Library -->
</main>
```
Solo uno tiene la clase `active` a la vez. Cada panel tiene su propio buscador interno y su grid de cards (`#catalogGrid`, `#libGrid`).

### Toast de notificaciones
```html
<div id="toast"><div class="toast-dot"></div><span id="toastMsg"></span></div>
```
Aparece desde abajo con animación al llamar `showToast(mensaje)`.

---

## JS — `panelusuario.js`

### Autenticación JWT

Al cargar el script (antes del `DOMContentLoaded`), se verifica el token:

```js
const token = localStorage.getItem('token');
if (!token) window.location.href = '../index.html'; // redirige si no hay sesión

const payload = JSON.parse(atob(token.split('.')[1])); // decodifica el payload
const nombre  = payload.usuario || 'Usuario';
```

El payload del JWT contiene `{ id, usuario, rol }`. El nombre se muestra en el navbar y la inicial en el avatar.

```js
function cerrarSesion() {
    localStorage.removeItem('token');
    window.location.href = '../index.html';
}
```

### Helper de headers

Todas las peticiones a la biblioteca requieren el token en el header:

```js
function authHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
}
```

---

### Estado global

```js
let catalogoJuegos   = [];  // Array con todos los juegos del catálogo
let bibliotecaJuegos = [];  // Array con los juegos del usuario { juego_id, ... }
let activeGenre      = '';  // Género activo para filtrar ('' = Todos)
```

---

### Orden de inicialización (importante)

```js
document.addEventListener('DOMContentLoaded', async () => {
    initParticles();
    await cargarBiblioteca(); // 1° — llena bibliotecaJuegos[]
    await cargarCatalogo();   // 2° — llena catalogoJuegos[], luego renderiza ambos
    initBusquedaGlobal();
});
```

El orden es deliberado: la biblioteca se carga **primero** para que cuando el catálogo se renderice, `estaEnBiblioteca()` ya tenga los datos correctos y muestre el estado real de cada juego (✓ En biblioteca vs. Agregar) desde el primer render, incluso al recargar la página.

---

### Catálogo — `GET localhost:3002/juegos`

```js
async function cargarCatalogo() {
    const res  = await fetch(`${API_CATALOGO}/juegos`); // sin auth
    catalogoJuegos = await res.json();
    construirGeneros(); // extrae géneros únicos para el sidebar
    renderCatalog();    // renderiza las cards del store
    renderLibrary();    // re-renderiza biblioteca (ya con nombres del catálogo)
}
```

`renderCatalog()` filtra `catalogoJuegos` por texto de búsqueda y género activo, luego genera el HTML de cada card.

---

### Biblioteca — `GET localhost:3004/biblioteca`

```js
async function cargarBiblioteca() {
    const res  = await fetch(`${API_BIBLIOTECA}/biblioteca`, { headers: authHeaders() });
    const data = await res.json(); // { usuario_id, total, juegos: [{juego_id}, ...] }
    bibliotecaJuegos = data.juegos;
    actualizarBadge();
    // NO renderiza aquí — espera a que el catálogo esté listo
}
```

`renderLibrary()` enriquece cada entrada de `bibliotecaJuegos` cruzándola con `catalogoJuegos` por `juego_id` para obtener nombre, género y plataforma:

```js
const enriquecidos = bibliotecaJuegos.map(b => {
    const detalle = catalogoJuegos.find(g => g.id === b.juego_id) ?? {};
    return { ...detalle, juego_id: b.juego_id };
});
```

---

### Agregar juego — `POST localhost:3004/biblioteca`

```js
async function agregarJuego(juegoId) {
    const res = await fetch(`${API_BIBLIOTECA}/biblioteca`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ juego_id: juegoId })
    });
    // Actualiza estado local sin recargar la página
    bibliotecaJuegos.push({ juego_id: juegoId });
    actualizarBadge();
    renderCatalog();   // actualiza botón a "✓ En biblioteca"
    renderLibrary();   // muestra el nuevo juego en la biblioteca
}
```

La validación de duplicados la hace el backend (responde `409` si ya existe).

---

### Quitar juego — `DELETE localhost:3004/biblioteca/:juego_id`

```js
async function eliminarJuego(juegoId) {
    await fetch(`${API_BIBLIOTECA}/biblioteca/${juegoId}`, {
        method: 'DELETE',
        headers: authHeaders()
    });
    bibliotecaJuegos = bibliotecaJuegos.filter(b => b.juego_id !== juegoId);
    actualizarBadge();
    renderCatalog();  // restaura el botón "Agregar"
    renderLibrary();  // elimina la card de la biblioteca
}
```

---

### Géneros

```js
function construirGeneros() {
    // Extrae géneros únicos del catálogo, los ordena alfabéticamente
    const generos = [...new Set(catalogoJuegos.map(g => g.genero).filter(Boolean))].sort();
    // Genera los items del sidebar dinámicamente
}

function filterGenre(genre) {
    activeGenre = genre; // '' = todos
    renderCatalog();     // re-renderiza con el filtro aplicado
}
```

---

### Tabs

```js
function switchTab(tab, btnEl) {
    // Actualiza clases active en: nav-tabs, sidebar-links, panels
}
```

Llamado desde el HTML con `onclick="switchTab('store', this)"` en los botones del navbar y desde `onclick="switchTab('library', null)"` en los links del sidebar.

---

### UI helpers

| Función | Descripción |
|---|---|
| `showToast(msg)` | Muestra notificación animada en la parte inferior. Auto-oculta en 2.8s. |
| `emptyStateHTML(msg)` | Genera HTML del estado vacío (ícono + mensaje) cuando no hay resultados. |
| `estaEnBiblioteca(id)` | Retorna `true` si `id` está en `bibliotecaJuegos`. Determina qué botón mostrar en cada card del catálogo. |
| `actualizarBadge()` | Actualiza el número del badge en el link "Library" del sidebar. |
| `initParticles()` | Genera 20 partículas flotantes con tamaño, posición y duración aleatoria. |
| `initBusquedaGlobal()` | Enlaza el input del navbar con el buscador interno del catálogo. |

---

## CSS — `styleUsuario.css`

El CSS usa **variables CSS** para toda la paleta, derivadas del diseño original del proyecto:

```css
:root {
    --bg:          #0a0c10;   /* fondo principal */
    --bg-card:     #13151c;   /* fondo de cards y navbar */
    --bg-input:    #1a1d27;   /* fondo de inputs */
    --border:      #1e2130;   /* bordes */
    --accent:      #1db992;   /* verde principal */
    --accent-dark: #0f7a60;   /* verde oscuro (gradientes, badge) */
    --accent-glow: rgba(29,185,146,0.12); /* fondo activo translúcido */
    --text:        #e8eaf0;   /* texto principal */
    --text-muted:  #4b5263;   /* texto secundario */
    --danger:      #e05c5c;   /* rojo (logout, quitar) */
    --success:     #22c55e;   /* verde claro (precio gratis) */
}
```

### Layout principal

El panel usa un layout de **3 capas fijas**:

```
┌─────────────────────────────────────────┐
│              .navbar (64px)             │
├──────────────┬──────────────────────────┤
│   .sidebar   │        .main             │
│   (220px)    │    (flex: 1, scroll)     │
└──────────────┴──────────────────────────┘
```

`.shell` usa `position: fixed; inset: 0` para ocupar exactamente el viewport sin desplazamiento.

### Componentes CSS destacados

- **`.game-card`** — `display: flex; flex-direction: column` con `aspect-ratio: 16/9` en el placeholder de imagen.
- **`.game-grid`** — `grid-template-columns: repeat(auto-fill, minmax(210px, 1fr))` para grid responsive automático.
- **`.panel` / `.panel.active`** — `display: none` / `display: block` para el tab switching sin JS de animación.
- **`#toast`** — `transform: translateY(80px)` en reposo, `translateY(0)` con clase `.show`, usando `cubic-bezier(.34,1.56,.64,1)` para el rebote.
- **`.navbar::after`** — línea de acento degradada debajo del navbar con `linear-gradient`.

### Responsive

| Breakpoint | Cambio |
|---|---|
| `≤ 900px` | Sidebar oculto (`display: none`) |
| `≤ 600px` | Grid de 2 columnas, nombre de usuario oculto, tabs más compactos |

---

## Flujo completo de una sesión

```
1. Usuario llega al panel (viene del login con token en localStorage)
2. JS decodifica el JWT → muestra nombre en navbar
3. cargarBiblioteca() → GET :3004/biblioteca con Bearer token
4. cargarCatalogo()   → GET :3002/juegos (público)
5. construirGeneros() → genera sidebar dinámico
6. renderCatalog()    → cards con estado correcto (Agregar / ✓ En biblioteca)
7. renderLibrary()    → cards enriquecidas con datos del catálogo
8. Usuario filtra por género o busca → re-render en tiempo real
9. Usuario agrega juego → POST :3004/biblioteca → actualiza estado local → re-render
10. Usuario quita juego → DELETE :3004/biblioteca/:id → actualiza estado local → re-render
11. Usuario cierra sesión → removeItem('token') → redirect a index.html
```