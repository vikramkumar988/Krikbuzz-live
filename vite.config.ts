import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
export default defineConfig({root:'apps/web',plugins:[react(),{
  name:'version-offline-shell',
  closeBundle(){
    const html=readFileSync('dist/web/index.html')
    const source=readFileSync('dist/web/sw.js','utf8')
    const id=createHash('sha256').update(html).update(source).digest('hex').slice(0,12)
    const sw=source.replace('__BUILD_ID__',id)
    writeFileSync('dist/web/sw.js',sw)
  }
}],build:{outDir:'../../dist/web',emptyOutDir:true}})
