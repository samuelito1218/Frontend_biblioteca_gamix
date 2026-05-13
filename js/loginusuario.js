
const API_URL = "http://localhost:3003"; // Puerto del microservicio de usuarios


// FUNCIÓN: Decodificar el token JWT
// El token tiene 3 partes: La parte del medio (payload) tiene el rol del usuario
// Se decodifica en base64 para leerlo sin necesidad del backend

function decodificarToken(token) {
  const payload = token.split(".")[1];   // tomar solo la parte del medio
  const decodificado = atob(payload);  // decodificar de base64 a texto
  return JSON.parse(decodificado);           // convertir el texto a objeto JS
}


// FUNCIÓN: Iniciar sesión
async function iniciarSesion() {
  const usuario = document.getElementById("usuario").value;
  const password = document.getElementById("password").value;

  const res = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario, password })
  });

  const data = await res.text(); // recibe TODO como texto primero

  try {
    // INTENTA convertir ese texto a JSON
    const jsonData = JSON.parse(data);

    // Si llegó aquí es porque SÍ era JSON = login exitoso
    // porque los errores del backend son texto plano, no JSON
    localStorage.setItem("token", jsonData.token);

    // Decodificar el token para leer el rol
    const payload = decodificarToken(jsonData.token);

    mostrarMensaje(jsonData.mensaje, "success");

    // Redirigir según el rol que viene dentro del token
    setTimeout(() => {
      if (payload.rol === "admin") {
        window.location.href = "html/panelAdmin.html";   // es administrador
      } else {
        window.location.href = "html/panelUsuario.html"; // es usuario normal
      }
    }, 600);

  } catch {
    // Si el backend respondió texto plano, mostrarlo tal cual
    mostrarMensaje(data, "error");
  }
}

// FUNCIÓN: Mostrar el mensaje que viene del backend
function mostrarMensaje(texto, tipo) {
  const el = document.getElementById("mensaje");
  el.textContent = texto;   // muestra exactamente lo que respondió el backend
  el.className = tipo;    // colorea según si fue éxito o error
}


// Permitir enviar con la tecla Enter

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter") iniciarSesion();
});


// =============================================
// DECORACIÓN: Partículas flotantes (solo visual)
// =============================================
const container = document.getElementById("particles");
for (let i = 0; i < 18; i++) {
  const p = document.createElement("div");
  p.className = "particle";
  const size = Math.random() * 80 + 20;
  p.style.cssText = `
        width: ${size}px; height: ${size}px;
        left: ${Math.random() * 100}%;
        animation-duration: ${Math.random() * 20 + 15}s;
        animation-delay: ${Math.random() * -20}s;
      `;
  container.appendChild(p);
}