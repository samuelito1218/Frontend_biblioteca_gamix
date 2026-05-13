

const API_CATALOGO   = 'http://localhost:3002';
const API_BIBLIOTECA = 'http://localhost:3004';

/* ── JWT / Sesión ────────────────────────────────────────── */
const token = localStorage.getItem('token');

if (!token) {
    window.location.href = '../index.html';
}

const payload = JSON.parse(atob(token.split('.')[1]));
const nombre  = payload.usuario || 'Usuario';

document.getElementById('userNombre').textContent = nombre;
document.getElementById('userLetra').textContent  = nombre[0].toUpperCase();

function cerrarSesion() {
    localStorage.removeItem('token');
    window.location.href = '../index.html';
}

/* Helper: headers con JWT */
function authHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
}

/* ── Estado global ───────────────────────────────────────── */
let catalogoJuegos  = [];   // todos los juegos del catálogo
let bibliotecaJuegos = [];  // IDs + datos de la biblioteca del usuario
let activeGenre     = '';

/* ── Init ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
    initParticles();
    // Primero biblioteca para conocer qué juegos ya están agregados,
    // luego catálogo para que renderCatalog() ya tenga ese estado
    await cargarBiblioteca();
    await cargarCatalogo();
    initBusquedaGlobal();
});

/* ── Catálogo (puerto 3002, público) ─────────────────────── */
async function cargarCatalogo() {
    try {
        const res  = await fetch(`${API_CATALOGO}/juegos`);
        const data = await res.json();
        catalogoJuegos = Array.isArray(data) ? data : [];
        construirGeneros();
        renderCatalog();
        renderLibrary(); // ambos arrays listos aquí
    } catch (e) {
        console.error('Error catálogo:', e);
        document.getElementById('catalogGrid').innerHTML =
            '<div class="loading-row">No se pudo conectar al catálogo (puerto 3002).</div>';
    }
}

function renderCatalog() {
    const query = (document.getElementById('searchCatalog')?.value ?? '').toLowerCase();
    const grid  = document.getElementById('catalogGrid');
    const count = document.getElementById('catalogCount');

    const filtered = catalogoJuegos.filter(g => {
        const matchSearch = !query ||
            (g.nombre        ?? '').toLowerCase().includes(query) ||
            (g.genero        ?? '').toLowerCase().includes(query) ||
            (g.plataforma    ?? '').toLowerCase().includes(query) ||
            (g.desarrollador ?? '').toLowerCase().includes(query);
        const matchGenre = !activeGenre || g.genero === activeGenre;
        return matchSearch && matchGenre;
    });

    count.textContent = `${filtered.length} juego${filtered.length !== 1 ? 's' : ''}`;

    if (!filtered.length) {
        grid.innerHTML = emptyStateHTML('No hay juegos que coincidan.');
        return;
    }

    grid.innerHTML = filtered.map(g => cardCatalogoHTML(g)).join('');
}

/* ── Biblioteca (puerto 3004, JWT) ───────────────────────── */
async function cargarBiblioteca() {
    try {
        const res  = await fetch(`${API_BIBLIOTECA}/biblioteca`, {
            headers: authHeaders()
        });

        if (!res.ok) throw new Error(`Status ${res.status}`);

        const data = await res.json();
        // Respuesta: { usuario_id, total, juegos: [{juego_id, ...}] }
        bibliotecaJuegos = Array.isArray(data.juegos) ? data.juegos : [];
        actualizarBadge();
    } catch (e) {
        console.error('Error biblioteca:', e);
        document.getElementById('libGrid').innerHTML =
            '<div class="loading-row">No se pudo conectar a la biblioteca (puerto 3004).</div>';
    }
}

function renderLibrary() {
    const query = (document.getElementById('searchLib')?.value ?? '').toLowerCase();
    const grid  = document.getElementById('libGrid');
    const count = document.getElementById('libCount');

    // Enriquecer con datos del catálogo por juego_id
    const enriquecidos = bibliotecaJuegos
        .map(b => {
            const detalle = catalogoJuegos.find(g => g.id === b.juego_id) ?? {};
            return { ...detalle, juego_id: b.juego_id };
        })
        .filter(g => {
            return !query ||
                (g.nombre     ?? '').toLowerCase().includes(query) ||
                (g.genero     ?? '').toLowerCase().includes(query) ||
                (g.plataforma ?? '').toLowerCase().includes(query);
        });

    count.textContent = `${enriquecidos.length} juego${enriquecidos.length !== 1 ? 's' : ''}`;

    if (!enriquecidos.length) {
        grid.innerHTML = emptyStateHTML('Tu biblioteca está vacía. ¡Explora la tienda!');
        return;
    }

    grid.innerHTML = enriquecidos.map(g => cardBibliotecaHTML(g)).join('');
}

function estaEnBiblioteca(juegoId) {
    return bibliotecaJuegos.some(b => b.juego_id === juegoId);
}

function actualizarBadge() {
    const badge = document.getElementById('libBadge');
    if (badge) badge.textContent = bibliotecaJuegos.length;
}

/* ── Agregar a biblioteca ────────────────────────────────── */
async function agregarJuego(juegoId) {
    try {
        const res = await fetch(`${API_BIBLIOTECA}/biblioteca`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ juego_id: juegoId })
        });

        const data = await res.json();

        if (!res.ok) {
            showToast(data.error ?? 'No se pudo agregar el juego.');
            return;
        }

        // Actualizar estado local
        bibliotecaJuegos.push({ juego_id: juegoId });
        actualizarBadge();
        renderCatalog();
        renderLibrary();
        showToast(data.mensaje ?? '¡Juego agregado a tu biblioteca!');
    } catch (e) {
        console.error('Error al agregar:', e);
        showToast('Error de conexión con la biblioteca.');
    }
}

