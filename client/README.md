# Cliente de Jable

React + TypeScript + Vite + Tailwind 4. Cómo instalar y arrancar todo el proyecto está en el
[README principal](../README.md). Para que la página tenga datos, el servidor tiene que estar
arrancado (ver el [README del servidor](../server/README.md)).

## Después de un `git pull`
Si alguien ha subido cambios del cliente, ejecuta esto desde `client/` antes de `npm run dev`:

```bash
cd client
npm install   # dependencias nuevas (si cambió package.json)
```

Compara también tu `.env` con `.env.example`: si hay una variable nueva, añádela.
Si el pull trae cambios del servidor, sigue también los pasos de su README
(migraciones, `prisma generate` y `db seed`).

## Variables de entorno
Copia `.env.example` como `.env`. El `.env` no se sube.

| Variable | Para qué sirve |
| --- | --- |
| `VITE_CARTO_KEY` | Clave gratuita de CARTO para el mapa base. Sin ella el mapa sale con "API key required". Se pasa por privado |
| `VITE_API_URL` | URL del servidor (`http://localhost:3000` si no se pone) |

Vite incrusta estas variables al compilar: si cambias el `.env`, reinicia `npm run dev`.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Arranca la web en http://localhost:5173 |
| `npm test` | Tests unitarios y de componentes (Vitest + Testing Library, sin servidor ni base de datos) |
| `npm run test:coverage` | Lo mismo con cobertura (informe en `coverage/index.html` y `coverage/lcov.info`) |
| `npm run lint` | ESLint |
| `npm run build` | Comprueba los tipos y compila a `dist/` |

Los tests E2E con Selenium se ejecutan desde la raíz (`npm run test:e2e`), ver el README principal.

## Estructura

```
src/
├── App.tsx            bienvenida la primera vez; después, las rutas (/, /playas/:slug, /perfil/:section? y /admin)
├── main.tsx           monta la app dentro de BrowserRouter
├── pages/             Mainpage, BeachPage (ficha), ProfilePage (perfil), Welcome (bienvenida), AuthPage (login)
│                      y AdminPage (panel para añadir y editar playas, solo ADMIN)
├── components/        Header, BestOption, BeachRanking, MapView, WaveChart, BeachPhoto, FavoriteButton,
│                      ReportDialog (ventana para reportar), BeachReports ("Lo que cuenta la gente") y
│                      LocationPicker (mapa del panel: un clic coloca la playa)…
├── store/             Zustand: beaches, session (usuario), preferences (navegador o cuenta), favorites y ranking
├── api.ts             peticiones con sesión: preferencias, favoritas, reportes y panel de administración
├── recommender.ts     puntuación de cada playa, con lo que restan los reportes vigentes (lógica pura, con tests)
├── beachForm.ts       formulario de playa del panel: texto de cada campo ↔ datos de la API (lógica pura)
├── reports.ts         tipos de reporte: textos, iconos, duración y opciones de la ventana
├── plans.ts           planes ("Bañarme tranquilo"…) e imprescindibles → preferencias
├── forecast.ts        hora de Canarias, mejor franja del día y próximos días
├── format.ts          números con coma decimal ("0,4"), "hace 35 min", "3 h 25 min" y hora de Canarias
├── labels.ts          textos de puntuaciones, superficies y características
└── tenerife-outline.ts  silueta de la isla (generada, no editar a mano)

tests/                 tests unitarios y de componentes (Vitest), como en el servidor
├── *.test.ts(x)       uno por módulo o pantalla (recommender, beachPage, profile…)
└── store/             tests de los stores de Zustand
```

- Colores, fuentes y radios están en `@theme` dentro de `src/index.css` (Tailwind 4 no usa
  `tailwind.config.js`). No se escriben colores a mano en los componentes.
- `tenerife-outline.ts` se genera con `node scripts/tenerife-outline.mjs` a partir de
  OpenStreetMap. Solo hace falta volver a ejecutarlo si se quiere cambiar el detalle de la silueta.
- `public/photos/` guarda las fotos que no se pueden enlazar desde Wikimedia Commons
  (con licencia libre y su crédito en el JSON de playas del servidor).
- Panel de administración (`/admin`): solo lo ven las cuentas `ADMIN` (enlace "Administrar" en la cabecera).
  Lista de playas con buscador a la izquierda y formulario a la derecha para añadir una playa o editar una
  existente (`/admin/playas/:slug`). La ubicación se pone con un clic en el mapa o escribiendo las coordenadas;
  las características tienen tres opciones (sí, no, "no lo sabemos"). Al editar solo se envía lo que cambió.
  La cuenta de administrador la crea el seed del servidor (`ADMIN_EMAIL`).

## Tests

- Van en `tests/`, fuera de `src/`, igual que en el servidor. Importan el código con `../src/...`.

- Los componentes que tienen enlaces (`react-router`) se montan en los tests con `MemoryRouter`.
- Los stores de Zustand son globales: cada archivo de test los reinicia en `afterEach`
  (y limpia `localStorage`).
- El mapa (`MapView`) se simula en los tests porque Leaflet necesita un navegador real;
  lo prueban los E2E.
- Si cambias un texto visible, actualiza en el mismo commit los tests que lo buscan.
