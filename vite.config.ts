import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function collectSourceFiles(rootDir: string): string[] {
  const results: string[] = [];
  const indexHtml = join(rootDir, 'index.html');
  try {
    if (statSync(indexHtml).isFile()) results.push(indexHtml);
  } catch {
    // ignore
  }

  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (/\.(tsx|ts|jsx|js|html)$/.test(entry)) {
        results.push(full);
      }
    }
  };

  walk(join(rootDir, 'src'));
  return results;
}

/**
 * Custom Tailwind v4 plugin that feeds file contents directly to @tailwindcss/oxide
 * so projects hosted inside dot-prefixed directories (e.g. .gemini) generate all utilities.
 */
function tailwindV4DirectScan(): Plugin {
  const scanner = new Scanner({});
  let rootDir = process.cwd();
  let isBuild = false;

  return {
    name: 'tailwind-v4-direct-scan',
    enforce: 'pre',
    configResolved(config) {
      rootDir = resolve(config.root);
      isBuild = config.command === 'build';
    },
    async transform(code, id) {
      const cleanId = id.split('?', 2)[0];
      if (!cleanId.endsWith('index.css')) return null;

      const files = collectSourceFiles(rootDir);
      const inputs = files.map((file) => {
        this.addWatchFile(file);
        return {
          content: readFileSync(file, 'utf8'),
          extension: extname(file).slice(1) || 'txt',
        };
      });

      const candidates = scanner.scanFiles(inputs);
      const compiled = await compile(code, {
        base: dirname(cleanId),
        from: cleanId,
        shouldRewriteUrls: true,
        onDependency: (dep) => this.addWatchFile(dep),
      });

      const builtCss = compiled.build(candidates);
      const result = optimize(builtCss, { file: cleanId, minify: isBuild });
      return { code: result.code, map: result.map };
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [tailwindV4DirectScan(), react()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
});