/* ── Eliminar de biblioteca ──────────────────────────────── */
async function eliminarJuego(juegoId) {
    try {
        const res = await fetch(`${API_BIBLIOTECA}/biblioteca/${juegoId}`, {
            method: 'DELETE',
            headers: authHeaders()
        });

        const data = await res.json();

        if (!res.ok) {
            showToast(data.error ?? 'No se pudo eliminar el juego.');
            return;
        }

        bibliotecaJuegos = bibliotecaJuegos.filter(b => b.juego_id !== juegoId);
        actualizarBadge();
        renderCatalog();
        renderLibrary();
        showToast(data.mensaje ?? 'Juego eliminado de tu biblioteca.');
    } catch (e) {
        console.error('Error al eliminar:', e);
        showToast('Error de conexión con la biblioteca.');
    }
}

/* ── Géneros ─────────────────────────────────────────────── */
function construirGeneros() {
    const generos = [...new Set(catalogoJuegos.map(g => g.genero).filter(Boolean))].sort();
    const list    = document.getElementById('genreList');

    list.innerHTML = `<div class="genre-item active" onclick="filterGenre('')">Todos</div>`;
    generos.forEach(g => {
        const div = document.createElement('div');
        div.className   = 'genre-item';
        div.textContent = g;
        div.onclick     = () => filterGenre(g);
        list.appendChild(div);
    });
}

function filterGenre(genre) {
    activeGenre = genre;
    document.querySelectorAll('.genre-item').forEach(el => {
        el.classList.toggle('active', el.textContent === (genre || 'Todos'));
    });
    renderCatalog();
}

/* ── Tabs ────────────────────────────────────────────────── */
function switchTab(tab, btnEl) {
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
    if (btnEl) {
        btnEl.classList.add('active');
    } else {
        document.querySelectorAll('.nav-tab').forEach(b => {
            if (b.textContent.trim().toLowerCase() === tab) b.classList.add('active');
        });
    }

    document.getElementById('sideStore').classList.toggle('active', tab === 'store');
    document.getElementById('sideLib').classList.toggle('active',   tab === 'library');

    document.getElementById('panelStore').classList.toggle('active',   tab === 'store');
    document.getElementById('panelLibrary').classList.toggle('active', tab === 'library');
}

/* ── Búsqueda global navbar ──────────────────────────────── */
function initBusquedaGlobal() {
    const input = document.getElementById('globalSearch');
    if (!input) return;
    input.addEventListener('input', () => {
        const catalogInput = document.getElementById('searchCatalog');
        if (catalogInput) catalogInput.value = input.value;
        switchTab('store', null);
        renderCatalog();
    });
}

/* ── HTML Cards ──────────────────────────────────────────── */
function cardCatalogoHTML(g) {
    const id     = g.id;
    const owned  = estaEnBiblioteca(id);
    const nombre = g.nombre        ?? 'Sin título';
    const genero = g.genero        ?? '';
    const plat   = g.plataforma    ?? '';
    const dev    = g.desarrollador ?? '';

    const accion = owned
        ? `<button class="btn-owned" disabled>✓ En biblioteca</button>`
        : `<button class="btn-buy" onclick="agregarJuego(${id})">Agregar</button>`;

    return `
    <div class="game-card">
        <div class="game-card-img-placeholder">🎮</div>
        <div class="game-card-body">
            <div class="game-card-title">${nombre}</div>
            <div class="game-card-meta">
                ${genero ? `<span class="game-tag">${genero}</span>`   : ''}
                ${plat   ? `<span class="game-platform">${plat}</span>` : ''}
            </div>
            ${dev ? `<div style="font-size:.75rem;color:var(--text-muted);margin-top:2px">${dev}</div>` : ''}
        </div>
        <div class="game-card-footer">
            <span class="game-price free">Gratis</span>
            ${accion}
        </div>
    </div>`;
}

function cardBibliotecaHTML(g) {
    const id     = g.juego_id;
    const nombre = g.nombre     ?? `Juego #${id}`;
    const genero = g.genero     ?? '';
    const plat   = g.plataforma ?? '';

    return `
    <div class="game-card">
        <div class="game-card-img-placeholder">🎮</div>
        <div class="game-card-body">
            <div class="game-card-title">${nombre}</div>
            <div class="game-card-meta">
                ${genero ? `<span class="game-tag">${genero}</span>`   : ''}
                ${plat   ? `<span class="game-platform">${plat}</span>` : ''}
            </div>
        </div>
        <div class="game-card-footer">
            <span class="game-price free">En biblioteca</span>
            <button class="btn-remove" onclick="eliminarJuego(${id})">Quitar</button>
        </div>
    </div>`;
}

/* ── Empty state ─────────────────────────────────────────── */
function emptyStateHTML(msg) {
    return `
    <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="11" cy="11" r="8"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <p>${msg}</p>
    </div>`;
}

/* ── Toast ───────────────────────────────────────────────── */
let toastTimer = null;

function showToast(msg) {
    const toast = document.getElementById('toast');
    const span  = document.getElementById('toastMsg');
    if (!toast || !span) return;
    span.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

/* ── Partículas ──────────────────────────────────────────── */
function initParticles() {
    const container = document.getElementById('particles');
    if (!container) return;
    for (let i = 0; i < 20; i++) {
        const p    = document.createElement('div');
        p.className = 'particle';
        const size  = Math.random() * 3 + 1;
        p.style.cssText = `
            width:              ${size}px;
            height:             ${size}px;
            left:               ${Math.random() * 100}%;
            opacity:            ${Math.random() * 0.4 + 0.1};
            animation-duration: ${Math.random() * 18 + 12}s;
            animation-delay:   -${Math.random() * 18}s;
        `;
        container.appendChild(p);
    }
}