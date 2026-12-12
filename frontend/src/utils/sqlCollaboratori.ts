export const SQL_COLLABORATORI = `-- 1. Collaboratori dello studio
create table if not exists membri (
  user_id uuid primary key references auth.users on delete cascade,
  studio_id uuid not null references auth.users on delete cascade,
  email text not null,
  nome text,
  attivo boolean not null default true,
  creato_il timestamptz not null default now()
);
alter table membri enable row level security;
drop policy if exists membri_lettura on membri;
drop policy if exists membri_modifica on membri;
drop policy if exists membri_cancella on membri;
create policy membri_lettura on membri for select using (user_id = auth.uid() or studio_id = auth.uid());
create policy membri_modifica on membri for update using (studio_id = auth.uid()) with check (studio_id = auth.uid());
create policy membri_cancella on membri for delete using (studio_id = auth.uid());

create or replace function studio_di() returns uuid language sql stable security definer set search_path = public as $$
  select coalesce((select studio_id from membri where user_id = auth.uid() and attivo), auth.uid())
$$;
create or replace function e_titolare() returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from membri where user_id = auth.uid())
$$;
create or replace function mio_ruolo() returns json language sql stable security definer set search_path = public as $$
  select json_build_object('studio_id', studio_di(), 'collaboratore', not e_titolare(),
    'attivo', coalesce((select attivo from membri where user_id = auth.uid()), true))
$$;
create or replace function aggiungi_collaboratore(p_email text, p_nome text) returns text language plpgsql security definer set search_path = public, auth as $$
declare uid uuid;
begin
  if not e_titolare() then raise exception 'Solo il titolare'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then return 'non_trovato'; end if;
  if uid = auth.uid() then return 'sei_tu'; end if;
  insert into membri (user_id, studio_id, email, nome) values (uid, auth.uid(), lower(trim(p_email)), p_nome)
  on conflict (user_id) do update set nome = excluded.nome, attivo = true where membri.studio_id = auth.uid();
  return 'ok';
end $$;

-- 2. I collaboratori lavorano sui dati dello studio
do $$
declare t text; p record;
begin
  foreach t in array array['comune_catasto','ape','varie','rubrica','fatture','preventivi','prestazioni','planner_tasks','planner_categories','fatture_non_contabilizzate','committenti_nascosti'] loop
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t and column_name = 'user_id') then
      for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
        execute format('drop policy %I on %I', p.policyname, t);
      end loop;
      execute format('alter table %I enable row level security', t);
      execute format('create policy studio_tutti on %I for all using (user_id = studio_di()) with check (user_id = studio_di())', t);
    end if;
  end loop;
  -- impostazioni e parametri: tutti leggono, solo il titolare modifica
  foreach t in array array['impostazioni','parametri_fatturazione','tipi_incarico_varie'] loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on %I', p.policyname, t);
    end loop;
    execute format('alter table %I enable row level security', t);
    execute format('create policy studio_lettura on %I for select using (user_id = studio_di())', t);
    execute format('create policy titolare_scrive on %I for all using (user_id = auth.uid() and e_titolare()) with check (user_id = auth.uid() and e_titolare())', t);
  end loop;
end $$;

-- 3. Cestino e copie: il cestino riceve da tutti, ma lo vede solo il titolare
alter table cestino alter column user_id set default studio_di();
drop policy if exists cestino_proprio on cestino;
drop policy if exists cestino_inserisci on cestino;
drop policy if exists cestino_titolare on cestino;
create policy cestino_inserisci on cestino for insert with check (user_id = studio_di());
create policy cestino_titolare on cestino for all using (user_id = auth.uid() and e_titolare()) with check (user_id = auth.uid() and e_titolare());
drop policy if exists backup_propri on backup_copie;
drop policy if exists backup_titolare on backup_copie;
create policy backup_titolare on backup_copie for all using (user_id = auth.uid() and e_titolare()) with check (user_id = auth.uid() and e_titolare());

-- 4. Registro attivit\u00e0 e sessioni, visibili solo al titolare
create table if not exists attivita_log (
  id bigserial primary key, studio_id uuid not null, user_id uuid, email text,
  azione text not null, tabella text, record_id text, descrizione text,
  creato_il timestamptz not null default now()
);
alter table attivita_log enable row level security;
drop policy if exists log_titolare on attivita_log;
create policy log_titolare on attivita_log for select using (studio_id = auth.uid() and e_titolare());
create table if not exists sessioni (
  id bigserial primary key, studio_id uuid not null, user_id uuid not null, email text, dispositivo text,
  inizio timestamptz not null default now(), ultimo_segnale timestamptz not null default now(), fine timestamptz
);
alter table sessioni enable row level security;
drop policy if exists sessioni_titolare on sessioni;
create policy sessioni_titolare on sessioni for select using (studio_id = auth.uid() and e_titolare());

create or replace function registra_attivita() returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  r := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  if auth.uid() is not null then
    insert into attivita_log (studio_id, user_id, email, azione, tabella, record_id, descrizione)
    values (studio_di(), auth.uid(), auth.jwt() ->> 'email', lower(tg_op), tg_table_name, r ->> 'id',
      left(coalesce(r ->> 'proprieta', r ->> 'committente', r ->> 'nominativo', r ->> 'description', r ->> 'numero', r ->> 'numero_fattura', ''), 120));
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
do $$
declare t text;
begin
  foreach t in array array['comune_catasto','ape','varie','rubrica','fatture','preventivi','planner_tasks'] loop
    execute format('drop trigger if exists traccia_attivita on %I', t);
    execute format('create trigger traccia_attivita after insert or update or delete on %I for each row execute function registra_attivita()', t);
  end loop;
end $$;

create or replace function apri_sessione(p_dispositivo text) returns bigint language sql security definer set search_path = public as $$
  insert into sessioni (studio_id, user_id, email, dispositivo) values (studio_di(), auth.uid(), auth.jwt() ->> 'email', p_dispositivo) returning id
$$;
create or replace function segnale_sessione(p_id bigint, p_fine boolean default false) returns void language sql security definer set search_path = public as $$
  update sessioni set ultimo_segnale = now(), fine = case when p_fine then now() else fine end where id = p_id and user_id = auth.uid()
$$;`;
