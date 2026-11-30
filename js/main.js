/**
 * Synapsis Health — main.js
 * Funcionalidad: menú mobile, scroll reveal, navbar scroll,
 * smooth scroll y formulario de contacto.
 * (Los tabs de servicios viven en servicios-tabs.js.)
 */

document.addEventListener("DOMContentLoaded", () => {
  initMobileMenu();
  initScrollReveal();
  initNavbarScroll();
  initSmoothScroll();
  initContactForm();
});


/* ============================================================
   MOBILE MENU — slide-in desde la derecha
   ============================================================ */
function initMobileMenu() {
  const toggle  = document.getElementById("menu-toggle");
  const menu    = document.getElementById("mobile-menu");
  const overlay = document.getElementById("menu-overlay");
  const close   = document.getElementById("menu-close");
  if (!toggle || !menu) return;

  const focusableSelector = 'a[href], button:not([disabled])';

  const trapFocus = (e) => {
    if (e.key !== "Tab") return;
    const focusable = menu.querySelectorAll(focusableSelector);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // Cerrado, el menú lleva `inert` (en el HTML): no recibe foco ni lo leen
  // los lectores de pantalla aunque siga en el DOM fuera de pantalla.
  const open = () => {
    menu.removeAttribute("inert");
    toggle.setAttribute("aria-expanded", "true");
    menu.classList.replace("translate-x-full", "translate-x-0");
    overlay?.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    close?.focus();
    menu.addEventListener("keydown", trapFocus);
  };
  const shut = () => {
    menu.classList.replace("translate-x-0", "translate-x-full");
    overlay?.classList.add("hidden");
    document.body.style.overflow = "";
    menu.removeEventListener("keydown", trapFocus);
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
    menu.setAttribute("inert", "");
  };

  toggle.addEventListener("click", open);
  close?.addEventListener("click", shut);
  overlay?.addEventListener("click", shut);
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !menu.classList.contains("translate-x-full")) shut();
  });
  menu.querySelectorAll("a").forEach(a => a.addEventListener("click", shut));
}


/* ============================================================
   SCROLL REVEAL — IntersectionObserver
   ============================================================ */
function initScrollReveal() {
  const els = document.querySelectorAll(".reveal");
  if (!els.length) return;

  const obs = new IntersectionObserver(
    entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("visible"); obs.unobserve(e.target); }
    }),
    { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
  );
  els.forEach(el => obs.observe(el));
}


/* ============================================================
   NAVBAR — fondo al scrollear
   ============================================================ */
function initNavbarScroll() {
  const nav = document.getElementById("navbar");
  if (!nav) return;

  const isDarkHero = nav.hasAttribute("data-navbar-dark");

  const update = () => {
    if (window.scrollY > 60) {
      nav.classList.add("bg-white/95", "backdrop-blur-md", "shadow-sm");
      if (isDarkHero) nav.classList.remove("navbar-dark");
    } else {
      nav.classList.remove("bg-white/95", "backdrop-blur-md", "shadow-sm");
      if (isDarkHero) nav.classList.add("navbar-dark");
    }
  };
  window.addEventListener("scroll", update, { passive: true });
  update();
}


/* ============================================================
   SMOOTH SCROLL — para anchors #id
   ============================================================ */
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener("click", e => {
      const target = document.querySelector(anchor.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      const offset = document.getElementById("navbar")?.offsetHeight || 0;
      window.scrollTo({
        top: target.getBoundingClientRect().top + window.scrollY - offset - 20,
        behavior: "smooth",
      });
    });
  });
}


/* ============================================================
   CONTACT FORM
   ============================================================ */
const RATE_LIMIT_KEY = "sh_form_last_submit";
const RATE_LIMIT_MS  = 30_000; // 30 segundos entre envíos

/** Texto traducido (i18n.js). Si i18n.js no cargó, devuelve la clave. */
function tr(key, vars) {
  return typeof translate === "function" ? translate(key, vars) : key;
}

function initContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) return;

  const btn = form.querySelector('button[type="submit"]');
  const feedback = document.getElementById("form-feedback");
  const success = document.getElementById("form-success");
  const turnstile = initTurnstile();

  // El éxito queda visible hasta el próximo intento de envío
  const showSuccess = () => { if (success) success.hidden = false; };

  form.addEventListener("submit", async e => {
    e.preventDefault();
    clearFieldErrors();
    if (success) success.hidden = true;
    feedback?.classList.add("hidden");

    const data = Object.fromEntries(new FormData(form).entries());

    // 1. Honeypot: si el campo oculto "website" tiene valor → bot detectado
    if (data.website && data.website.trim() !== "") {
      // Respuesta falsa positiva para no alertar al bot
      showSuccess();
      form.reset();
      return;
    }

    // 2. Rate limiting: bloquear si pasó menos de 30s desde el último envío
    const lastSubmit = parseInt(localStorage.getItem(RATE_LIMIT_KEY) || "0", 10);
    const now = Date.now();
    if (now - lastSubmit < RATE_LIMIT_MS) {
      const secsLeft = Math.ceil((RATE_LIMIT_MS - (now - lastSubmit)) / 1000);
      showFeedback(feedback, tr("contact.form.rateLimit", { seconds: secsLeft }));
      return;
    }

    // 3. Validación de campos (en el orden del formulario)
    const errors = [];
    if (!data.nombre || data.nombre.trim().length < 2) {
      errors.push(["nombre", "contact.form.error.name"]);
    }
    if (!data.email) {
      errors.push(["email", "contact.form.error.emailRequired"]);
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      errors.push(["email", "contact.form.error.emailInvalid"]);
    }
    if (!data.telefono || data.telefono.trim().length < 8) {
      errors.push(["telefono", "contact.form.error.phone"]);
    } else if (!/^[\d\s+\-().]{8,}$/.test(data.telefono.trim())) {
      errors.push(["telefono", "contact.form.error.phoneFormat"]);
    }
    if (!data.mensaje || data.mensaje.trim().length < 10) {
      errors.push(["mensaje", "contact.form.error.message"]);
    }
    if (errors.length) {
      errors.forEach(([fieldId, key]) => setFieldError(fieldId, tr(key)));
      // Un solo aviso: el foco va al primer campo con error y el lector de
      // pantalla lee su label, que es inválido y su mensaje (aria-describedby).
      document.getElementById(errors[0][0])?.focus();
      return;
    }

    // 4. Turnstile (solo si está activo): hace falta el token antes de enviar
    if (turnstile && !data["cf-turnstile-response"]) {
      showFeedback(feedback, tr("contact.form.error.turnstile"));
      return;
    }

    const originalLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = tr("contact.form.sending");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Server error");

      localStorage.setItem(RATE_LIMIT_KEY, String(Date.now()));
      showSuccess();
      form.reset();
    } catch (err) {
      console.error("Contact form error:", err);
      showFeedback(feedback, tr("contact.form.error.send"));
    } finally {
      btn.disabled = false;
      btn.textContent = originalLabel;
      // El token de Turnstile es de un solo uso: pedir uno nuevo
      if (turnstile) turnstile.reset();
    }
  });
}

/**
 * Cloudflare Turnstile. Se activa solo si #turnstile-widget tiene data-sitekey.
 * El widget agrega al form un input oculto "cf-turnstile-response" que viaja
 * con el resto de los campos y se valida en api/contact.js.
 */
function initTurnstile() {
  const container = document.getElementById("turnstile-widget");
  const sitekey = container && container.dataset.sitekey;
  if (!sitekey) return null;

  let widgetId = null;
  container.hidden = false;
  window.__onTurnstileLoad = () => {
    widgetId = window.turnstile.render(container, { sitekey });
  };

  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__onTurnstileLoad";
  script.async = true;
  script.defer = true;
  document.head.appendChild(script);

  return {
    reset() {
      if (window.turnstile && widgetId !== null) window.turnstile.reset(widgetId);
    },
  };
}

function setFieldError(fieldId, msg) {
  const input = document.getElementById(fieldId);
  const error = document.getElementById(fieldId + "-error");
  if (input) input.setAttribute("aria-invalid", "true");
  if (error) error.textContent = msg;
}

function clearFieldErrors() {
  document.querySelectorAll("[aria-invalid]").forEach(el => el.removeAttribute("aria-invalid"));
  document.querySelectorAll(".error-message").forEach(el => el.textContent = "");
}

/** Aviso de error general del formulario (rate limit, red, Turnstile). */
let feedbackTimer = null;
function showFeedback(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.className = "mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3";
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => el.classList.add("hidden"), 8000);
}
