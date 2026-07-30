import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../lib/useTheme'
import { useFont } from '../lib/useFont'
import { useSettings } from '../lib/useSettings'
import { BG_PRESETS } from '../lib/theme'
import { FONTS } from '../lib/fonts'
import { GearIcon } from './icons'

export function Settings() {
  const bg = useTheme((s) => s.bg)
  const setBg = useTheme((s) => s.setBg)
  const font = useFont((s) => s.font)
  const setFont = useFont((s) => s.setFont)
  const senderName = useSettings((s) => s.senderName)
  const setSenderName = useSettings((s) => s.setSenderName)
  const recipients = useSettings((s) => s.recipients)
  const addRecipient = useSettings((s) => s.addRecipient)
  const removeRecipient = useSettings((s) => s.removeRecipient)
  const avatar = useSettings((s) => s.avatar)
  const setAvatar = useSettings((s) => s.setAvatar)
  const [open, setOpen] = useState(false)

  const onAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const r = new FileReader()
    r.onload = () => setAvatar(String(r.result))
    r.readAsDataURL(file)
    e.target.value = ''
  }
  const [newRecipient, setNewRecipient] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  return (
    <div className="settings" ref={ref}>
      <button
        className="btn btn--icon settings__gear"
        title="Настройки"
        aria-label="Настройки"
        onClick={() => setOpen((v) => !v)}
      >
        <GearIcon size={16} />
      </button>

      {open && (
        <div className="settings__panel">
          <div className="settings__avatar-row">
            <label className="settings__avatar" title="Загрузить фото">
              {avatar ? (
                <img src={avatar} alt="" />
              ) : (
                <span className="settings__avatar-ph">＋</span>
              )}
              <input type="file" accept="image/*" hidden onChange={onAvatarUpload} />
            </label>
            <div className="settings__avatar-meta">
              <div className="settings__avatar-name">{senderName || 'Ваше фото'}</div>
              {avatar && (
                <button className="settings__avatar-clear" onClick={() => setAvatar('')}>
                  Убрать фото
                </button>
              )}
            </div>
          </div>

          <div className="settings__title">Цвет фона</div>
          <div className="settings__swatches">
            {BG_PRESETS.map((p) => (
              <button
                key={p.value}
                className={`swatch${bg.toLowerCase() === p.value.toLowerCase() ? ' swatch--active' : ''}`}
                style={{ background: p.value }}
                title={p.name}
                onClick={() => setBg(p.value)}
              />
            ))}
          </div>

          <label className="settings__custom">
            <span>Свой цвет</span>
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} />
            <input
              type="text"
              className="settings__hex"
              value={bg}
              onChange={(e) => {
                const v = e.target.value.trim()
                if (/^#[0-9a-fA-F]{6}$/.test(v) || /^#[0-9a-fA-F]{3}$/.test(v)) setBg(v)
              }}
            />
          </label>

          <p className="settings__hint">
            Цвет текста, линий и акцентов подбирается автоматически под выбранный фон.
          </p>

          <div className="settings__title settings__title--mt">Шрифт</div>
          <select
            className="settings__select"
            value={font}
            onChange={(e) => setFont(e.target.value)}
          >
            {FONTS.map((f) => (
              <option key={f.family} value={f.family}>
                {f.label}
              </option>
            ))}
          </select>

          <div className="settings__title settings__title--mt">Telegram-уведомления</div>
          <input
            className="settings__hex"
            style={{ width: '100%' }}
            placeholder="Ваше имя (для «Имя сделал задачу»)"
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
          />

          <div className="settings__recipients">
            {recipients.length === 0 && (
              <div className="settings__hint" style={{ marginTop: 8 }}>
                Кому слать. Контакт должен сначала написать боту /start.
              </div>
            )}
            {recipients.map((r) => (
              <div className="settings__chip" key={r}>
                <span>{r}</span>
                <button onClick={() => removeRecipient(r)} title="Убрать">
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="settings__add-recipient">
            <input
              className="settings__hex"
              placeholder="chat_id или @username"
              value={newRecipient}
              onChange={(e) => setNewRecipient(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  addRecipient(newRecipient)
                  setNewRecipient('')
                }
              }}
            />
            <button
              className="btn btn--icon"
              onClick={() => {
                addRecipient(newRecipient)
                setNewRecipient('')
              }}
            >
              +
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
