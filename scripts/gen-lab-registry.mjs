// Laboratoriya tajribalari reyestrini yaratadi: src/components/lab/experiments/*.meta.ts →
//   registry.generated.ts            (faqat ma'lumot — server komponentlarida ham ishlatiladi)
//   registry.components.generated.ts (dinamik yuklanadigan komponentlar — faqat klientda)
import { existsSync, readdirSync, writeFileSync } from 'node:fs';

const dir = 'src/components/lab/experiments';
const names = readdirSync(dir)
  .filter((f) => f.endsWith('.meta.ts'))
  .map((f) => f.replace('.meta.ts', ''))
  .filter((n) => existsSync(`${dir}/${n}.tsx`))
  .sort();
const head = `// AVTOMATIK YARATILGAN FAYL — qo'lda tahrirlamang (npm run lab:registry).\n`;

writeFileSync(
  'src/components/lab/registry.generated.ts',
  `${head}${names.map((n) => `import { meta as ${n}Meta } from './experiments/${n}.meta';`).join('\n')}

export const EXPERIMENT_METAS = [${names.map((n) => `${n}Meta`).join(', ')}];
`,
);
writeFileSync(
  'src/components/lab/registry.components.generated.ts',
  `'use client';

${head}import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

export const EXPERIMENT_COMPONENTS: Record<string, ComponentType> = {
${names.map((n) => `  '${n}': dynamic(() => import('./experiments/${n}'), { ssr: false }),`).join('\n')}
};

export const EXPERIMENT_FILES: Record<string, string> = {};
`,
);
console.log('experiments:', names.length);
