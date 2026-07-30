import { useEffect, useRef, useState } from 'react'
import { CursorIcon, PenIcon, EraserIcon, TrashIcon } from './icons'

type Tool = 'select' | 'pen' | 'eraser'

interface Stroke {
  tool: 'pen' | 'eraser'
  color: string
  size: number
  points: [number, number][]
}

const LS_KEY = 'kanban-bg-v1'
const PEN_SIZE = 3
const ERASER_SIZE = 26

function loadStrokes(): Stroke[] {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* ignore */
  }
  return []
}

/** Глобальный «фон-вайтборд»: рисование курсором поверх всего рабочего стола. */
export function BackgroundBoard() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokesRef = useRef<Stroke[]>(loadStrokes())
  const currentRef = useRef<Stroke | null>(null)
  const [tool, setTool] = useState<Tool>('select')
  const saveTimer = useRef<ReturnType<typeof setTimeout>>()

  // переключаем интерактивность доски: в режиме рисования клики уходят на холст
  useEffect(() => {
    document.body.dataset.draw = tool === 'select' ? 'false' : 'true'
  }, [tool])

  const getCtx = () => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    return ctx
  }

  const setupCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.floor(window.innerWidth * dpr)
    canvas.height = Math.floor(window.innerHeight * dpr)
    canvas.style.width = window.innerWidth + 'px'
    canvas.style.height = window.innerHeight + 'px'
    const ctx = getCtx()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    redrawAll()
  }

  const drawStroke = (ctx: CanvasRenderingContext2D, s: Stroke) => {
    if (s.points.length === 0) return
    ctx.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over'
    ctx.strokeStyle = s.color
    ctx.lineWidth = s.size
    ctx.beginPath()
    ctx.moveTo(s.points[0][0], s.points[0][1])
    for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i][0], s.points[i][1])
    // одиночная точка → маленький кружок
    if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.1, s.points[0][1] + 0.1)
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
  }

  const redrawAll = () => {
    const ctx = getCtx()
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    for (const s of strokesRef.current) drawStroke(ctx, s)
  }

  const persist = () => {
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(strokesRef.current))
      } catch {
        /* quota */
      }
    }, 400)
  }

  useEffect(() => {
    setupCanvas()
    window.addEventListener('resize', setupCanvas)
    return () => window.removeEventListener('resize', setupCanvas)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const penColor = () =>
    getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#e6e8ec'

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'select') return
    e.preventDefault()
    try {
      canvasRef.current?.setPointerCapture(e.pointerId)
    } catch {
      /* synthetic / unsupported pointer */
    }
    currentRef.current = {
      tool: tool === 'eraser' ? 'eraser' : 'pen',
      color: tool === 'eraser' ? '#000' : penColor(),
      size: tool === 'eraser' ? ERASER_SIZE : PEN_SIZE,
      points: [[e.clientX, e.clientY]],
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = currentRef.current
    if (!cur) return
    const pt: [number, number] = [e.clientX, e.clientY]
    const prev = cur.points[cur.points.length - 1]
    cur.points.push(pt)
    // инкрементально дорисовываем последний сегмент
    const ctx = getCtx()
    ctx.globalCompositeOperation = cur.tool === 'eraser' ? 'destination-out' : 'source-over'
    ctx.strokeStyle = cur.color
    ctx.lineWidth = cur.size
    ctx.beginPath()
    ctx.moveTo(prev[0], prev[1])
    ctx.lineTo(pt[0], pt[1])
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
  }

  const onPointerUp = () => {
    if (currentRef.current) {
      strokesRef.current.push(currentRef.current)
      currentRef.current = null
      persist()
    }
  }

  const clearAll = () => {
    if (strokesRef.current.length && !confirm('Стереть весь рисунок фона?')) return
    strokesRef.current = []
    redrawAll()
    persist()
  }

  const drawing = tool !== 'select'

  return (
    <>
      <canvas
        ref={canvasRef}
        className="bg-canvas"
        style={{ pointerEvents: drawing ? 'auto' : 'none', cursor: drawing ? 'crosshair' : 'default' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      />

      <div className="bg-toolbar" title="Рисование на фоне">
        <button
          className={`bg-tool${tool === 'select' ? ' bg-tool--active' : ''}`}
          title="Курсор (выключить рисование)"
          onClick={() => setTool('select')}
        >
          <CursorIcon />
        </button>
        <button
          className={`bg-tool${tool === 'pen' ? ' bg-tool--active' : ''}`}
          title="Карандаш"
          onClick={() => setTool('pen')}
        >
          <PenIcon />
        </button>
        <button
          className={`bg-tool${tool === 'eraser' ? ' bg-tool--active' : ''}`}
          title="Ластик"
          onClick={() => setTool('eraser')}
        >
          <EraserIcon />
        </button>
        <span className="bg-toolbar__sep" />
        <button className="bg-tool" title="Стереть всё" onClick={clearAll}>
          <TrashIcon />
        </button>
      </div>
    </>
  )
}
