import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

// One-script SDK: bundled as a self-contained IIFE into public/sdk/aidesk.js, sharing theme code with the editor preview.
export default defineConfig({
    publicDir: false,
    resolve: { alias: { '@': fileURLToPath(new URL('./resources/js', import.meta.url)) } },
    build: {
        lib: { entry: 'resources/js/sdk/index.ts', name: 'AiDeskSdk', formats: ['iife'], fileName: () => 'aidesk.js' },
        outDir: 'public/sdk', emptyOutDir: false, copyPublicDir: false, target: 'es2020', minify: 'esbuild',
    },
});