const API_URL = "http://localhost:3003";

// Variables globales para guardar el id seleccionado en los modales
let idParaBloquear = null;
let idParaEliminar = null;


// AL CARGAR LA PÁGINA:
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    // Si no hay token, redirigir al login
    if (!token) {
        window.location.href = "../index.html";
        return;
    }

    // Leer el nombre del admin desde el token JWT
    const payload    = JSON.parse(atob(token.split(".")[1]));
    const adminLetra = payload.usuario ? payload.usuario[0].toUpperCase() : "A";
    document.getElementById("adminNombre").textContent  = payload.usuario || "Admin";
    document.querySelector(".admin-avatar").textContent = adminLetra;

    // Cargar usuarios y conteo por separado
    cargarUsuarios();
    contarUsuarios();
});


// FUNCIÓN: Cargar todos los usuarios Llama al GET /usuarios
async function cargarUsuarios() {
    const token = localStorage.getItem("token");
    mostrarEstado("Cargando usuarios...");

    const res  = await fetch(`${API_URL}/usuarios`, {
        headers: { "Authorization": `Bearer ${token}` }
    });

    const data = await res.json(); // array de usuarios con campo 'estado' incluido

    ocultarEstado();
    renderizarUsuarios(data);
}


// FUNCIÓN: Cargar estadísticas  Llama al GET /statsusuarios
async function contarUsuarios() {
    const token = localStorage.getItem("token");
    const res  = await fetch(`${API_URL}/contarUsuarios`, {
        headers: { "Authorization": `Bearer ${token}` }
    });
    const data = await res.json(); // { total, activos, bloqueados }
    document.getElementById("totalUsuarios").textContent   = data.total;
    document.getElementById("totalActivos").textContent    = data.activos;
    document.getElementById("totalBloqueados").textContent = data.bloqueados;
}

