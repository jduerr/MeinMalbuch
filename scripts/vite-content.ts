import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { buildCatalog, digest, directory } from './catalog';
import { resources } from './resources';

function licenseNotices() {
  const project = 'MeinMalbuch – Johannes Dürr\nhttps://github.com/jduerr/MeinMalbuch';
  const thirdParty = ['react', 'react-dom', 'scheduler', 'svg-pathdata', 'svg-path-properties'].map(name => {
    const root = `node_modules/${name}`;
    const { version, license } = JSON.parse(readFileSync(`${root}/package.json`, 'utf8'));
    return `${name} ${version} (${license})\n\n${readFileSync(`${root}/LICENSE`, 'utf8').trim()}`;
  });
  return new Map([
    ['LIZENZ.txt', `${project}\n\n${readFileSync('LICENSE', 'utf8')}`],
    ['Drittanbieter-Lizenzen.txt', thirdParty.join('\n\n---\n\n') + '\n'],
  ]);
}

export function content(): Plugin {
  const generated = resources();
  const publicDir = 'public';
  const templateDir = process.env.MALATELIER_CONTENT_DIR ?? directory;
  return {
    name: 'malatelier-inhalte',
    enforce: 'post',
    configureServer(server) {
      let compilation = buildCatalog(templateDir);
      let timer: ReturnType<typeof setTimeout>;
      server.watcher.add(resolve(templateDir));
      server.watcher.on('all', (event, file) => {
        if (!['add', 'unlink', 'change'].includes(event) || !resolve(file).startsWith(`${resolve(templateDir)}/`)) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          compilation = buildCatalog(templateDir);
          server.ws.send({ type: 'custom', event: 'malatelier:catalog' });
        }, 125);
      });
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0].replace(/^\//, '') ?? '';
        const asset = compilation.assets.get(path) ?? generated.get(path);
        if (asset === undefined) return next();
        const ext = path.split('.').at(-1);
        const types: Record<string, string> = { json: 'application/json', svg: 'image/svg+xml', png: 'image/png', wav: 'audio/wav' };
        response.setHeader('content-type', types[ext ?? ''] ?? 'application/octet-stream');
        response.setHeader('cache-control', 'no-store');
        response.end(asset);
      });
    },
    generateBundle(_options, bundle) {
      const { catalog, assets } = buildCatalog(templateDir);
      if (catalog.diagnostics.length || !catalog.entries.length) {
        this.error(catalog.diagnostics.join('\n') || 'Keine Vorlagen gefunden.');
      }
      const packageFiles = new Map<string, string>();
      for (const [file, source] of [...assets, ...generated, ...licenseNotices()]) {
        this.emitFile({ type: 'asset', fileName: file, source });
        packageFiles.set(file, digest(source));
      }
      for (const [file, item] of Object.entries(bundle)) {
        const bytes = item.type === 'chunk' ? item.code : Buffer.from(item.source);
        packageFiles.set(file, digest(bytes));
      }
      for (const entry of readdirSync(publicDir, { withFileTypes: true, recursive: true })) {
        if (!entry.isFile()) continue;
        const file = `${entry.parentPath}/${entry.name}`;
        packageFiles.set(file.slice(publicDir.length + 1), digest(readFileSync(file)));
      }
      const files = [...packageFiles].sort(([a], [b]) => a.localeCompare(b));
      const worker = readFileSync('src/offline/worker.js', 'utf8');
      const version = digest(worker + JSON.stringify(files)).slice(0, 24);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker
        .replace('/* PACKAGE_FILES */ []', JSON.stringify(files))
        .replace("/* PACKAGE_VERSION */ ''", JSON.stringify(version)) });
      // Deliberately not part of the offline package: the app compares it against
      // the installed package to notice updates even when the browser's own
      // service worker update check misses the new sw.js (e.g. iOS Safari).
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) });
    },
  };
}
