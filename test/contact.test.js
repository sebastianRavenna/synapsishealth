/**
 * Tests de api/contact.js. No manda mails: se reemplaza el transporter de
 * nodemailer por un mock antes de cargar el handler.
 *   npm test
 */
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const nodemailer = require("nodemailer");

const sent = [];
nodemailer.createTransport = () => ({
  sendMail: async (mail) => {
    sent.push(mail);
    return { messageId: "mock" };
  },
});

process.env.SMTP_USER = "web@example.com";
process.env.CONTACT_TO = "destino@example.com";
delete process.env.TURNSTILE_SECRET_KEY;
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
delete process.env.SITE_URL;

const handler = require("../api/contact.js");

let ipCounter = 0;
async function call(body, { method = "POST", headers } = {}) {
  // IP distinta por request para que el rate limit no interfiera entre tests
  const req = {
    method,
    body,
    headers: headers || { "x-forwarded-for": `10.0.0.${++ipCounter}, 172.16.0.1` },
    socket: {},
  };
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; },
  };
  await handler(req, res);
  return res;
}

const valid = () => ({
  nombre: "Ana Pérez",
  email: "ana@example.com",
  telefono: "+54 9 11 1234-5678",
  organizacion: "Hospital X",
  mensaje: "MENSAJE-UNICO-12345 quiero saber más sobre ETES.",
  website: "",
});

beforeEach(() => { sent.length = 0; });

test("body válido: 200 y dos mails", async () => {
  const res = await call(valid());
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.success, true);
  assert.equal(sent.length, 2);
  const [notif, confirm] = sent;
  assert.equal(notif.to, "destino@example.com");
  assert.equal(notif.replyTo, "ana@example.com");
  assert.match(notif.html, /MENSAJE-UNICO-12345/);
  assert.match(notif.html, /https:\/\/www\.synapsishealth\.com\.ar\/assets\/icons\/logo-light\.png/);
  assert.equal(confirm.to, "ana@example.com");
});

test("la confirmación al usuario no repite el mensaje", async () => {
  await call(valid());
  const confirm = sent[1];
  assert.doesNotMatch(confirm.html, /MENSAJE-UNICO-12345/);
  assert.doesNotMatch(confirm.html, /Tu mensaje/);
  assert.match(confirm.html, /Hola Ana Pérez,/);
  assert.match(confirm.html, /Recibimos tu mensaje/);
});

test("organizacion es opcional", async () => {
  const body = valid();
  delete body.organizacion;
  const res = await call(body);
  assert.equal(res.statusCode, 200);
});

test("campos no string: 400 y no se manda nada", async () => {
  const cases = [
    { nombre: { a: 1 } },
    { nombre: ["Ana"] },
    { email: 12345 },
    { telefono: 1112345678 },
    { organizacion: { $gt: "" } },
    { mensaje: true },
  ];
  for (const override of cases) {
    const res = await call({ ...valid(), ...override });
    assert.equal(res.statusCode, 400, JSON.stringify(override));
  }
  assert.equal(sent.length, 0);
});

test("body ausente o no objeto: 400", async () => {
  for (const body of [undefined, null, "nombre=x", ["a"]]) {
    const res = await call(body);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(sent.length, 0);
});

test("mensaje de 5000 caracteres: 400", async () => {
  const res = await call({ ...valid(), mensaje: "a".repeat(5000) });
  assert.equal(res.statusCode, 400);
  assert.equal(sent.length, 0);
});

test("límites de largo por campo", async () => {
  const over = {
    nombre: "a".repeat(101),
    email: "a".repeat(250) + "@x.co",
    telefono: "1".repeat(31),
    organizacion: "a".repeat(151),
    mensaje: "a".repeat(1001),
  };
  for (const [field, value] of Object.entries(over)) {
    const res = await call({ ...valid(), [field]: value });
    assert.equal(res.statusCode, 400, field);
  }
  const res = await call({ ...valid(), mensaje: "a".repeat(1000) });
  assert.equal(res.statusCode, 200, "1000 caracteres exactos se aceptan");
});

test("honeypot completo: 200 falso y no se manda nada", async () => {
  const res = await call({ ...valid(), website: "http://spam.example" });
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.success, true);
  assert.equal(sent.length, 0);
});

test("nombre o email con salto de línea: 400", async () => {
  for (const override of [
    { nombre: "Ana\nBcc: victima@example.com" },
    { nombre: "Ana\rPérez" },
    { email: "ana@example.com\r\nBcc: x@example.com" },
  ]) {
    const res = await call({ ...valid(), ...override });
    assert.equal(res.statusCode, 400, JSON.stringify(override));
  }
  assert.equal(sent.length, 0);
});

test("rate limit en memoria usa solo la primera IP de x-forwarded-for", async () => {
  const first = await call(valid(), { headers: { "x-forwarded-for": "203.0.113.7, 10.1.1.1" } });
  const second = await call(valid(), { headers: { "x-forwarded-for": "203.0.113.7, 10.2.2.2" } });
  const other = await call(valid(), { headers: { "x-forwarded-for": "203.0.113.8, 10.1.1.1" } });
  assert.equal(first.statusCode, 200);
  assert.equal(second.statusCode, 429);
  assert.equal(other.statusCode, 200);
});

test("método distinto de POST: 405", async () => {
  const res = await call(valid(), { method: "GET" });
  assert.equal(res.statusCode, 405);
});

test("Turnstile: sin token o token inválido se rechaza, token válido pasa", async () => {
  process.env.TURNSTILE_SECRET_KEY = "secret-de-prueba";
  const realFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, opts) => {
    calls.push({ url, body: opts.body.toString() });
    return { json: async () => ({ success: opts.body.get("response") === "token-ok" }) };
  };
  try {
    const missing = await call(valid());
    assert.equal(missing.statusCode, 403);
    assert.equal(calls.length, 0, "sin token no se consulta a Cloudflare");

    const bad = await call({ ...valid(), "cf-turnstile-response": "token-malo" });
    assert.equal(bad.statusCode, 403);
    assert.equal(sent.length, 0);

    const ok = await call({ ...valid(), "cf-turnstile-response": "token-ok" });
    assert.equal(ok.statusCode, 200);
    assert.equal(sent.length, 2);
    assert.equal(calls[0].url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    assert.match(calls[1].body, /secret=secret-de-prueba/);

    global.fetch = async () => { throw new Error("red caída"); };
    const down = await call({ ...valid(), "cf-turnstile-response": "token-ok" });
    assert.equal(down.statusCode, 403, "si Cloudflare no responde, se rechaza");
  } finally {
    global.fetch = realFetch;
    delete process.env.TURNSTILE_SECRET_KEY;
  }
});

test("Upstash: el módulo carga y arma el limitador cuando hay credenciales", () => {
  const { Ratelimit } = require("@upstash/ratelimit");
  const { Redis } = require("@upstash/redis");
  const limiter = new Ratelimit({
    redis: new Redis({ url: "https://example.upstash.io", token: "x" }),
    limiter: Ratelimit.slidingWindow(3, "10 m"),
  });
  assert.equal(typeof limiter.limit, "function");
});
