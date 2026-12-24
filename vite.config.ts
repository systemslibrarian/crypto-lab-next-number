import { defineConfig } from 'vitest/config';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';
export default defineConfig({
  base: '/crypto-lab-next-number/',
  plugins: [
    pyodideAssets(),
    pythonKit({ fileName: 'next-number-python-kit.zip', prefix: 'next-number-python-kit' }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
