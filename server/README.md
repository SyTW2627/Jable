# Servidor de Jable

API REST con Express y TypeScript. Cómo instalar y arrancar el proyecto está en el
[README principal](../README.md).

## Después de un `git pull`
Si alguien ha subido cambios del servidor, ejecuta esto desde `server/` antes de `npm run dev`.
Cada paso es seguro aunque no haya nada nuevo:

```bash
cd server
npm install                 # dependencias nuevas (si cambió package.json)
npx prisma migrate dev      # aplica las migraciones nuevas a tu base de datos
npx prisma generate         # regenera el cliente de Prisma (migrate dev no lo hace en Prisma 7)
npx prisma db seed          # recarga las playas si cambió prisma/data/ (características, fotos…)
npm run conditions:refresh  # opcional: rellena ya las condiciones del mar sin esperar al cron
```

Compara también tu `.env` con `.env.example`: si hay una variable nueva, añádela.
Si `migrate dev` pide borrar la base de datos (*reset*), es que tu base local tiene cambios
que no están en las migraciones: en local se puede aceptar y después ejecutar `db seed`.

## Variables de entorno
Copia `.env.example` como `.env`. El `.env` no se sube.

| Variable | Para qué sirve |
| --- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL |
| `PORT` | Puerto del servidor (3000 si no se pone) |
| `CLIENT_URL` | Origen del cliente permitido por CORS (`http://localhost:5173` si no se pone) |
| `JWT_SECRET` | Secreto para firmar los JWT. Obligatorio: sin él el servidor no arranca. Genera uno con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador que crea `npx prisma db seed` (puede usar el panel `/admin`) |

## Despliegue en local (versión de producción)

En producción el mismo servidor entrega la API y la web compilada del cliente (`client/dist`):
un solo origen (sin CORS) y recargar `/playas/x` o `/admin` no da 404, porque cualquier navegación
del navegador (pide HTML) recibe `index.html` y React Router pinta la página. Las peticiones de datos
(`fetch` pide `*/*`) siguen llegando a la API. Si `client/dist` no existe (desarrollo, tests), no cambia nada.

1. Cliente, con la API en el mismo servidor: crea `client/.env.production.local` (no se sube) con
   `VITE_API_URL=` (vacío, así las peticiones van a rutas relativas) y compila:
   `cd client && npm run build`. La clave de CARTO la toma de `client/.env`.
2. Base de datos: `docker compose up -d` desde la raíz.
3. Servidor:
   ```bash
   cd server
   npx prisma migrate deploy   # aplica las migraciones sin preguntar
   npx prisma generate
   npx prisma db seed          # solo si la BD está vacía
   npm run build
   npm start                   # node dist/index.js
   ```
4. Abrir `http://localhost:3000`. El cron refresca las condiciones al arrancar si tienen más de una hora.

`CLIENT_DIST` permite usar otra carpeta para la web compilada (los tests usan una temporal).

## Estructura
```
src/
├── index.ts            arranca el servidor (listen)
├── app.ts              crea la app: middlewares y rutas (la usan los tests)
├── db.ts               cliente de Prisma
├── session.ts          crear, leer y borrar la sesión (JWT en cookie)
├── middleware/auth.ts  requireAuth y requireRole
├── routes/             beaches (y sus reportes), auth, preferences, favorites, reports y admin
├── uploads.ts          fotos subidas desde el panel: tipo por los primeros bytes y guardado en uploads/
├── beachInput.ts       validación de las playas del panel de administración (funciones puras)
├── reports.ts          reportes: duración de cada tipo, validación y lo que se publica (funciones puras)
├── conditions/         previsión de Open-Meteo: openMeteo.ts (pedir y convertir),
│                       refresh.ts (guardar en la BD) y cron.ts (cada hora)
└── scripts/            refresh-conditions.ts (refresco manual)
```

## Condiciones del mar (Open-Meteo)

- Al arrancar (`npm run dev` o `npm start`) se programa un refresco **en el minuto 5 de cada hora**.
  Si al arrancar no hay datos o tienen más de una hora, refresca en ese momento.