// FUNCIÓN: Renderizar los usuarios en la tabla
function renderizarUsuarios(usuarios) {
    const tbody = document.getElementById("tbodyUsuarios");
    tbody.innerHTML = "";

    if (usuarios.length === 0) { mostrarEstado("No se encontraron usuarios");
        return;}

    usuarios.forEach(u => {
        const inicial = u.nombre ? u.nombre[0].toUpperCase() : "?";

        // Solo formatear la fecha para mostrarla legible
        const fechaMostrar = u.fecha_bloqueado
            ? new Date(u.fecha_bloqueado).toLocaleString("es-CO", {
                day: "2-digit", month: "2-digit", year: "numeric",
                hour: "2-digit", minute: "2-digit"
            })
            : "—";

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>
                <div class="user-cell">
                    <div class="user-avatar">${inicial}</div>
                    <div>
                        <div class="user-nombre">${u.nombre}</div>
                        <div class="user-id">#${u.id}</div>
                    </div>
                </div>
            </td>
            <td>${u.usuario}</td>
            <td>${u.correo}</td>
            <td>
                <span class="badge ${u.estado}">
                    ${u.estado === 'bloqueado' ? 'Bloqueado' : 'Activo'}
                </span>
            </td>
            <td>${fechaMostrar}</td>
            <td>
                <div class="acciones">
                    <button class="btn-accion btn-bloquear" onclick="abrirModalBloquear(${u.id}, '${u.nombre}')">
                        Bloquear
                    </button>
                    <button class="btn-accion btn-eliminar" onclick="abrirModalEliminar(${u.id}, '${u.nombre}')">
                        Eliminar
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}


// FUNCIÓN: Buscar usuariom Llama al GET /buscarusuarios?q=termino
// El backend hace el filtro con LIKE en SQL y devuelve los resultados
async function buscarUsuario() {
    const termino  = document.getElementById("inputBuscar").value;
    const token    = localStorage.getItem("token");
    const btnClear = document.getElementById("btnClear");
    const tag      = document.getElementById("resultadoTag");

    // Mostrar/ocultar botón de limpiar
    btnClear.classList.toggle("visible", termino.length > 0);

    // Si el campo está vacío, volver a cargar todos
    if (!termino) {
        tag.textContent = "";
        cargarUsuarios();
        return;
    }

    // Petición al backend con el término como query param (?q=termino)
    // q fue elnomrbe que se le dio en el backend, La parte después del ? es lo que se llama query parameter. El formato es siempre nombre=valor
    const res  = await fetch(`${API_URL}/buscarusuarios?q=${termino}`, {
        headers: { "Authorization": `Bearer ${token}` }
    });

    const data = await res.json(); // el backend ya devuelve los filtrados

    // Mostrar cuántos resultados devolvió el backend
    tag.textContent = `${data.length} resultado${data.length !== 1 ? 's' : ''}`;

    renderizarUsuarios(data);
}


// FUNCIÓN: Limpiar búsqueda y recargar todos los usuarios
function limpiarBusqueda() {
    document.getElementById("inputBuscar").value        = "";
    document.getElementById("btnClear").classList.remove("visible");
    document.getElementById("resultadoTag").textContent = "";
    cargarUsuarios();
}

// Guarda el id para usarlo al confirmar
function abrirModalBloquear(id, nombre) {
    idParaBloquear = id;
    document.getElementById("modalNombreUsuario").textContent = nombre;
    document.getElementById("fechaBloqueo").value             = "";
    document.getElementById("modalBloquear").classList.add("visible");
}


// FUNCIÓN: Confirmar bloqueo  Llama al PUT /bloquearusuario/:id con la fecha elegida
async function confirmarBloqueo() {
    const token        = localStorage.getItem("token");
    const fechaBloqueo = document.getElementById("fechaBloqueo").value;

    const res = await fetch(`${API_URL}/bloquearusuario/${idParaBloquear}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ fecha_bloqueado: fechaBloqueo })
    });

    // Mostrar exactamente lo que respondió el backend
    const data = await res.text();
    cerrarModal();
    mostrarToast(data, res.ok ? "success" : "error");

    // Recargar tabla y stats para reflejar el cambio
    cargarUsuarios();
    contarUsuarios();
}


// FUNCIÓN: Abrir modal de eliminación
function abrirModalEliminar(id, nombre) {
    idParaEliminar = id;
    document.getElementById("modalNombreEliminar").textContent = nombre;
    document.getElementById("modalEliminar").classList.add("visible");
}


// FUNCIÓN: Confirmar eliminación Llama al DELETE /eliminarusuario/:id
async function confirmarEliminar() {
    const token = localStorage.getItem("token");

    const res = await fetch(`${API_URL}/eliminarusuario/${idParaEliminar}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
    });

    // Mostrar exactamente lo que respondió el backend
    const data = await res.text();
    cerrarModalEliminar();
    mostrarToast(data, res.ok ? "success" : "error");

    // Recargar tabla y stats para reflejar el cambio
    cargarUsuarios();
    contarUsuarios();
}


// FUNCIÓN: Cerrar sesión Elimina el token del localStorage y redirige al login
function cerrarSesion() {
    localStorage.removeItem("token");
    window.location.href = "../index.html";
}


// FUNCIÓN: Mostrar mensaje de estado en la tabla
function mostrarEstado(texto) {
    const el = document.getElementById("estadoMsg");
    el.textContent = texto;
    el.classList.add("visible");
}

function ocultarEstado() {
    document.getElementById("estadoMsg").classList.remove("visible");
}


// FUNCIÓN: Mostrar toast con el mensaje exacto del backend
// tipo: "success" | "error"
function mostrarToast(texto, tipo) {
    const toast       = document.getElementById("toast");
    toast.textContent = texto;
    toast.className   = `toast ${tipo} visible`;

    // Desaparece solo después de 3 segundos
    setTimeout(() => { toast.className = "toast"; }, 3000);
}


// Cerrar modales
function cerrarModal()         { document.getElementById("modalBloquear").classList.remove("visible"); }
function cerrarModalEliminar() { document.getElementById("modalEliminar").classList.remove("visible"); }

// Cerrar modal al hacer clic fuera de él
document.getElementById("modalBloquear").addEventListener("click", function(e) {
    if (e.target === this) cerrarModal();
});
document.getElementById("modalEliminar").addEventListener("click", function(e) {
    if (e.target === this) cerrarModalEliminar();
});