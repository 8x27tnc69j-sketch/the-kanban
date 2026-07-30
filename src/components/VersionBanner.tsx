import { useEffect, useState } from 'react'

// Опрашивает version.json рядом с приложением. Если buildId отличается от
// зашитого при сборке — показывает плашку «Доступна новая версия».

export function VersionBanner() {
  const [stale, setStale] = useState(false)

  useEffect(() => {
    const current = import.meta.env.VITE_BUILD_ID as string | undefined
    if (!current) return // dev-режим без билд-id

    const check = async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, {
          cache: 'no-store',
        })
        if (!res.ok) return
        const json = (await res.json()) as { buildId?: string }
        if (json.buildId && json.buildId !== current) setStale(true)
      } catch {
        /* offline / file:// */
      }
    }

    check()
    const timer = setInterval(check, 60_000)
    return () => clearInterval(timer)
  }, [])

  if (!stale) return null

  return (
    <div className="update-banner">
      <span>🐗 Доступна новая версия The Kanban</span>
      <button className="update-banner__btn" onClick={() => window.location.reload()}>
        Обновить
      </button>
    </div>
  )
}
