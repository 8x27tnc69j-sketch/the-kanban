# Kanban

Канбан-доска с вайтбордом на каждую колонку. Один и тот же код работает:

- **в браузере** (веб-версия, можно задеплоить на Vercel),
- **на десктопе** (Electron-приложение под Windows),
- **синхронизируется** между всеми устройствами через Supabase (realtime).

## Возможности

- Колонки: создание, переименование (двойной клик по заголовку), удаление.
- Задачи: добавление, редактирование (двойной клик), удаление, drag-and-drop внутри и между колонками.
- Вайтборд у каждой колонки (кнопка 🖉): текст, фигуры, стрелки, рисование — на базе [tldraw](https://tldraw.dev).
- Облачный синк: правки видны на всех устройствах в реальном времени. Без настройки Supabase работает локально.

## Стек

Vite · React · TypeScript · zustand · @dnd-kit · tldraw · Supabase · Electron

## Запуск

```powershell
npm install
```

### 1. Веб (разработка)

```powershell
npm run dev
```

Открыть http://localhost:5173

### 2. Десктоп (Electron)

```powershell
npm run electron:dev
```

Поднимет Vite и откроет приложение в окне Electron.

### 3. Продакшен-сборки

```powershell
npm run build           # веб → папка dist/ (деплой на Vercel/любой хостинг)
npm run electron:build  # десктоп → установщик .exe в release/
```

## Синхронизация (Supabase)

Без этого шага приложение работает локально (данные в браузере/Electron). Чтобы включить
синк между устройствами:

1. Создай бесплатный проект на https://supabase.com
2. **SQL Editor** → вставь и выполни `supabase/schema.sql`
3. **Settings → API** → скопируй `Project URL` и `anon public` ключ
4. Скопируй `.env.example` в `.env` и впиши значения:

   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGci...
   ```

5. Перезапусти `npm run dev` / `npm run electron:dev`.

Индикатор в шапке покажет статус: «Локально» / «Подключение…» / «Синхронизировано».

> Веб и десктоп должны использовать **один и тот же** `.env` (один проект Supabase) —
> тогда доска и вайтборды общие.

## Архитектура

- `src/lib/store.ts` — zustand-стор доски. Пишет в localStorage всегда, плюс upsert в Supabase
  (debounce 400 мс) и realtime-подписка на чужие правки.
- `src/components/Whiteboard.tsx` — обёртка tldraw. Снапшот документа грузится при открытии,
  сохраняется (debounce 600 мс), realtime-подписка подтягивает чужие изменения.
- `electron/main.cjs` — окно Electron: в dev грузит Vite-сервер, в проде — собранный `dist/`.
