import { useState, type ReactNode } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Column as ColumnType, Task } from '../types'
import { useBoard } from '../lib/store'
import { Column } from './Column'
import { SharedColumn } from './SharedColumn'

const COL = 'col:' // префикс id сортируемой колонки (чтобы не путать с id задач/дроп-зон)

// Обёртка-колонка с ручкой для перетаскивания (грип сверху).
function SortableColumn({ columnId, children }: { columnId: string; children: ReactNode }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: COL + columnId,
  })
  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
  }
  return (
    <div ref={setNodeRef} style={style} className="col-sortable">
      <div className="col-grip" {...attributes} {...listeners} title="Перетащить проект">
        ⠿
      </div>
      {children}
    </div>
  )
}

export function Board({
  onOpenWhiteboard,
  onOpenSharedWhiteboard,
}: {
  onOpenWhiteboard: (columnId: string) => void
  onOpenSharedWhiteboard: (shareId: string, title: string) => void
}) {
  const columns = useBoard((s) => s.columns)
  const setColumns = useBoard((s) => s.setColumns)
  const addColumn = useBoard((s) => s.addColumn)

  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [newColumn, setNewColumn] = useState('')

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const findColumnByItem = (id: string): ColumnType | undefined => {
    if (columns.some((c) => c.id === id)) return columns.find((c) => c.id === id)
    return columns.find((c) => c.tasks.some((t) => t.id === id))
  }

  // Какой колонке принадлежит over-цель (грип колонки / дроп-зона колонки / задача внутри).
  const resolveColumnId = (raw: string): string | null => {
    if (raw.startsWith(COL)) return raw.slice(COL.length)
    if (columns.some((c) => c.id === raw)) return raw
    const c = columns.find((col) => col.tasks.some((t) => t.id === raw))
    return c ? c.id : null
  }

  const onDragStart = (e: DragStartEvent) => {
    const id = String(e.active.id)
    if (id.startsWith(COL)) return // перетаскиваем колонку, не задачу
    for (const c of columns) {
      const t = c.tasks.find((task) => task.id === id)
      if (t) {
        setActiveTask(t)
        return
      }
    }
  }

  const onDragEnd = (e: DragEndEvent) => {
    setActiveTask(null)
    const { active, over } = e
    if (!over) return

    const activeId = String(active.id)
    const overId = String(over.id)
    if (activeId === overId) return

    // --- перетаскивание колонки ---
    if (activeId.startsWith(COL)) {
      const fromId = activeId.slice(COL.length)
      const toId = resolveColumnId(overId)
      if (!toId || fromId === toId) return
      const oldIndex = columns.findIndex((c) => c.id === fromId)
      const newIndex = columns.findIndex((c) => c.id === toId)
      if (oldIndex === -1 || newIndex === -1) return
      setColumns(arrayMove(columns, oldIndex, newIndex))
      return
    }

    // --- перетаскивание задачи ---
    const from = findColumnByItem(activeId)
    const toColId = resolveColumnId(overId)
    const to = toColId ? columns.find((c) => c.id === toColId) : undefined
    if (!from || !to) return

    const task = from.tasks.find((t) => t.id === activeId)
    if (!task) return

    if (from.id === to.id) {
      const oldIndex = from.tasks.findIndex((t) => t.id === activeId)
      const newIndex = from.tasks.findIndex((t) => t.id === overId)
      if (oldIndex === -1 || newIndex === -1) return
      setColumns(
        columns.map((c) =>
          c.id === from.id ? { ...c, tasks: arrayMove(c.tasks, oldIndex, newIndex) } : c,
        ),
      )
      return
    }

    const insertIndex = to.tasks.some((t) => t.id === overId)
      ? to.tasks.findIndex((t) => t.id === overId)
      : to.tasks.length

    setColumns(
      columns.map((c) => {
        if (c.id === from.id) return { ...c, tasks: c.tasks.filter((t) => t.id !== activeId) }
        if (c.id === to.id) {
          const next = [...c.tasks]
          next.splice(insertIndex, 0, task)
          return { ...c, tasks: next }
        }
        return c
      }),
    )
  }

  const submitColumn = () => {
    addColumn(newColumn.trim() || 'Новый проект')
    setNewColumn('')
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div className="board">
        <SortableContext
          items={columns.map((c) => COL + c.id)}
          strategy={horizontalListSortingStrategy}
        >
          {columns.map((column) => (
            <SortableColumn key={column.id} columnId={column.id}>
              {column.sharedId ? (
                <SharedColumn
                  localId={column.id}
                  shareId={column.sharedId}
                  onOpenWhiteboard={onOpenSharedWhiteboard}
                />
              ) : (
                <Column column={column} onOpenWhiteboard={onOpenWhiteboard} />
              )}
            </SortableColumn>
          ))}
        </SortableContext>

        <div className="column column--add">
          <input
            className="column__add-input"
            placeholder="+ Новый проект"
            value={newColumn}
            onChange={(e) => setNewColumn(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitColumn()
            }}
          />
          <button className="btn btn--primary" onClick={submitColumn}>
            Добавить проект
          </button>
        </div>
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="card card--overlay">
            <div className="card__title">{activeTask.title}</div>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
