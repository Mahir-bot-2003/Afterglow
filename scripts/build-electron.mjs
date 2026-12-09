import { build } from 'esbuild';
import fs from 'node:fs';

const watch = process.argv.includes('--watch');
const outdir = 'dist-electron';

fs.mkdirSync(outdir, { recursive: true });

const options = {
  entryPoints: {
    main: 'electron/main.ts',
    preload: 'electron/preload.ts'
  },
  outdir,
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  sourcemap: true,
  minify: false,
  logLevel: 'info',
  define: {
    'process.env.NODE_ENV': JSON.stringify(watch ? 'development' : 'production')
  }
};

if (watch) {
  const { context } = await import('esbuild');
  const ctx = await context(options);
  await ctx.watch();
  console.log('[esbuild] watching electron/');
} else {
  await build(options);
  console.log('[esbuild] electron bundles written');
}
