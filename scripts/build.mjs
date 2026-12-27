#!/usr/bin/env node
/**
 * Сборка проекта: tsc -b, затем vite build.
 *
 * На Windows esbuild иногда не может удалить свой временный файл в системном
 * %TEMP% (файл ещё удерживается антивирусом/индексатором). Поэтому сборка
 * использует локальную папку .tmp внутри проекта — там удаление проходит
 * стабильно. Скрипт кроссплатформенный.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const tmp = resolve(root, '.tmp');
mkdirSync(tmp, { recursive: true });

const env = { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp };

function run(label, args) {
  console.log(`\n› ${label}`);
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run('tsc -b', [resolve(root, 'node_modules/typescript/bin/tsc'), '-b']);
run('vite build', [resolve(root, 'node_modules/vite/bin/vite.js'), 'build']);
