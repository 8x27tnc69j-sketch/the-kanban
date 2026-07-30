import { useEffect, useState } from 'react'
import { Board } from './components/Board'
import { Documents } from './components/Documents'
import { StripView } from './components/StripView'
import { Whiteboard } from './components/Whiteboard'
import { Settings } from './components/Settings'
import { BackgroundBoard } from './components/BackgroundBoard'
import { VersionBanner } from './components/VersionBanner'
import { TelegramLogin } from './components/TelegramLogin'
import { BoarMark, PinIcon, BoardIcon, DocIcon, StripIcon } from './components/icons'
import { useBoard } from './lib/store'
import { useDocs } from './lib/useDocs'
import { useStrip } from './lib/useStrip'
import { useTheme } from './lib/useTheme'
import { useFont } from './lib/useFont'
import { useSettings } from './lib/useSettings'
import { useAuth } from './lib/useAuth'
import { useShared } from './lib/useShared'
import { isSyncEnabled } from './lib/supabase'

type View = 'board' | 'strip' | 'docs'

export function App() {
  const initSync = useBoard((s) => s.initSync)
  const initDocs = useDocs((s) => s.initSync)
  const logoutDocs = useDocs((s) => s.logoutDocs)
  const initStrip = useStrip((s) => s.initSync)
  const logoutStrip = useStrip((s) => s.logoutStrip)
  const syncStatus = useBoard((s) => s.syncStatus)
  const columns = useBoard((s) => s.columns)
  const [view, setView] = useState<View>('board')
  useTheme((s) => s.bg) // ensures theme store is instantiated + applied
  useFont((s) => s.font) // ensures font store is instantiated + applied
  const avatar = useSettings((s) => s.avatar)
  const user = useAuth((s) => s.user)
  const logout = useAuth((s) => s.logout)
  const logoutBoard = useBoard((s) => s.logoutBoard)
  const onLogout = () => {
    if (confirm('Выйти из аккаунта?')) {
      logout()
      logoutBoard()
      logoutDocs()
      logoutStrip()
    }
  }
  const [openWb, setOpenWb] = useState<{ wbKey: string; shareId?: string; title: string } | null>(
    null,
  )
  const [pinned, setPinned] = useState(false)

  const desktop = (window as unknown as { desktop?: { toggleAlwaysOnTop?: () => Promise<boolean> } }).desktop
  const togglePin = async () => {
    if (desktop?.toggleAlwaysOnTop) {
      const next = await desktop.toggleAlwaysOnTop()
      setPinned(next)
    } else {
      alert('Закрепление поверх всех окон работает в десктоп-версии (.exe).')
    }
  }

  useEffect(() => {
    initSync()
    initDocs()
    initStrip()
  }, [initSync, initDocs, initStrip])

  // Заход по ссылке-приглашению ?join=<shareId>
  const joinShared = useShared((s) => s.join)
  const addSharedColumn = useBoard((s) => s.addSharedColumn)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const joinId = params.get('join')
    if (!joinId) return
    if (!user) return // ждём входа через Telegram
    let cancelled = false
    ;(async () => {
      const ok = await joinShared(joinId, { id: user.id, name: user.name, photo: user.photo })
      if (cancelled) return
      if (ok) {
        const data = useShared.getState().shared[joinId]
        addSharedColumn(joinId, data?.column.title || 'Общий проект')
      } else {
        alert('Проект по этой ссылке не найден.')
      }
      params.delete('join')
      const url = window.location.pathname + (params.toString() ? '?' + params.toString() : '')
      window.history.replaceState({}, '', url)
    })()
    return () => {
      cancelled = true
    }
  }, [user, joinShared, addSharedColumn])

  const statusLabel: Record<string, string> = {
    local: 'Локально',
    connecting: 'Подключение…',
    synced: 'Синхронизировано',
    error: 'Ошибка синка',
  }

  return (
    <div className="app">
      <VersionBanner />
      <BackgroundBoard />
      <header className="topbar">
        <div className="topbar__brand">
          <span className="brand-mark">
            The Ka<BoarMark className="brand-boar" />ban
          </span>
        </div>

        <div className="topbar__tabs">
          <button
            className={`tab${view === 'board' ? ' tab--active' : ''}`}
            onClick={() => setView('board')}
          >
            <BoardIcon size={16} />
            <span>Доска</span>
          </button>
          <button
            className={`tab${view === 'strip' ? ' tab--active' : ''}`}
            onClick={() => setView('strip')}
          >
            <StripIcon size={16} />
            <span>Лента</span>
          </button>
          <button
            className={`tab${view === 'docs' ? ' tab--active' : ''}`}
            onClick={() => setView('docs')}
          >
            <DocIcon size={16} />
            <span>Документы</span>
          </button>
        </div>

        <div className="topbar__right">
          <div
            className={`sync sync--${syncStatus}`}
            title={isSyncEnabled ? 'Supabase' : 'Без облака — данные на этом устройстве'}
          >
            <span className="sync__indicator" />
            {statusLabel[syncStatus]}
          </div>
          <button
            className={`btn btn--icon pin-btn${pinned ? ' pin-btn--active' : ''}`}
            title={pinned ? 'Открепить' : 'Закрепить поверх всех окон'}
            onClick={togglePin}
          >
            <PinIcon size={16} />
          </button>

          {user ? (
            <button className="user-chip" onClick={onLogout} title="Выйти из аккаунта">
              {user.photo ? (
                <img src={user.photo} alt="" />
              ) : (
                <span className="user-chip__ph">{user.name.slice(0, 1)}</span>
              )}
              <span className="user-chip__name">{user.name}</span>
            </button>
          ) : (
            <>
              {avatar && <img className="topbar__avatar" src={avatar} alt="" />}
              <TelegramLogin />
            </>
          )}

          <Settings />
        </div>
      </header>

      {view === 'docs' ? (
        <Documents />
      ) : view === 'strip' ? (
        <StripView />
      ) : (
        <Board
          onOpenWhiteboard={(columnId) => {
            const c = columns.find((x) => x.id === columnId)
            setOpenWb({ wbKey: columnId, title: c?.title || 'Вайтборд' })
          }}
          onOpenSharedWhiteboard={(shareId, title) =>
            setOpenWb({ wbKey: 's_' + shareId, shareId, title })
          }
        />
      )}

      {openWb && (
        <div className="wb-overlay" role="dialog" aria-modal="true">
          <div className="wb-overlay__head">
            <div className="wb-overlay__title">
              Вайтборд · <strong>{openWb.title}</strong>
            </div>
            <button className="btn btn--ghost" onClick={() => setOpenWb(null)}>
              ✕ Закрыть
            </button>
          </div>
          <div className="wb-overlay__canvas">
            <Whiteboard wbKey={openWb.wbKey} shareId={openWb.shareId} />
          </div>
        </div>
      )}

    </div>
  )
}
