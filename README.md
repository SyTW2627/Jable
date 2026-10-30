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

> **En WSL:** Docker Engine necesita systemd. Añade a `/etc/wsl.conf`:
> ```ini
> [boot]
> systemd=true
> ```
> y ejecuta `wsl --shutdown` desde PowerShell. No actives a la vez la
> integración de Docker Desktop con WSL.

### Instalación
```bash
git clone git@github.com:SyTW2627/Jable.git
cd Jable
nvm install        # instala y usa la versión de .nvmrc
npm install
cd client && npm install
cd ../server && npm install
cp .env.example .env   # ajusta los valores si hace falta
npx prisma generate    # genera el cliente de Prisma (src/generated no se sube)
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

> No uses `npx prisma db pull`: reescribe `schema.prisma` entero con lo que
> haya en la base de datos.

### Añadir una dependencia
Instálala en la carpeta que corresponda (`client/` o `server/`) y sube
`package.json` y `package-lock.json`. Nunca se sube `node_modules`.
Tras un `git pull`, los demás ejecutan `npm install` en esa carpeta.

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