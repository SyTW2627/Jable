# Jable

Aplicación web de playas de Canarias que recomienda a qué playa ir según las
condiciones reales (oleaje, viento, temperatura del agua, UV) y las preferencias
de cada usuario. Los usuarios también pueden consultar el estado de las playas,
hacer búsquedas y publicar reportes y comentarios. El desarrollo se centra
inicialmente en Tenerife..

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
cp .env.example .env   # pon la clave de CARTO en VITE_CARTO_KEY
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

### Pruebas End-to-End con Selenium

Las pruebas abren la interfaz real en Chromium y cubren la navegación de playas,
registro, persistencia de sesión, cierre de sesión e inicio de sesión. El backend
se sustituye por un API local de prueba; no hace falta PostgreSQL ni Docker.

Requiere Node.js 24 y las dependencias del cliente y de la raíz del repositorio.
Selenium Manager descarga Chrome y ChromeDriver al ejecutar la primera prueba
(se necesita conexión a Internet). Chrome necesita algunas bibliotecas del
sistema. En Ubuntu 22.04 (y WSL):

```bash
sudo apt-get update
sudo apt-get install -y libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 libcups2 \
  libxcomposite1 libxdamage1 libxrandr2 libgbm1 libxkbcommon0 libpango-1.0-0 libasound2
```

En Ubuntu 24.04 algunos paquetes llevan el sufijo `t64` (por ejemplo
`libatk1.0-0t64` y `libasound2t64`).

Desde la raíz del repositorio, instala las dependencias y lanza la suite:

```bash
npm ci
cd client && npm ci && cd ..
npm run test:e2e
```

La suite se ejecuta en modo headless y también acepta un navegador instalado
localmente mediante `CHROME_BIN=/ruta/al/chrome`.

Última ejecución: **2/2 pruebas E2E superadas**. Los tests levantan y cierran
automáticamente el cliente Vite y el API de prueba.

Variables de entorno, tipos de usuario y rutas de la API: [`server/README.md`](server/README.md).

Comandos útiles:
- `docker compose ps` / `docker compose logs -f db`: estado y logs de la base de datos.
- `docker compose down`: para la base de datos (los datos se conservan en el volumen).
- `npm run build && npm start`: compila a `dist/` y arranca la versión compilada.

### Base de datos y Prisma
Todos los comandos se ejecutan desde `server/`.

- Después de un `git pull` con cambios en `prisma/` (lo explica también el
  [README del servidor](server/README.md#después-de-un-git-pull)):
  ```bash
  npx prisma migrate dev   # aplica las migraciones nuevas
  npx prisma generate      # regenera el cliente con los tipos nuevos
  npx prisma db seed       # si cambió prisma/data/ (playas, fotos…)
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
40 playas de Tenerife sacadas de OpenStreetMap (`osmId`, nombre y coordenadas),
con las características revisadas a mano. Se cargan con `npx prisma db seed` y se
pueden ver con `npx prisma studio` (tabla `beaches`).

- `null` significa "no lo sabemos"; no lo cambies a `false` sin comprobarlo.
- `pendingReview` lista los campos sin confirmar (ahora vacío en todas).
- `waterQuality`: clasificación europea de aguas de baño (`EXCELLENT`, `GOOD`,
  `SUFFICIENT`, `POOR`) de la última temporada, según [Náyade](https://nayade.sanidad.gob.es).
- `orientation`: grados hacia donde mira la playa (0 = norte, 90 = este).
- `blueFlag` cambia cada temporada: actualizar con la lista de [ADEAC](https://www.banderaazul.org).
- `surfSpot` es solo surf de olas (kite y windsurf no cuentan).

## Atribución de datos
- Playas: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, licencia ODbL.
- Mapa base: [CARTO](https://carto.com/attributions) (Voyager), con datos de © OpenStreetMap contributors.
- Meteorología: [Open-Meteo](https://open-meteo.com) (modelos de DWD).

## Flujo de trabajo

### Cobertura con Coveralls

Los tests de cliente y servidor generan reportes LCOV y GitHub Actions los sube
a Coveralls al finalizar cada suite. Las dos cargas se agregan en un único
reporte. No hace falta crear un secreto para Coveralls: el workflow usa el
`GITHUB_TOKEN` que proporciona GitHub Actions.

Inicia sesión en [Coveralls](https://coveralls.io/) con GitHub y autoriza el
acceso al repositorio para consultar los reportes.

### Análisis de calidad con SonarCloud

El workflow ejecuta el análisis de SonarCloud después de que pasen los jobs de
servidor, cliente y E2E, y espera el resultado del Quality Gate. En **Settings →
Secrets and variables → Actions** del repositorio, configura:

- Secreto `SONAR_TOKEN`: token de análisis de SonarCloud.
- Variable `SONAR_ORGANIZATION`: clave de la organización en SonarCloud.
- Variable `SONAR_PROJECT_KEY`: clave exacta del proyecto.

Los análisis en PRs de forks se omiten porque GitHub no expone secretos a esos
workflows.

> **Estado actual:** el proyecto de SonarCloud pertenece a la organización de la
> asignatura y tiene activado el *Automatic Analysis*, que no podemos desactivar
> sin permisos de administración (solicitados al profesor). Mientras tanto, el
> análisis desde el CI falla y el job lleva `continue-on-error: true` para no poner
> el CI en rojo. SonarCloud analiza automáticamente la rama `main`.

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