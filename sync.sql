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

-- ============ Turmas com nome e membros (versão 2) ============
create table if not exists public.turmas (
  codigo text primary key check (char_length(codigo) between 6 and 40),
  nome text not null check (char_length(nome) between 1 and 80),
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  criado timestamptz not null default now()
);
create table if not exists public.turma_membros (
  turma text not null references public.turmas (codigo) on delete cascade,
  usuario uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (char_length(nome) between 1 and 80),
  entrou timestamptz not null default now(),
  primary key (turma, usuario)
);
alter table public.turmas enable row level security;
alter table public.turma_membros enable row level security;
-- sem políticas: só as funções abaixo leem e escrevem nessas duas tabelas

create or replace function public.criar_turma(nome_turma text, meu_nome text)
returns text language plpgsql security definer set search_path = public as $$
declare cod text; letras text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if (select count(*) from turmas where dono = auth.uid()) >= 20 then raise exception 'Você já criou turmas demais.'; end if;
  loop
    select string_agg(substr(letras, 1 + floor(random() * 31)::int, 1), '') into cod from generate_series(1, 8);
    exit when not exists (select 1 from turmas where codigo = cod) and not exists (select 1 from baralhos where turma = cod);
  end loop;
  insert into turmas (codigo, nome, dono) values (cod, left(trim(nome_turma), 80), auth.uid());
  insert into turma_membros (turma, usuario, nome) values (cod, auth.uid(), left(trim(meu_nome), 80));
  return cod;
end $$;

create or replace function public.entrar_turma(codigo_turma text, meu_nome text)
returns text language plpgsql security definer set search_path = public as $$
declare cod text := upper(trim(codigo_turma)); n text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  select nome into n from turmas where codigo = cod;
  if n is null then
    -- turma antiga, de antes desta versão: existe só pelos baralhos publicados com o código
    if not exists (select 1 from baralhos where turma = cod) then raise exception 'Não existe turma com esse código.'; end if;
    n := 'Turma ' || cod;
    insert into turmas (codigo, nome, dono) values (cod, n, auth.uid());
  end if;
  insert into turma_membros (turma, usuario, nome) values (cod, auth.uid(), left(trim(meu_nome), 80))
    on conflict (turma, usuario) do update set nome = excluded.nome;
  return n;
end $$;

create or replace function public.minhas_turmas()
returns table (codigo text, nome text, minha boolean, membros bigint, baralhos bigint)
language sql security definer set search_path = public as $$
  select t.codigo, t.nome, t.dono = auth.uid(),
    (select count(*) from turma_membros m where m.turma = t.codigo),
    (select count(*) from baralhos b where b.turma = t.codigo)
  from turmas t join turma_membros eu on eu.turma = t.codigo and eu.usuario = auth.uid()
  order by eu.entrou
$$;

create or replace function public.membros_da_turma(codigo_turma text)
returns table (nome text, dono boolean, eu boolean)
language sql security definer set search_path = public as $$
  select m.nome, m.usuario = t.dono, m.usuario = auth.uid()
  from turma_membros m join turmas t on t.codigo = m.turma
  where m.turma = codigo_turma
    and exists (select 1 from turma_membros x where x.turma = codigo_turma and x.usuario = auth.uid())
  order by m.entrou limit 300
$$;

create or replace function public.sair_turma(codigo_turma text)
returns void language sql security definer set search_path = public as $$
  delete from turma_membros where turma = codigo_turma and usuario = auth.uid()
$$;

-- ============ IA do app: contagem diária por pessoa ============
create table if not exists public.ia_uso (
  dono uuid not null references auth.users on delete cascade,
  dia date not null default current_date,
  n int not null default 0,
  primary key (dono, dia)
);
alter table public.ia_uso enable row level security;
create or replace function public.ia_contar()
returns int language plpgsql security definer set search_path = public as $$
declare total int;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  insert into ia_uso (dono, dia, n) values (auth.uid(), current_date, 1)
    on conflict (dono, dia) do update set n = ia_uso.n + 1 returning n into total;
  return total;
end $$;

do $$ declare f text; begin
  foreach f in array array['criar_turma(text,text)', 'entrar_turma(text,text)', 'minhas_turmas()', 'membros_da_turma(text)', 'sair_turma(text)', 'ia_contar()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
