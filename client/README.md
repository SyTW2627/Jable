# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## Pruebas unitarias y cobertura (Ubuntu/Linux)

Desde la raíz del repositorio, instala las dependencias y ejecuta los tests:

```bash
cd client
npm ci
npm test
```

Para generar la cobertura:

```bash
npm run test:coverage
```

El informe HTML queda en `client/coverage/index.html` (también se generan los
informes LCOV en `client/coverage/lcov.info`). No hace falta arrancar el servidor
ni PostgreSQL: las peticiones de red usadas por los tests se simulan.

### Última ejecución

| Resultado | Valor |
| --- | ---: |
| Tests superados | 20/20 |
| Cobertura de sentencias | 71,42 % |
| Cobertura de ramas | 76,23 % |
| Cobertura de funciones | 75,40 % |
| Cobertura de líneas | 72,58 % |

El cálculo incluye el código de `src`, excepto `src/types.ts` y los propios
archivos de test. `src/components/MapView.tsx` y `src/main.tsx` no se cubren:
el mapa depende de Leaflet y el punto de entrada solo monta la aplicación.

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
