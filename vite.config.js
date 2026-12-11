import { defineConfig, lazyPlugins } from 'vite-plus';
import react from '@vitejs/plugin-react';
export default defineConfig({
  lint: {
    plugins: ['react'],
    categories: {
      correctness: 'error',
    },
    rules: {
      'no-undef': 'error',
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    env: {
      browser: true,
      node: true,
      es2024: true,
    },
    jsPlugins: [
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
    ],
  },
  fmt: {
    singleQuote: true,
    printWidth: 100,
    sortPackageJson: false,
    ignorePatterns: [
      'package-lock.json',
      'public/showcase.html',
      'public/filaments/',
      'node_modules/',
      'dist/',
      'playwright-report/',
      'test-results/',
      'coverage/',
      '.vitest/',
      '.pi/',
      '.ralph/',
    ],
  },
  base: './',
  plugins: lazyPlugins(() => [
    react(),
    {
      name: 'editor-csp',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler: () => [
          {
            tag: 'meta',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content:
                "default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'",
            },
            injectTo: 'head-prepend',
          },
        ],
      },
    },
  ]),
  worker: { format: 'es' },
  test: {
    include: ['src/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/**/*.test.js'],
      reporter: [['text', { maxCols: 130 }], 'html', 'json-summary', 'lcovonly'],
      thresholds: {
        // Report UI and browser adapters too; Playwright verifies those separately.
        statements: 72,
        branches: 68,
        functions: 67,
        lines: 73,
        'src/{engine/**/*.js,export/**/*.js,editor/design.js,preview/camera.js,project/{edits,storage,spoolStorage,useProject}.js,share.js}':
          {
            perFile: true,
            statements: 80,
            branches: 65,
            functions: 65,
            lines: 80,
          },
      },
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 30 },
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 20,
            },
            { name: 'renderer', test: /node_modules[\\/]@react-three[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
});
