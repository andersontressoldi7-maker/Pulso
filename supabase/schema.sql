-- PULSO: tabelas próprias (prefixo pulso_), no mesmo projeto Supabase. Todas com RLS por usuário.
create table if not exists public.pulso_prefs (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name text not null default '',
  water_goal int not null default 2500,
  kcal_goal int not null default 2300,
  protein_goal int not null default 120,
  gym_goal int not null default 12,
  created_at timestamptz not null default now()
);
create table if not exists public.pulso_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  parent_id uuid references public.pulso_categories(id) on delete cascade,
  kind text not null default 'despesa' check (kind in ('despesa','receita')),
  created_at timestamptz not null default now()
);
create table if not exists public.pulso_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  amount numeric not null default 0,
  kind text not null default 'conta' check (kind in ('conta','salario')),
  day int not null default 1 check (day between 1 and 31),
  category_id uuid references public.pulso_categories(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.pulso_bill_status (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  bill_id uuid not null references public.pulso_bills(id) on delete cascade,
  month text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  amount numeric,
  day int,
  status text not null default 'pendente' check (status in ('pendente','pago')),
  paid_on date,
  unique (bill_id, month)
);
create table if not exists public.pulso_tx (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  amount numeric not null,
  type text not null check (type in ('receita','despesa','ajuste','guardar','resgatar')),
  category_id uuid references public.pulso_categories(id) on delete set null,
  note text not null default '' check (char_length(note) <= 200),
  origin text not null default 'app',
  bill_id uuid references public.pulso_bills(id) on delete set null,
  status text not null default 'ok' check (status in ('ok','revisar','exclusao_pendente')),
  reason text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.pulso_routine (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  note text not null default '',
  icon text not null default 'check',
  time text not null check (time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  days int[] not null default '{0,1,2,3,4,5,6}',
  created_at timestamptz not null default now()
);
create table if not exists public.pulso_routine_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  routine_id uuid not null references public.pulso_routine(id) on delete cascade,
  date date not null,
  done boolean not null default true,
  unique (routine_id, date)
);
create table if not exists public.pulso_gym (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  status text not null check (status in ('presente','anulado')),
  obs text not null default '' check (char_length(obs) <= 200),
  unique (user_id, date)
);
create table if not exists public.pulso_shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  from_time text not null check (from_time ~ '^[0-2][0-9]:[0-5][0-9]$')
);
create table if not exists public.pulso_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  shift text not null default '',
  kcal numeric not null default 0,
  protein numeric not null default 0,
  descr text not null default '' check (char_length(descr) <= 200),
  origin text not null default 'app',
  created_at timestamptz not null default now()
);
create table if not exists public.pulso_water (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  ml int not null check (ml > 0),
  created_at timestamptz not null default now()
);
create table if not exists public.pulso_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  area text not null check (area in ('financeira','academia','agua','alimentacao')),
  target numeric not null check (target > 0),
  period text not null default 'mensal' check (period in ('mensal','anual')),
  created_at timestamptz not null default now()
);
create table if not exists public.pulso_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  date date not null,
  done boolean not null default false,
  goal_id uuid references public.pulso_goals(id) on delete set null,
  created_at timestamptz not null default now()
);
do $$
declare t text;
begin
  foreach t in array array['pulso_prefs','pulso_categories','pulso_bills','pulso_bill_status','pulso_tx','pulso_routine','pulso_routine_log','pulso_gym','pulso_shifts','pulso_meals','pulso_water','pulso_goals','pulso_tasks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_%1$s on public.%1$I', t);
    execute format('create policy own_%1$s on public.%1$I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Ciclos de salário (relatórios cadastráveis) e índices de desempenho.
create table if not exists public.pulso_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  start_day int not null check (start_day between 1 and 31),
  end_day int not null check (end_day between 1 and 31),
  bill_id uuid references public.pulso_bills(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.pulso_cycles enable row level security;
create policy own_pulso_cycles on public.pulso_cycles for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- índices: veja a lista aplicada no banco (user_id + data nas tabelas de lançamentos, refeições, água, treino, tarefas, rotina, status de contas, chaves estrangeiras).

-- parcelas: janela de meses em que a conta existe
alter table public.pulso_bills add column if not exists start_month text check (start_month is null or start_month ~ '^[0-9]{4}-[0-9]{2}$');
alter table public.pulso_bills add column if not exists end_month text check (end_month is null or end_month ~ '^[0-9]{4}-[0-9]{2}$');

-- detalhe de lançamentos (itens de uma fatura, etc.)
create table if not exists public.pulso_tx_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tx_id uuid not null references public.pulso_tx(id) on delete cascade,
  date date, amount numeric not null,
  category_id uuid references public.pulso_categories(id) on delete set null,
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists pulso_tx_items_tx on public.pulso_tx_items(tx_id);
alter table public.pulso_tx_items enable row level security;
do $$ begin create policy "tx_items_own" on public.pulso_tx_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id); exception when duplicate_object then null; end $$;
