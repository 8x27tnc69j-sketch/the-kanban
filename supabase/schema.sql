-- Запусти ОДИН раз в Supabase: SQL Editor -> New query -> вставь всё -> Run.
-- Идемпотентно: можно прогонять повторно без ошибок.

-- Доска: одна строка (id='default'), всё состояние колонок/задач в JSON.
create table if not exists public.boards (
  id text primary key,
  data jsonb not null default '{"columns":[]}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Вайтборды: одна строка на колонку, снапшот документа tldraw.
create table if not exists public.whiteboards (
  column_id text primary key,
  snapshot jsonb,
  updated_at timestamptz not null default now()
);

-- Realtime-рассылка изменений (idempotent).
do $$
begin
  begin
    alter publication supabase_realtime add table public.boards;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.whiteboards;
  exception when duplicate_object then null;
  end;
end $$;

-- RLS: полный доступ под публичным ключом (личное приложение).
alter table public.boards enable row level security;
alter table public.whiteboards enable row level security;

drop policy if exists "anon all boards" on public.boards;
create policy "anon all boards" on public.boards
  for all to anon using (true) with check (true);

drop policy if exists "anon all whiteboards" on public.whiteboards;
create policy "anon all whiteboards" on public.whiteboards
  for all to anon using (true) with check (true);

-- Storage-бакет для фото из Telegram-бота (публичный — отдаётся по прямой ссылке).
insert into storage.buckets (id, name, public)
values ('task-photos', 'task-photos', true)
on conflict (id) do nothing;
