import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { once } from "node:events";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { Builder, By, until } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const clientDir = resolve(root, "client");
const viteEntry = resolve(clientDir, "node_modules/vite/bin/vite.js");
const clientPort = Number(process.env.E2E_CLIENT_PORT ?? 4174);
const apiPort = Number(process.env.E2E_API_PORT ?? 4310);
const clientUrl = `http://127.0.0.1:${clientPort}`;
const apiUrl = `http://127.0.0.1:${apiPort}`;
const users = new Map();
const sessions = new Map();
const preferencesByUser = new Map(); // userId → preferencias (como GET /preferences)
const favoritesByUser = new Map();   // userId → slugs favoritos
let nextUserId = 1;
let apiServer;
let viteProcess;
let viteOutput = "";
let driver;

const beach = {
  id: 1,
  name: "Playa E2E",
  slug: "playa-e2e",
  municipality: "Adeje",
  latitude: 28.1,
  longitude: -16.7,
  orientation: null,
  surface: "SAND",
  hasLifeguard: true,
  isAccessible: true,
  calmWater: true,
  surfSpot: false,
  nudism: false,
  waterQuality: "GOOD",
  hasParking: true,
  hasShowers: true,
  hasBeachBar: true,
  allowsDogs: false,
  blueFlag: true,
  // Condiciones de esta hora, como las devuelve GET /beaches
  photoUrl: null,
  photoAuthor: null,
  photoLicense: null,
  photoLicenseUrl: null,
  photoSource: null,
  current: {
    time: "2026-11-21T13:00:00.000Z",
    waveHeight: 0.4,
    wavePeriod: 9,
    waveDirection: 310,
    windSpeed: 9,
    windGusts: 15,
    windDirection: 45,
    waterTemperature: 22,
    airTemperature: 24,
    uvIndex: 6,
    cloudCover: 20,
    fetchedAt: "2026-11-21T13:05:00.000Z",
  },
};

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": clientUrl,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    Vary: "Origin",
  };
}

