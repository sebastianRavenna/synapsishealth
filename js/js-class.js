/* Se carga en el <head>, antes del CSS: marca que hay JS disponible.
   El estado oculto de .reveal solo aplica bajo html.js (ver css/input.css),
   así el contenido queda visible si el JS no carga. */
document.documentElement.classList.add("js");
