# Servidor de Jable

API REST con Express y TypeScript. Cómo instalar y arrancar el proyecto está en el
[README principal](../README.md).

## Variables de entorno
Copia `.env.example` como `.env`. El `.env` no se sube.

| Variable | Para qué sirve |
| --- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL |
| `PORT` | Puerto del servidor (3000 si no se pone) |
| `CLIENT_URL` | Origen del cliente permitido por CORS (`http://localhost:5173` si no se pone) |
| `JWT_SECRET` | Secreto para firmar los JWT. Obligatorio: sin él el servidor no arranca. Genera uno con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador que crea `npx prisma db seed` |

## Estructura
```
src/
├── index.ts            arranca el servidor (listen)
├── app.ts              crea la app: middlewares y rutas (la usan los tests)
├── db.ts               cliente de Prisma
├── session.ts          crear, leer y borrar la sesión (JWT en cookie)
├── middleware/auth.ts  requireAuth y requireRole
└── routes/             beaches, auth y preferences
```

## Tipos de usuario

| Tipo | Qué puede hacer |
| --- | --- |
| Invitado (sin sesión) | Ver las playas, el mapa y la recomendación con preferencias por defecto |
| `USER` | Lo anterior, y guardar sus preferencias. Más adelante: reportes, favoritas y valoraciones |
| `ADMIN` | Lo anterior. Más adelante: borrar reportes y editar playas |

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
| `GET /beaches` | No | `200` con las 40 playas, ordenadas por nombre |
| `GET /beaches/:slug` | No | `200` con la playa; `404` si no existe |

En las características de una playa, `null` significa "no lo sabemos".

### Autenticación

| Método y ruta | Sesión | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| `POST /auth/register` | No | `{ email, name, password }` | `201` con el usuario. `400` si el email no es válido, falta el nombre o la contraseña tiene menos de 8 caracteres. `409` si el email ya existe |
| `POST /auth/login` | No | `{ email, password }` | `200` con el usuario y la cookie de sesión. `401` si el email o la contraseña no son correctos |
| `POST /auth/logout` | No | — | `204` y borra la cookie |
| `GET /auth/me` | Sí | — | `200` con el usuario. `401` si no hay sesión |

El usuario se devuelve como `{ id, email, name, role }`, con `role` igual a `"USER"` o `"ADMIN"`.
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
| `wantsCalmWater`, `wantsSurf`, `needsAccessible`, `needsLifeguard`, `wantsNudism`, `wantsBlueFlag`, `wantsBeachBar` | `true` / `false` | `false` |

Ejemplo: `PATCH /preferences` con `{ "wantsSurf": true, "maxWaveHeight": 2 }` cambia solo esos dos campos.

### Otros

| Método y ruta | Respuesta |
| --- | --- |
| `GET /health` | `200` con `{ "status": "ok" }` |