function send(response, status, body, extraHeaders = {}) {
  const headers = { ...corsHeaders(), ...extraHeaders };
  if (body !== null) headers["Content-Type"] = "application/json";
  response.writeHead(status, headers);
  response.end(body === null ? "" : JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function requestCookie(request) {
  const token = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("token="))
    ?.slice("token=".length);
  return token || null;
}

async function handleApi(request, response) {
  if (request.method === "OPTIONS") {
    send(response, 204, null);
    return;
  }

  const url = new URL(request.url, apiUrl);
  if (request.method === "GET" && url.pathname === "/beaches") {
    send(response, 200, [beach]);
    return;
  }

  // Previsión hora a hora: desde hace 24 h hasta dentro de 3 días, con calma a mediodía
  if (request.method === "GET" && url.pathname === `/beaches/${beach.slug}/conditions`) {
    const firstHour = Math.floor(Date.now() / 3_600_000) * 3_600_000 - 24 * 3_600_000;
    const hours = Array.from({ length: 96 }, (_, i) => {
      const time = new Date(firstHour + i * 3_600_000);
      const hour = time.getUTCHours();
      return { ...beach.current, time: time.toISOString(), waveHeight: hour >= 11 && hour <= 15 ? 0.3 : 1.4 };
    });
    send(response, 200, hours);
    return;
  }

  // Preferencias y favoritas: solo con sesión, guardadas en memoria por usuario
  const sessionUser = sessions.get(requestCookie(request));
  if (url.pathname === "/preferences" || url.pathname.startsWith("/favorites")) {
    if (!sessionUser) {
      send(response, 401, { error: "Tienes que iniciar sesión" });
      return;
    }
    if (url.pathname === "/preferences") {
      if (request.method === "PATCH") {
        preferencesByUser.set(sessionUser.id, { ...preferencesByUser.get(sessionUser.id), ...(await readJson(request)) });
      }
      send(response, 200, preferencesByUser.get(sessionUser.id));
      return;
    }
    const favorites = favoritesByUser.get(sessionUser.id);
    const slug = decodeURIComponent(url.pathname.slice("/favorites/".length));
    if (request.method === "GET") send(response, 200, favorites);
    else {
      if (request.method === "PUT" && !favorites.includes(slug)) favorites.unshift(slug);
      if (request.method === "DELETE") favoritesByUser.set(sessionUser.id, favorites.filter((s) => s !== slug));
      send(response, 204, null);
    }
    return;
  }

  if (request.method === "GET" && url.pathname === "/auth/me") {
    const user = sessions.get(requestCookie(request));
    send(response, user ? 200 : 401, user ?? { error: "Tienes que iniciar sesión" });
    return;
  }

  if (request.method === "POST" && url.pathname === "/auth/register") {
    const body = await readJson(request);
    const email = body.email.trim().toLowerCase();
    if (users.has(email)) {
      send(response, 409, { error: "Ya existe una cuenta con ese email" });
      return;
    }

    const user = {
      id: nextUserId++,
      email,
      name: body.name.trim(),
      role: "USER",
      createdAt: new Date().toISOString(),
      password: body.password,
    };
    // Como el servidor real: preferencias por defecto al crear la cuenta
    preferencesByUser.set(user.id, {
      maxWaveHeight: null, maxWindSpeed: null, minWaterTemperature: null, preferredSurface: null,
      wantsCalmWater: false, wantsSurf: false, needsAccessible: false, needsLifeguard: false,
      wantsNudism: false, wantsBlueFlag: false, wantsBeachBar: false, needsParking: false, needsDogs: false,
      plans: [],
    });
    favoritesByUser.set(user.id, []);
    users.set(email, user);
    const { password: _password, ...publicUser } = user;
    send(response, 201, publicUser);
    return;
  }

  if (request.method === "POST" && url.pathname === "/auth/login") {
    const body = await readJson(request);
    const user = users.get(body.email.trim().toLowerCase());
    if (!user || user.password !== body.password) {
      send(response, 401, { error: "Email o contraseña incorrectos" });
      return;
    }
    const token = randomUUID();
    sessions.set(token, (({ password: _password, ...publicUser }) => publicUser)(user));
    const { password: _password, ...publicUser } = user;
    send(response, 200, publicUser, {
      "Set-Cookie": `token=${token}; Path=/; HttpOnly; SameSite=Lax`,
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/auth/logout") {
    const token = requestCookie(request);
    if (token) sessions.delete(token);
    send(response, 204, null, {
      "Set-Cookie": "token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
    });
    return;
  }

  send(response, 404, { error: "Ruta E2E no encontrada" });
}

async function waitForUrl(url, childProcess) {
  const deadline = Date.now() + 60_000;
  let lastError;
  while (Date.now() < deadline) {
    if (childProcess?.exitCode !== null && childProcess?.exitCode !== undefined) {
      throw new Error(`El servidor Vite terminó inesperadamente.\n${viteOutput}`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 300));
  }
  throw new Error(`No se pudo abrir ${url}: ${lastError ?? viteOutput}`);
}

async function createDriver() {
  const options = new chrome.Options().addArguments(
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--window-size=1280,1000",
  );
  if (process.env.CHROME_BIN) options.setChromeBinaryPath(process.env.CHROME_BIN);
  return new Builder().forBrowser("chrome").setChromeOptions(options).build();
}

async function waitForGreeting(webDriver) {
  await webDriver.wait(
    until.elementLocated(By.xpath("//header//span[contains(., 'Hola, Usuario E2E')]")),
    10_000,
  );
}

// Espera máxima a que cargue una página. La primera carga es lenta: Vite acaba de arrancar y prepara
// todas las dependencias (en local, ~10 s; en GitHub Actions, a veces más de 15 s, lo que hacía
// fallar el primer test de vez en cuando). La espera termina en cuanto aparece el elemento.
const PAGE_LOAD_TIMEOUT = 60_000;

// Abre la página principal. Cada test usa un Chrome nuevo (localStorage vacío),
// así que primero aparece la bienvenida: se salta con "Ver todas sin filtrar".
async function openApp(webDriver) {
  await webDriver.get(clientUrl);
  const heading = await webDriver.wait(until.elementLocated(By.css("h1")), PAGE_LOAD_TIMEOUT);
  if ((await heading.getText()) === "¿Qué plan tienes hoy?") {
    await webDriver.findElement(By.xpath("//button[normalize-space()='Ver todas sin filtrar']")).click();
  }
  await webDriver.wait(until.elementLocated(By.xpath("//h1[normalize-space()='¿A qué playa voy hoy?']")), 10_000);
}

describe("Jable: flujos E2E en navegador", { concurrency: false }, () => {
  before(async () => {
    if (!existsSync(viteEntry)) {
      throw new Error("Faltan dependencias del cliente. Ejecuta `cd client && npm ci`.");
    }

    apiServer = createServer((request, response) => {
      void handleApi(request, response).catch((error) => {
        send(response, 500, { error: error.message });
      });
    });
    apiServer.listen(apiPort, "127.0.0.1");
    await once(apiServer, "listening");

    viteProcess = spawn(
      process.execPath,
      [viteEntry, "--host", "127.0.0.1", "--port", String(clientPort), "--strictPort"],
      {
        cwd: clientDir,
        env: {
          ...process.env,
          VITE_API_URL: apiUrl,
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    viteProcess.stdout.on("data", (chunk) => { viteOutput += chunk.toString(); });
    viteProcess.stderr.on("data", (chunk) => { viteOutput += chunk.toString(); });
    await waitForUrl(clientUrl, viteProcess);
  });

  after(async () => {
    if (viteProcess && viteProcess.exitCode === null) {
      viteProcess.kill("SIGTERM");
      await Promise.race([once(viteProcess, "exit"), new Promise((resolveDelay) => setTimeout(resolveDelay, 5_000))]);
    }
    if (apiServer?.listening) {
      await new Promise((resolveClose, rejectClose) => {
        apiServer.close((error) => error ? rejectClose(error) : resolveClose());
      });
    }
  });

  beforeEach(async () => {
    driver = await createDriver();
  });

  afterEach(async () => {
    if (driver) await driver.quit();
    driver = undefined;
  });

  it("muestra la bienvenida la primera vez y aplica lo elegido", async () => {
    await driver.get(clientUrl);
    await driver.wait(until.elementLocated(By.xpath("//h1[normalize-space()='¿Qué plan tienes hoy?']")), PAGE_LOAD_TIMEOUT);

    await driver.findElement(By.xpath("//button[contains(., 'Bañarme tranquilo')]")).click();
    await driver.findElement(By.xpath("//button[normalize-space()='Siguiente']")).click();
    await driver.wait(until.elementLocated(By.xpath("//h1[normalize-space()='¿Algo imprescindible?']")), 5_000);
    await driver.findElement(By.xpath("//button[contains(., 'Socorrista')]")).click();
    await driver.findElement(By.xpath("//button[normalize-space()='Ver mis playas']")).click();

    // Página principal con el plan ya marcado en la cabecera y la playa recomendada
    await driver.wait(until.elementLocated(By.xpath("//h1[normalize-space()='¿A qué playa voy hoy?']")), 10_000);
    const chip = await driver.findElement(By.xpath("//header//button[normalize-space()='Bañarme tranquilo']"));
    assert.equal(await chip.getAttribute("aria-pressed"), "true");
    await driver.wait(until.elementLocated(By.xpath("//h2[normalize-space()='Tu mejor opción']")), 10_000);

    // Al recargar ya no sale la bienvenida (se recuerda en localStorage)
    await driver.navigate().refresh();
    await driver.wait(until.elementLocated(By.xpath("//h1[normalize-space()='¿A qué playa voy hoy?']")), 10_000);
  });

  it("permite recorrer el listado de playas y abrir sus detalles", async () => {
    await openApp(driver);

    // En el mapa, la primera del ranking es un marcador "ideal" con su número, y hay leyenda
    const marker = await driver.wait(until.elementLocated(By.css(".leaflet-marker-icon.marcador--ideal")), PAGE_LOAD_TIMEOUT);
    assert.equal(await marker.getText(), "1");
    assert.match(await driver.findElement(By.css("[aria-label='Leyenda del mapa']")).getText(), /Ideal/);

    const card = await driver.wait(until.elementLocated(By.css("article")), PAGE_LOAD_TIMEOUT);
    assert.match(await card.getText(), /Playa E2E/);
    assert.match(await card.getText(), /0,4\s*m/); // oleaje de esta hora
    await card.findElement(By.css("h3")).click(); // en el nombre: la tarjeta también tiene el enlace "Cómo llegar"

    const detailsHeading = await driver.wait(
      until.elementLocated(By.xpath("//main//h2[normalize-space()='Playa E2E']")),
      10_000,
    );
    assert.equal(await detailsHeading.getText(), "Playa E2E");
    assert.match(await driver.findElement(By.css("main")).getText(), /Adeje/);
    assert.match(await driver.findElement(By.css("main")).getText(), /Arena/);
  });

  it("abre la ficha de la playa con su curva de oleaje y vuelve al inicio", async () => {
    await openApp(driver);
    await driver.wait(until.elementLocated(By.xpath("//a[normalize-space()='Ver playa']")), PAGE_LOAD_TIMEOUT).click();

    // URL propia de la ficha, título y curva del día
    await driver.wait(until.urlContains("/playas/playa-e2e"), 10_000);
    const title = await driver.wait(until.elementLocated(By.css("h1")), 10_000);
    assert.equal(await title.getText(), "Playa E2E");
    await driver.wait(until.elementLocated(By.xpath("//h2[normalize-space()='El mar hoy']")), 10_000);
    await driver.wait(until.elementLocated(By.css("svg[aria-label^='Altura de ola de hoy']")), 10_000);

    // El botón "Atrás" del navegador vuelve a las recomendaciones
    await driver.navigate().back();
    await driver.wait(until.elementLocated(By.xpath("//h1[normalize-space()='¿A qué playa voy hoy?']")), 10_000);
  });

  it("permite registrarse, mantiene la sesión y volver a iniciar sesión", async () => {
    await openApp(driver);
    await driver.wait(until.elementLocated(By.css("header button")), PAGE_LOAD_TIMEOUT);
    await driver.findElement(By.xpath("//header//button[normalize-space()='Crear cuenta']")).click();

    const dialog = await driver.wait(until.elementLocated(By.css("[role='dialog']")), 5_000);
    await dialog.findElement(By.css("input[autocomplete='name']")).sendKeys("Usuario E2E");
    await dialog.findElement(By.css("input[autocomplete='email']")).sendKeys(`e2e-${randomUUID()}@example.com`);
    const passwords = await dialog.findElements(By.css("input[autocomplete='new-password']"));
    await passwords[0].sendKeys("password-e2e");
    await passwords[1].sendKeys("no-coincide");
    await dialog.findElement(By.css("button[type='submit']")).click();
    await driver.wait(until.elementLocated(By.css("[role='alert']")), 5_000);
    assert.equal(
      await dialog.findElement(By.css("[role='alert']")).getText(),
      "Las contraseñas no coinciden",
    );

    const email = await dialog.findElement(By.css("input[autocomplete='email']")).getAttribute("value");
    await passwords[1].clear();
    await passwords[1].sendKeys("password-e2e");
    await dialog.findElement(By.css("button[type='submit']")).click();
    await waitForGreeting(driver);

    await driver.navigate().refresh();
    await waitForGreeting(driver);
    await driver.findElement(By.xpath("//header//button[normalize-space()='Cerrar sesión']")).click();
    await driver.wait(
      until.elementLocated(By.xpath("//header//button[normalize-space()='Iniciar sesión']")),
      5_000,
    );

    await driver.findElement(By.xpath("//header//button[normalize-space()='Iniciar sesión']")).click();
    const loginDialog = await driver.wait(until.elementLocated(By.css("[role='dialog']")), 5_000);
    await loginDialog.findElement(By.css("input[autocomplete='email']")).sendKeys(email);
    const loginPassword = await loginDialog.findElement(By.css("input[autocomplete='current-password']"));
    await loginPassword.sendKeys("incorrecta");
    await loginDialog.findElement(By.css("button[type='submit']")).click();
    await driver.wait(until.elementLocated(By.css("[role='alert']")), 5_000);
    assert.equal(
      await loginDialog.findElement(By.css("[role='alert']")).getText(),
      "Email o contraseña incorrectos",
    );

    await loginPassword.clear();
    await loginPassword.sendKeys("password-e2e");
    await loginDialog.findElement(By.css("button[type='submit']")).click();
    await waitForGreeting(driver);
  });

  it("recuerda los planes elegidos al volver a la página sin cuenta", async () => {
    const calmChip = By.xpath("//header//button[normalize-space()='Bañarme tranquilo']");
    const isPressed = async () => (await driver.findElement(calmChip).getAttribute("aria-pressed")) === "true";

    await openApp(driver);
    await driver.wait(until.elementLocated(calmChip), PAGE_LOAD_TIMEOUT).click();
    await driver.wait(isPressed, 5_000);

    // Al recargar, el plan sigue elegido (se guarda en localStorage)
    await driver.navigate().refresh();
    await driver.wait(until.elementLocated(calmChip), PAGE_LOAD_TIMEOUT);
    await driver.wait(isPressed, 5_000);

    await driver.findElement(calmChip).click(); // lo deja como estaba
    await driver.wait(async () => !(await isPressed()), 5_000);
  });
  it("guarda las preferencias y las favoritas en la cuenta", async () => {
    await openApp(driver);

    // Registro
    await driver.findElement(By.xpath("//header//button[normalize-space()='Crear cuenta']")).click();
    const dialog = await driver.wait(until.elementLocated(By.css("[role='dialog']")), 5_000);
    await dialog.findElement(By.css("input[autocomplete='name']")).sendKeys("Usuario E2E");
    await dialog.findElement(By.css("input[autocomplete='email']")).sendKeys(`perfil-${randomUUID()}@example.com`);
    for (const input of await dialog.findElements(By.css("input[autocomplete='new-password']"))) {
      await input.sendKeys("password-e2e");
    }
    await dialog.findElement(By.css("button[type='submit']")).click();
    await waitForGreeting(driver);

    // Perfil: activar el imprescindible "Socorrista" y guardar en la cuenta
    await driver.findElement(By.css("header a[aria-label='Mi perfil']")).click();
    await driver.wait(until.elementLocated(By.xpath("//h1[normalize-space()='Tus preferencias']")), 10_000);
    const lifeguard = By.css("button[role='switch'][aria-label='Socorrista']");
    await driver.findElement(lifeguard).click();
    await driver.findElement(By.xpath("//button[normalize-space()='Guardar cambios']")).click();
    await driver.wait(until.elementLocated(By.xpath("//*[normalize-space()='Cambios guardados']")), 5_000);

    // Al recargar sigue activado: viene de la cuenta, no del navegador
    await driver.navigate().refresh();
    await driver.wait(until.elementLocated(lifeguard), 10_000);
    assert.equal(await driver.findElement(lifeguard).getAttribute("aria-checked"), "true");

    // Guardar la playa como favorita desde su ficha y verla en el perfil
    await driver.get(`${clientUrl}/playas/${beach.slug}`);
    await driver.wait(until.elementLocated(By.xpath("//button[normalize-space()='Guardar']")), 10_000).click();
    await driver.wait(until.elementLocated(By.xpath("//button[normalize-space()='Guardada']")), 5_000);
    await driver.get(`${clientUrl}/perfil/favoritas`);
    await driver.wait(until.elementLocated(By.xpath("//main//a[normalize-space()='Playa E2E']")), 10_000);
  });
});

