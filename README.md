# Jable

Aplicación web de playas de Canarias que recomienda a qué playa ir según las
condiciones reales (oleaje, viento, temperatura del agua, UV) y las preferencias
de cada usuario. Los usuarios también pueden consultar el estado de las playas,
hacer búsquedas y publicar reportes y comentarios. El desarrollo se centra
inicialmente en Tenerife.

> 🚧 **En desarrollo** — iteración 1: modelo de datos.

**Anteproyecto:** [documento](https://docs.google.com/document/d/1H9VH3XOwBtgNmGgodG8kQhZ9Hw9ak4VS20_SVklqoPQ/edit?usp=sharing)

## Equipo (Grupo 15)
- Alejandro Dorta Luis
- Francisco Ortiz López
- José Ángel Mederos Rivas

## Software utilizado
- Node.js 24 LTS (versión fijada en `.nvmrc`)
- TypeScript 7.0
- PostgreSQL 17 + PostGIS 3.5 (en Docker)
- Docker Engine y Docker Compose

## Librerías destacables
- [React](https://es.react.dev) (interfaz)
- [Vite](https://vite.dev) (entorno de desarrollo y build del frontend)
- [Leaflet](https://leafletjs.com) (mapas)
- [Express](https://expressjs.com) (servidor HTTP)
- [Prisma](https://www.prisma.io) 7.10.1 (ORM y migraciones). La versión está
  fijada: no actualizar a `latest`, que ahora mismo apunta a una versión candidata de la 8.
- [Selenium](https://www.selenium.dev) (tests end-to-end)

## Cómo arrancar el proyecto

### Requisitos
- [nvm](https://github.com/nvm-sh/nvm)
- Node.js 24 LTS
- [Docker Engine](https://docs.docker.com/engine/install/ubuntu/) con el plugin de Compose.
  Para usarlo sin `sudo`: `sudo usermod -aG docker $USER` y volver a iniciar sesión.

### Instalación
```bash
git clone git@github.com:SyTW2627/Jable.git
cd Jable
nvm install        # instala y usa la versión de .nvmrc
npm install
cd client && npm install
cd ../server && npm install
cp .env.example .env   # ajusta los valores si hace falta
cd .. && docker compose up -d   # la base de datos tiene que estar arrancada
cd server
npx prisma migrate dev # crea las tablas aplicando las migraciones
npx prisma generate    # genera el cliente de Prisma (src/generated no se sube)
npx prisma db seed     # carga las playas de prisma/data/
```

### Arrancar el frontend
```bash
cd client
npm run dev        # http://localhost:5173
```

### Arrancar el backend
```bash
docker compose up -d   # desde la raíz: PostgreSQL + PostGIS en localhost:5432
cd server
npm run dev            # http://localhost:3000/health
```

Comandos útiles:
- `docker compose ps` / `docker compose logs -f db`: estado y logs de la base de datos.
- `docker compose down`: para la base de datos (los datos se conservan en el volumen).
- `npm run build && npm start`: compila a `dist/` y arranca la versión compilada.

### Base de datos y Prisma
Todos los comandos se ejecutan desde `server/`.

- Después de un `git pull` con cambios en `prisma/`:
  ```bash
  npx prisma migrate dev   # aplica las migraciones nuevas
  npx prisma generate      # regenera el cliente con los tipos nuevos
  ```
- Si cambias `schema.prisma`, crea una migración y súbela en el mismo commit que el schema:
  ```bash
  npx prisma migrate dev --name descripcion-corta
  npx prisma generate
  ```
- Nunca edites una migración que ya está en `dev`. Si hay un error, se corrige con
  una migración nueva.
- `npx prisma db seed`: carga o actualiza las playas desde `prisma/data/`. Se puede
  ejecutar las veces que haga falta (hace upsert por `osmId`).
- `npx prisma studio`: abre una web para ver y editar los datos de las tablas.
- `npx prisma migrate reset`: borra la base de datos y la recrea desde cero (solo en local).

> No uses `npx prisma db pull`: reescribe `schema.prisma` entero con lo que
> haya en la base de datos.

### Modelo de datos
Definido en [`server/prisma/schema.prisma`](server/prisma/schema.prisma).

| Tabla | Para qué sirve |
| --- | --- |
| `beaches` | Datos fijos de cada playa: ubicación, tipo de arena, características y servicios. En los campos booleanos, `null` significa "no lo sabemos". |
| `conditions` | Previsión de Open-Meteo hora a hora: oleaje, viento, temperatura del agua y UV. Una fila por playa y hora. |
| `users` | Cuentas de usuario, con rol `USER` o `ADMIN`. Se guarda el hash de la contraseña, nunca la contraseña. |
| `preferences` | Preferencias del recomendador. Una fila por usuario. |
| `reports` | Reportes colaborativos (medusas, bandera, aparcamiento…) con fecha de caducidad. |
| `favorites` | Playas favoritas de cada usuario. |
| `ratings` | Valoración de 1 a 5 de cada usuario a cada playa. |

`spatial_ref_sys` es una tabla de PostGIS: Prisma la tiene marcada como externa y no la toca.

### Añadir una dependencia
Instálala en la carpeta que corresponda (`client/` o `server/`) y sube
`package.json` y `package-lock.json`. Nunca se sube `node_modules`.
Tras un `git pull`, los demás ejecutan `npm install` en esa carpeta.

### Datos de playas
Las playas están en [`server/prisma/data/beaches-tenerife.json`](server/prisma/data/beaches-tenerife.json):
40 playas de Tenerife sacadas de OpenStreetMap (`osmId`, nombre y coordenadas)
y completadas con ayuda de IA.

Para verlas en la base de datos (después de `npx prisma db seed`):
```bash
cd server
npx prisma studio   # abre http://localhost:5555 → tabla beaches
```

- Los campos que no se han podido confirmar están en `null` y aparecen en
  `pendingReview`. Para revisar una playa: rellena el valor, quita el campo de
  `pendingReview` y vuelve a ejecutar `npx prisma db seed`.
- `null` significa "no lo sabemos"; no lo cambies a `false` sin comprobarlo.
- `blueFlag` cambia cada temporada: comprobar en la lista oficial de ADEAC.
- `waterQuality` es la clasificación europea de aguas de baño (`EXCELLENT`, `GOOD`,
  `SUFFICIENT`, `POOR`) de la última temporada, según
  [Náyade](https://nayade.sanidad.gob.es) (Ministerio de Sanidad).
- `orientation`: grados hacia donde mira la playa (0 = norte, 90 = este). Sirve para
  saber si el viento y el oleaje le entran de frente.

### Revisión de los datos de playas (pendiente)
Casi todas las playas tienen campos en `pendingReview`. Nos repartimos las 40 playas
por zonas, en el mismo orden que aparecen en el JSON, para no tocar las mismas líneas:

| Zona | Playas (del JSON) | Quién |
| --- | --- | --- |
| Noreste y norte | De Las Teresitas a El Socorro (13) | Alejandro |
| Noroeste y oeste | De San Marcos a Diego Hernández (14) | Jose |
| Sur y este | De Playa de las Américas a Punta Larga (13) | Francisco |

Cómo hacerlo:
1. `git checkout dev && git pull && git checkout -b chore/review-beaches-<zona>`.
2. Revisa solo las playas de tu zona. Por cada campo que confirmes, pon el valor y quítalo
   de `pendingReview`. Si no lo encuentras, déjalo en `null` y en `pendingReview`.
3. `npx prisma db seed` para comprobar que carga y PR contra `dev`.

Qué mirar en cada campo y dónde:

| Campo | Qué es | Dónde comprobarlo |
| --- | --- | --- |
| `surface` | `SAND`, `PEBBLES`, `ROCK` o `MIXED` | Fotos de la playa, etiqueta `surface` en OSM |
| `hasLifeguard` | Socorrista en temporada | [Guía de playas del MITECO](https://www.miteco.gob.es/es/costas/servicios/guia-playas.html), web del ayuntamiento |
| `isAccessible` | Acceso adaptado a silla de ruedas | Guía de playas del MITECO, etiqueta `wheelchair` en OSM |
| `calmWater` | Agua tranquila casi siempre (bahía, escollera) | Mapa (si está abrigada), guía del MITECO |
| `surfSpot` | Se surfea olas habitualmente | Guías de surf de Tenerife |
| `nudism` | Nudista o con nudismo habitual | Guía del MITECO, etiqueta `nudism` en OSM |
| `hasParking`, `hasShowers`, `hasBeachBar` | Aparcamiento, duchas, chiringuito o bar en la arena | Guía del MITECO, Google Maps, OSM |
| `allowsDogs` | Se permiten perros | Ordenanza del ayuntamiento o lista de playas caninas |
| `blueFlag` | Bandera azul esta temporada | [Lista de ADEAC](https://www.banderaazul.org) |
| `waterQuality` | Clasificación de la última temporada | [Náyade](https://nayade.sanidad.gob.es) |
| `orientation` | Grados hacia el mar, perpendicular a la orilla, redondeado a 10 | Mapa (0 = norte, 90 = este, 180 = sur, 270 = oeste) |

Criterios ya decididos:
- `wheelchair=limited` en OSM no basta: `isAccessible` se queda en `null` salvo que otra
  fuente lo confirme.
- `surfSpot` es solo surf de olas (surf, bodyboard). Kite y windsurf no cuentan.
- Si una fuente contradice a otra, manda la oficial (MITECO, ayuntamiento, ADEAC, Náyade).
- Ante la duda, `null`. Un dato falso es peor que no tenerlo.

## Atribución de datos
- Playas: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, licencia ODbL.
- Meteorología: [Open-Meteo](https://open-meteo.com) (modelos de DWD).

## Flujo de trabajo

### Ramas
- `main`: solo versiones entregadas. Se actualiza desde `dev` al cerrar cada
  iteración. No se hace push directo.
- `dev`: integración del trabajo terminado. Tampoco se hace push directo.
- Una rama por tarea de Jira, creada desde `dev` actualizado:
  ```bash
  git checkout dev && git pull
  git checkout -b feature/nombre-corto
  ```
- Prefijos: `feature/` (funcionalidad), `fix/` (error), `chore/` (configuración),
  `test/` (tests), `docs/` (documentación).

### Commits
Formato: `tipo(ámbito): descripción en minúscula`
```
feat(client): añadir mapa de playas
fix(server): corregir cálculo del oleaje
chore: actualizar dependencias
```

### Pull requests
1. `git push -u origin nombre-de-la-rama`
2. Abrir el PR en GitHub y asignar a otro miembro como revisor.
3. El revisor prueba la rama en local, comenta o aprueba.
4. El PR va contra `dev` y solo se fusiona con la aprobación de otro miembro.
5. Tras fusionar, borrar la rama.