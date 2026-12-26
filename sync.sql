-- Anatomia 3D: tabelas da sincronização entre aparelhos e dos baralhos da turma.
-- Cole tudo no SQL Editor do seu projeto Supabase e clique em Run. Pode rodar mais de uma vez.

create table if not exists public.materias (
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  atualizado bigint not null default 0,
  apagado boolean not null default false,
  dados jsonb,
  primary key (dono, id)
);
alter table public.materias enable row level security;
drop policy if exists "materias do dono" on public.materias;
create policy "materias do dono" on public.materias for all to authenticated
  using (dono = auth.uid()) with check (dono = auth.uid());

create table if not exists public.estado (
  dono uuid primary key default auth.uid() references auth.users on delete cascade,
  atualizado bigint not null default 0,
  dados jsonb
);
alter table public.estado enable row level security;
drop policy if exists "estado do dono" on public.estado;
create policy "estado do dono" on public.estado for all to authenticated
  using (dono = auth.uid()) with check (dono = auth.uid());

create table if not exists public.baralhos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  turma text not null check (char_length(turma) between 6 and 40),
  nome text not null check (char_length(nome) <= 200),
  autor text not null default '' check (char_length(autor) <= 80),
  n_q int not null default 0,
  n_c int not null default 0,
  dados jsonb not null check (pg_column_size(dados) < 2000000),
  criado timestamptz not null default now()
);
create index if not exists baralhos_turma on public.baralhos (turma, criado desc);
alter table public.baralhos enable row level security;
drop policy if exists "baralhos do dono" on public.baralhos;
create policy "baralhos do dono" on public.baralhos for all to authenticated
  using (dono = auth.uid()) with check (dono = auth.uid());

-- Quem tem o código da turma vê e baixa os baralhos dela; sem o código, ninguém lista nada.
create or replace function public.baralhos_da_turma(codigo text)
returns table (id uuid, nome text, autor text, n_q int, n_c int, criado timestamptz, meu boolean)
language sql security definer set search_path = public as $$
  select b.id, b.nome, b.autor, b.n_q, b.n_c, b.criado, b.dono = auth.uid()
  from public.baralhos b where b.turma = codigo order by b.criado desc limit 200
$$;
create or replace function public.baixar_baralho(alvo uuid, codigo text)
returns jsonb language sql security definer set search_path = public as $$
  select b.dados from public.baralhos b where b.id = alvo and b.turma = codigo
$$;
revoke all on function public.baralhos_da_turma(text) from public, anon;
revoke all on function public.baixar_baralho(uuid, text) from public, anon;
grant execute on function public.baralhos_da_turma(text) to authenticated;
grant execute on function public.baixar_baralho(uuid, text) to authenticated;