- Cada refresco hace **2 peticiones** (Marine API y Forecast API, sin clave) con las 40 playas a la vez,
  guarda **5 días hora a hora** (upsert por playa y hora) y borra las horas de hace más de 2 días.
- Si una de las dos fuentes falla, se guarda la otra sin borrar los datos que ya había. Si fallan las
  dos, el error queda en el log y se reintenta a la hora siguiente; la web sigue con lo último guardado.
- La API solo lee de la base de datos: nunca llama a Open-Meteo en una petición del usuario.
- Refresco manual: `npm run conditions:refresh`.
- El oleaje es de la celda de mar más cercana (a 5–12 km de la orilla): es un dato de mar abierto.
- Atribución obligatoria en la web: "Datos meteorológicos: Open-Meteo (DWD)".

## Tipos de usuario

| Tipo | Qué puede hacer |
| --- | --- |
| Invitado (sin sesión) | Ver las playas, el mapa y la recomendación con preferencias por defecto |
| `USER` | Lo anterior, y guardar sus preferencias y favoritas, enviar reportes, borrar los suyos y marcar como útiles los de otros. Más adelante: valoraciones |
| `ADMIN` | Lo anterior, borrar cualquier reporte y añadir o editar playas en el panel `/admin` |

## API

### Cómo se usa
- Las peticiones y respuestas van en JSON (`Content-Type: application/json`).
- Los errores siempre tienen la forma `{ "error": "mensaje" }`, listo para mostrarlo en pantalla.
- La sesión es un JWT en una cookie `httpOnly` llamada `token`, que dura 7 días. El navegador
  la guarda y la envía solo. Desde JavaScript **no se puede leer**: para saber si hay sesión,
  llama a `GET /auth/me`.
- Desde el cliente, todas las peticiones que usen la sesión llevan `credentials: "include"`.
  Sin eso, el navegador ni guarda ni envía la cookie.

```ts
const API = import.meta.env.VITE_API_URL;

// Login
const res = await fetch(`${API}/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify({ email, password }),
});
const data = await res.json();
if (!res.ok) throw new Error(data.error); // "Email o contraseña incorrectos"

