import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { content } from './scripts/vite-content';

export default defineConfig({ base: './', plugins: [react(), content()] });
