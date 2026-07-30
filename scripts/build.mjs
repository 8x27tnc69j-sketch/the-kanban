import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

// Уникальный id сборки: зашивается в бандл (VITE_BUILD_ID) и кладётся в version.json.
// Приложение опрашивает version.json и сравнивает с зашитым id → баннер «новая версия».
const buildId = String(Date.now())

execSync('vite build', { stdio: 'inherit', env: { ...process.env, VITE_BUILD_ID: buildId } })

writeFileSync('dist/version.json', JSON.stringify({ buildId }))
console.log('[build] version.json buildId =', buildId)