// ¿Hay sesión? (al cargar la página)
const me = await fetch(`${API}/auth/me`, { credentials: "include" });
const user = me.ok ? await me.json() : null;
```

Códigos de error comunes: `400` datos no válidos, `401` sin sesión o credenciales incorrectas,
`403` sin permiso para esa acción, `404` no existe, `409` ya existe.

### Playas

| Método y ruta | Sesión | Respuesta |
| --- | --- | --- |
| `GET /beaches` | No | `200` con las 40 playas, ordenadas por nombre. Cada una lleva `current`: las condiciones de la hora actual (`null` si aún no hay datos), y `reports`: resumen de sus reportes vigentes (`{ type, level, createdAt }`, del más reciente al más antiguo) |
| `GET /beaches/:slug` | No | `200` con la playa; `404` si no existe |
| `GET /beaches/:slug/conditions` | No | `200` con las condiciones hora a hora, desde hace 24 h hasta el final de la previsión (5 días), ordenadas por hora; `404` si la playa no existe |

En las características de una playa, `null` significa "no lo sabemos".

Cada playa puede tener una foto con licencia libre: `photoUrl`, `photoAuthor`, `photoLicense`,
`photoLicenseUrl` y `photoSource` (todos `null` si no tiene). La licencia (CC BY, CC BY-SA, CC0)
obliga a mostrar el autor, la licencia y un enlace a la página de origen junto a la foto.
Las fotos vienen de Wikimedia Commons (enlace `Special:FilePath`) y, la de Playa de las Américas,
de Tenerife.How (CC BY 4.0), copiada en `client/public/photos/`.

Cada hora de condiciones tiene esta forma (cualquier valor puede ser `null` si la fuente no lo dio):

| Campo | Unidad |
| --- | --- |
| `time` | Hora en UTC (ISO 8601) |
| `waveHeight`, `wavePeriod`, `waveDirection` | m, s y grados (de dónde viene) |
| `windSpeed`, `windGusts`, `windDirection` | km/h, km/h y grados (de dónde viene) |
| `waterTemperature`, `airTemperature` | °C |
| `uvIndex` | Índice UV |
| `cloudCover` | % |
| `fetchedAt` | Cuándo se guardó |

### Autenticación

| Método y ruta | Sesión | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| `POST /auth/register` | No | `{ email, name, password }` | `201` con el usuario. `400` si el email no es válido, falta el nombre o la contraseña tiene menos de 8 caracteres. `409` si el email ya existe |
| `POST /auth/login` | No | `{ email, password }` | `200` con el usuario y la cookie de sesión. `401` si el email o la contraseña no son correctos |
| `POST /auth/logout` | No | — | `204` y borra la cookie |
| `GET /auth/me` | Sí | — | `200` con el usuario. `401` si no hay sesión |

El usuario se devuelve como `{ id, email, name, role, createdAt }`, con `role` igual a `"USER"` o `"ADMIN"`
y `createdAt` la fecha de alta (ISO 8601).
El registro no inicia sesión: después hay que llamar a `/auth/login`.

### Preferencias del usuario

| Método y ruta | Sesión | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| `GET /preferences` | Sí | — | `200` con las preferencias |
| `PATCH /preferences` | Sí | Solo los campos que cambian | `200` con las preferencias actualizadas. `400` si un campo no existe o tiene un valor no válido |

| Campo | Tipo | Por defecto |
| --- | --- | --- |
| `maxWaveHeight` | número ≥ 0 (m) o `null` | `null` (sin límite) |
| `maxWindSpeed` | número ≥ 0 (km/h) o `null` | `null` |
| `minWaterTemperature` | número ≥ 0 (°C) o `null` | `null` |
| `preferredSurface` | `"SAND"`, `"PEBBLES"`, `"ROCK"`, `"MIXED"` o `null` | `null` (cualquiera) |
| `wantsCalmWater`, `wantsSurf`, `needsAccessible`, `needsLifeguard`, `wantsNudism`, `wantsBlueFlag`, `wantsBeachBar`, `needsParking`, `needsDogs` | `true` / `false` | `false` |
| `plans` | Lista de planes sin repetir: `"calm"`, `"surf"`, `"kids"`, `"accessible"` | `[]` |

Ejemplo: `PATCH /preferences` con `{ "wantsSurf": true, "maxWaveHeight": 2 }` cambia solo esos dos campos.

Con sesión, el cliente usa estas preferencias (en cualquier dispositivo); sin sesión, las guarda en el
navegador. Al registrarse, sube las del navegador a la cuenta nueva.

### Favoritas

| Método y ruta | Sesión | Respuesta |
| --- | --- | --- |
| `GET /favorites` | Sí | `200` con los slugs de las playas favoritas, de la más reciente a la más antigua |
| `PUT /favorites/:slug` | Sí | `204`. Guardarla dos veces no da error ni la duplica. `404` si la playa no existe |
| `DELETE /favorites/:slug` | Sí | `204` (aunque no fuera favorita). `404` si la playa no existe |

### Reportes de los usuarios

Lo que cuenta la gente en la orilla (medusas, bandera, aparcamiento…). Cada reporte caduca solo:
la caducidad la calcula el servidor según el tipo, y las rutas solo devuelven los vigentes
(salvo `/reports/mine`, que también enseña los caducados).

| Método y ruta | Sesión | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| `GET /beaches/:slug/reports` | Opcional | — | `200` con los reportes vigentes, del más reciente al más antiguo. Con sesión, cada uno dice si es tuyo (`mine`) y si lo marcaste como útil (`votedByMe`). `404` si la playa no existe |
| `POST /beaches/:slug/reports` | Sí | `{ type, level?, comment? }` | `201` con el reporte. `400` si el tipo, el nivel o el detalle no son válidos. `409` si ya tienes uno vigente del mismo tipo en esa playa (antispam) |
| `GET /reports/mine` | Sí | — | `200` con tus últimos 50 reportes (vigentes y caducados), con su playa y cuántas veces fueron útiles |
| `POST /reports/:id/useful` | Sí | — | Marca o desmarca "Útil" y responde `200` con `{ usefulCount, votedByMe }`. `400` si el reporte es tuyo |
| `DELETE /reports/:id` | Sí | — | `204`. Solo el autor o un `ADMIN`; si no, `403` |

| Tipo (`type`) | Dura | En el recomendador |
| --- | --- | --- |
| `RED_FLAG` (bandera roja) | 4 h | −40 puntos |
| `YELLOW_FLAG` (bandera amarilla) | 4 h | −15 |
| `GREEN_FLAG` (bandera verde) | 4 h | Motivo a favor |
| `JELLYFISH` (medusas; `level` 1 alguna suelta, 2 bastantes, 3 muchas; por defecto 1) | 6 h | −10 por nivel |
| `STRONG_CURRENT` (corriente fuerte) | 3 h | −20 |
| `ROUGH_SEA` (mar revuelto) | 3 h | −10 |
| `DIRTY` (suciedad o algas) | 12 h | −10 |
| `CROWDED` (mucha gente) | 3 h | −5 |
| `PARKING_FULL` (aparcamiento lleno) | 2 h | −5 |
| `ALL_GOOD` (todo en orden) | 4 h | Motivo a favor |

`comment` es opcional, de 140 caracteres como mucho. `OTHER` existe en la base de datos, pero no se
puede crear desde la API. El autor se publica abreviado ("Carla Rodríguez" → "Carla R.").
Las penalizaciones las aplica el recomendador del cliente (`client/src/recommender.ts`): cada tipo cuenta
una vez por playa (el reporte más reciente) y la puntuación nunca baja de 0.

### Administración de playas

Solo para administradores (`401` sin sesión, `403` si no es `ADMIN`). Las usa el panel `/admin` del cliente.

| Método y ruta | Cuerpo | Respuesta |
| --- | --- | --- |
| `POST /admin/beaches` | Campos de `Beach`; obligatorios `name`, `municipality`, `latitude` y `longitude` | `201` con la playa. El `slug` sale del nombre (`"Playa de El Médano"` → `playa-de-el-medano`) y, si no se envía `osmId`, se guarda `manual/<slug>`. `400` con el motivo si un dato no es válido. `409` si ya hay una playa con ese nombre o ese `osmId` |
| `PATCH /admin/beaches/:slug` | Solo los campos que cambian | `200` con la playa. El `slug` y el `osmId` no se pueden cambiar. `404` si no existe, `400` si un dato no es válido |
| `POST /admin/photos` | La imagen tal cual (`Content-Type: image/jpeg`, `image/png` o `image/webp`), sin multipart | `201` con `{ url: "/uploads/<uuid>.jpg" }`, que se guarda después en `photoUrl`. El tipo se comprueba por los primeros bytes del archivo. `400` si no es una foto JPG, PNG o WebP; `413` si pasa de 5 MB |

- Las fotos subidas se guardan en `server/uploads/` (fuera de git; otra carpeta con `UPLOADS_DIR`) y se sirven en
  `GET /uploads/<nombre>`. En el despliegue esa carpeta tiene que conservarse entre versiones.
- Las características admiten `null` ("no lo sabemos"); la isla, si no se envía, es `TENERIFE`.
- Las coordenadas tienen que estar dentro de Canarias (latitud de 27,5 a 29,5 y longitud de −18,3 a −13,3).
- Al crear una playa, o al cambiar sus coordenadas, se piden sus condiciones a Open-Meteo sin esperar la
  respuesta. Si falla, las trae el cron de la hora siguiente.
- Cuidado: `npx prisma db seed` vuelve a aplicar `prisma/data/beaches-tenerife.json` a las 40 playas del JSON,
  así que pisa lo que se haya editado en el panel para esas playas (las añadidas desde el panel no se tocan).
  Si un cambio debe quedarse, hay que llevarlo también al JSON.

### Otros

| Método y ruta | Respuesta |
| --- | --- |
| `GET /health` | `200` con `{ "status": "ok" }` |
