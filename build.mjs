// Usage: node build.mjs <folder with esbuild in node_modules>. Writes app.js from app.tsx.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const { transformSync } = createRequire(resolve(process.argv[2], 'package.json'))('esbuild')
const { code } = transformSync(readFileSync('app.tsx', 'utf8'), { loader: 'tsx', jsxFactory: 'h', jsxFragment: 'hf', target: 'es2024' })
writeFileSync('app.js', code)
