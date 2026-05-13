
const API_URL = "http://localhost:3003"; // Puerto del microservicio de usuarios


// Registrar usuario
async function registrarse() {
    // Leer los valores del formulario
    const nombre = document.getElementById("nombre").value;
    const usuario = document.getElementById("usuario").value;
    const correo = document.getElementById("correo").value;
    const password = document.getElementById("password").value;

    // Petición POST ese fecth basicmente es http://localhost:3003/registro
    const res = await fetch(`${API_URL}/registro`, { // con la funcion fetch se llama a la api, sirve para peticiones http
        method: "POST",

        headers: { "Content-Type": "application/json" }, //los header es información extra de la petición
        body: JSON.stringify({ nombre, usuario, correo, password }) // js trabana con objetos pero HTTP no recibe eso
        // por eso se usa jsonstringify ya que me permite pasar de obeto a json
    });

    // Leer la respuesta del backend tal cual y la convierte en texto, que son los mensajes de try cathch que puse en el backend
    const data = await res.text();


    mostrarMensaje(data, "error");  
    
}


// FUNCIÓN: Mostrar el mensaje que viene del backend
function mostrarMensaje(texto, tipo) {
    const el = document.getElementById("mensaje");
    el.textContent = texto;   // muestra exactamente lo que respondió el backend
    el.className = tipo;    // colorea según si fue éxito o error
}


// Permitir enviar con la tecla Enter
document.addEventListener("keydown", (e) => {
    if (e.key === "Enter") registrarse();
});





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
