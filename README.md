# Jable

Aplicación web de playas de Canarias que recomienda a qué playa ir según las
condiciones reales (oleaje, viento, temperatura del agua, UV) y las preferencias
de cada usuario. Los usuarios también pueden consultar el estado de las playas,
hacer búsquedas y publicar reportes y comentarios. El desarrollo se centra
inicialmente en Tenerife.

**Anteproyecto:** [documento](https://docs.google.com/document/d/1H9VH3XOwBtgNmGgodG8kQhZ9Hw9ak4VS20_SVklqoPQ/edit?usp=sharing)

## Equipo (Grupo 15)
- Alejandro Dorta Luis
- Francisco Ortiz López
- José Ángel Mederos Rivas

## Software utilizado
- Node.js 24 LTS (versión fijada en `.nvmrc`)
- TypeScript 7.0
- PostgreSQL

## Librerías destacables
- [React](https://es.react.dev) (interfaz)
- [Vite](https://vite.dev) (entorno de desarrollo y build del frontend)
- [Leaflet](https://leafletjs.com) (mapas)
- [Selenium](https://www.selenium.dev) (tests end-to-end)

## Cómo arrancar el proyecto

### Requisitos
- [nvm](https://github.com/nvm-sh/nvm)
- Node.js 24 LTS

### Instalación
```bash
git clone git@github.com:SyTW2627/Jable.git
cd Jable
nvm install        # instala y usa la versión de .nvmrc
npm install
cd client && npm install
```

### Arrancar el frontend
```bash
cd client
npm run dev        # http://localhost:5173
```

### Añadir una dependencia
Instálala en la carpeta que corresponda (`client/` o `server/`) y sube
`package.json` y `package-lock.json`. Nunca se sube `node_modules`.
Tras un `git pull`, los demás ejecutan `npm install` en esa carpeta.

## Flujo de trabajo

### Ramas
- `main` siempre funciona. No se hace push directo.
- Una rama por tarea de Jira, creada desde `main` actualizado:
  ```bash
  git checkout main && git pull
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
4. Solo se fusiona a `main` con la aprobación de otro miembro.
5. Tras fusionar, borrar la rama.