-- Tombola, Fase 2. Migrazione unica per il progetto Supabase "tombola".
-- I telefoni e il cartellone usano solo le funzioni qui sotto, mai le tabelle.
-- Chi conduce è riconosciuto dal "segreto", ogni telefono dalla sua "chiave":
-- nel database restano solo le impronte sha256. Nessun accesso con account.

create table public.partite (
  codice     text primary key,
  segreto    bytea not null,
  stato      jsonb not null default '{}',
  versione   integer not null default 0,
  creata     timestamptz not null default now(),
  aggiornata timestamptz not null default now()
);

create table public.iscrizioni (
  id        uuid primary key default gen_random_uuid(),
  codice    text not null references public.partite on delete cascade,
  chiave    bytea not null,
  nome      text not null,
  nome_chiesto text,                         -- nome nuovo chiesto dal telefono
  cartelle_chieste integer,                  -- cambio di cartelle da confermare
  richieste integer not null,
  esito     text not null default 'attesa' check (esito in ('attesa', 'accettata', 'rifiutata')),
  cartelle  integer not null default 0,      -- quante ne ha confermate chi conduce
  carte     jsonb not null default '[]',     -- le cartelle vere, scritte a inizio partita
  saldo     integer,                         -- euro finti disponibili, scritti dal cartellone
  compra    integer,                         -- cartelle che il telefono vuole per quel giro
  compra_giro integer,
  mossa     integer not null default 0,      -- aumenta a ogni acquisto chiesto dal telefono
  applicata integer not null default 0,      -- ultima mossa vista dal cartellone
  creata    timestamptz not null default now()
);
create index on public.iscrizioni (codice);

alter table public.partite enable row level security;
alter table public.iscrizioni enable row level security;
revoke all on public.partite, public.iscrizioni from public, anon, authenticated;

create schema if not exists privato;
revoke all on schema privato from public, anon, authenticated;

create function privato.impronta(t text) returns bytea
language sql immutable set search_path = '' as $$ select pg_catalog.sha256(pg_catalog.convert_to(coalesce(t, ''), 'UTF8')) $$;

create function privato.casuale() returns text
language sql volatile set search_path = '' as $$ select pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '') $$;

-- Il messaggio non contiene dati: dice solo "rileggi". Così chi ascolta o
-- disturba il canale non può né sapere né falsificare niente.
create function privato.avvisa(c text, evento text) returns void
language sql volatile set search_path = '' as $$ select realtime.send('{}'::jsonb, evento, 'tombola:' || c, false) $$;

create function privato.controlla(c text, s text) returns void
language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from public.partite p where p.codice = c and p.segreto = privato.impronta(s)) then
    raise exception 'partita_non_trovata';
  end if;
end $$;

create function privato.nome_pulito(n text) returns text
language plpgsql immutable set search_path = '' as $$
declare r text := btrim(regexp_replace(coalesce(n, ''), '\s+', ' ', 'g'));
begin
  if r = '' or char_length(r) > 24 then raise exception 'nome_non_valido'; end if;
  return r;
end $$;

-- ---------- chi conduce ----------

create function public.crea_partita() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  alfabeto constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; -- 32 segni, senza 0 O 1 I
  c text; s text := privato.casuale(); b bytea;
begin
  delete from public.partite where aggiornata < now() - interval '7 days';
  if (select count(*) from public.partite where creata > now() - interval '1 hour') >= 100 then
    raise exception 'troppe_partite';
  end if;
  loop
    b := privato.impronta(privato.casuale());
    c := '';
    for i in 0..5 loop c := c || substr(alfabeto, get_byte(b, i) % 32 + 1, 1); end loop;
    begin
      insert into public.partite (codice, segreto) values (c, privato.impronta(s));
      return jsonb_build_object('codice', c, 'segreto', s);
    exception when unique_violation then null;
    end;
  end loop;
end $$;

-- Fotografia completa della partita. "iscritti" riporta esito e cartelle di ogni telefono:
-- [{ id, esito, nome, cartelle, carte }]. Gli id che mancano non cambiano.
create function public.pubblica(codice text, segreto text, stato jsonb, iscritti jsonb default '[]') returns integer
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  perform privato.controlla($1, $2);
  if $3 is null or pg_column_size($3) > 65536 or pg_column_size($4) > 262144 then raise exception 'dati_troppo_grandi'; end if;
  update public.iscrizioni i
     set esito = x.esito, nome = privato.nome_pulito(x.nome), cartelle = x.cartelle, carte = coalesce(x.carte, '[]'),
         saldo = x.saldo, applicata = coalesce(x.applicata, i.applicata)
    from jsonb_to_recordset($4) as x(id uuid, esito text, nome text, cartelle integer, carte jsonb, saldo integer, applicata integer)
   where i.id = x.id and i.codice = $1;
  update public.partite p set stato = $3, versione = p.versione + 1, aggiornata = now()
   where p.codice = $1 returning p.versione into v;
  perform privato.avvisa($1, 'stato');
  return v;
end $$;

create function public.leggi_iscritti(codice text, segreto text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privato.controlla($1, $2);
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'nome', i.nome, 'richieste', i.richieste, 'esito', i.esito,
      'chiesto', i.nome_chiesto, 'chieste', i.cartelle_chieste, 'compra', i.compra, 'giro', i.compra_giro, 'mossa', i.mossa) order by i.creata, i.id)
    from public.iscrizioni i where i.codice = $1), '[]');
end $$;

-- QR personale: senza id crea un giocatore già accettato (chi non ha fatto la scansione),
-- con l'id dà una chiave nuova a un giocatore che ha cambiato o perso il telefono.
create function public.qr_personale(codice text, segreto text, nome text, id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text := privato.casuale(); r uuid;
begin
  perform privato.controlla($1, $2);
  if $4 is null then
    if (select count(*) from public.iscrizioni i where i.codice = $1) >= 150 then raise exception 'partita_piena'; end if;
    insert into public.iscrizioni (codice, chiave, nome, richieste, esito, cartelle)
    values ($1, privato.impronta(k), privato.nome_pulito($3), 1, 'accettata', 1) returning iscrizioni.id into r;
  else
    update public.iscrizioni i set chiave = privato.impronta(k) where i.id = $4 and i.codice = $1 returning i.id into r;
    if r is null then raise exception 'iscrizione_non_trovata'; end if;
  end if;
  return jsonb_build_object('id', r, 'chiave', k);
end $$;

-- ---------- telefoni ----------

create function public.iscriviti(codice text, nome text, cartelle integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text := privato.casuale(); r uuid;
begin
  perform 1 from public.partite p where p.codice = $1 for update; -- in fila, così il limite vale davvero
  if not found then raise exception 'partita_non_trovata'; end if;
  if $3 is null or $3 not between 1 and 12 then raise exception 'cartelle_non_valide'; end if;
  if (select count(*) from public.iscrizioni i where i.codice = $1) >= 150 then raise exception 'partita_piena'; end if;
  insert into public.iscrizioni (codice, chiave, nome, richieste)
  values ($1, privato.impronta(k), privato.nome_pulito($2), $3) returning iscrizioni.id into r;
  perform privato.avvisa($1, 'iscritti');
  return jsonb_build_object('id', r, 'chiave', k);
end $$;

-- Senza id e chiave dice solo se la partita esiste. "da" = ultima versione vista:
-- se non è cambiato niente torna solo il numero di versione.
create function public.leggi_partita(codice text, id uuid default null, chiave text default null, da integer default -1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.partite; i public.iscrizioni;
begin
  select * into p from public.partite x where x.codice = $1;
  if not found then raise exception 'partita_non_trovata'; end if;
  if $2 is null then
    return jsonb_build_object('versione', p.versione, 'fase', p.stato ->> 'fase', 'prezzo', p.stato -> 'prezzo',
      'modo', p.stato -> 'modo', 'massimo', p.stato -> 'massimo', 'budget', p.stato -> 'budget',
      'premi', (select jsonb_agg(x - 'vincitori') from jsonb_array_elements(p.stato -> 'premi') x));
  end if;
  select * into i from public.iscrizioni x where x.id = $2 and x.codice = $1 and x.chiave = privato.impronta($3);
  if not found then raise exception 'iscrizione_non_trovata'; end if;
  if p.versione = $4 then return jsonb_build_object('versione', p.versione); end if;
  return jsonb_build_object('versione', p.versione, 'stato', p.stato,
    'tu', jsonb_build_object('id', i.id, 'nome', i.nome, 'esito', i.esito, 'richieste', i.richieste, 'cartelle', i.cartelle, 'carte', i.carte, 'chieste', i.cartelle_chieste,
      'saldo', i.saldo, 'mossa', i.mossa, 'applicata', i.applicata));
end $$;

-- Il telefono chiede un nome nuovo. In attesa vale subito; dopo, lo applica il cartellone
-- (che evita i doppioni) e lo ripubblica.
create function public.cambia_nome(codice text, id uuid, chiave text, nome text) returns void
language plpgsql security definer set search_path = '' as $$
declare n text := privato.nome_pulito($4);
begin
  update public.iscrizioni i
     set nome_chiesto = n, nome = case when i.esito = 'attesa' then n else i.nome end
   where i.id = $2 and i.codice = $1 and i.chiave = privato.impronta($3) and i.esito <> 'rifiutata';
  if not found then raise exception 'iscrizione_non_trovata'; end if;
  perform privato.avvisa($1, 'iscritti');
end $$;

-- Il telefono chiede un altro numero di cartelle, solo prima che si estragga. Chi è in attesa
-- cambia la sua richiesta; chi è già dentro aspetta che chi conduce confermi.
create function public.cambia_cartelle(codice text, id uuid, chiave text, cartelle integer) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.iscrizioni;
begin
  if $4 is null or $4 not between 1 and 12 then raise exception 'cartelle_non_valide'; end if;
  select * into i from public.iscrizioni x
   where x.id = $2 and x.codice = $1 and x.chiave = privato.impronta($3) and x.esito <> 'rifiutata' for update;
  if not found then raise exception 'iscrizione_non_trovata'; end if;
  if i.esito = 'attesa' then
    update public.iscrizioni x set richieste = $4 where x.id = i.id;
  else
    if not exists (select 1 from public.partite p where p.codice = $1 and p.stato ->> 'fase' = 'preparazione'
        and coalesce(jsonb_array_length(p.stato -> 'estratti'), 0) = 0) then
      raise exception 'partita_iniziata';
    end if;
    update public.iscrizioni x set cartelle_chieste = nullif($4, x.cartelle) where x.id = i.id;
  end if;
  perform privato.avvisa($1, 'iscritti');
end $$;

-- Chi conduce ha risposto, sì o no: la richiesta si chiude. La versione sale,
-- così il telefono rilegge anche se il resto non è cambiato.
create function public.chiudi_richiesta(codice text, segreto text, id uuid, cartelle integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privato.controlla($1, $2);
  update public.iscrizioni i set cartelle_chieste = null where i.id = $3 and i.codice = $1 and i.cartelle_chieste = $4;
  if found then
    update public.partite p set versione = p.versione + 1 where p.codice = $1;
    perform privato.avvisa($1, 'stato');
  end if;
end $$;

-- Il telefono chiede le cartelle del giro (0 = questa la salto). Il conto lo fa il cartellone.
create function public.compra(codice text, id uuid, chiave text, cartelle integer, giro integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare m integer;
begin
  if $4 is null or $4 not between 0 and 12 or $5 is null then raise exception 'cartelle_non_valide'; end if;
  update public.iscrizioni i set compra = $4, compra_giro = $5, mossa = i.mossa + 1
   where i.id = $2 and i.codice = $1 and i.chiave = privato.impronta($3) and i.esito = 'accettata' returning i.mossa into m;
  if not found then raise exception 'iscrizione_non_trovata'; end if;
  perform privato.avvisa($1, 'iscritti');
  return m;
end $$;

-- ---------- battito, per non far andare in pausa il progetto gratuito ----------

-- Una riga sola, leggibile da tutti e senza dati: il controllo periodico deve leggere
-- e scrivere tabelle vere, perché una funzione che non tocca tabelle può non contare come attività.
create table public.battito (
  id     integer primary key default 1 check (id = 1),
  quando timestamptz not null default now()
);
insert into public.battito default values;
alter table public.battito enable row level security;
revoke all on public.battito from public, anon, authenticated;
grant select on public.battito to anon;
create policy "chiunque legge" on public.battito for select to anon using (true);

create function public.batti() returns timestamptz
language plpgsql volatile security definer set search_path = '' as $$
declare t timestamptz;
begin
  delete from public.partite where aggiornata < now() - interval '7 days';
  update public.battito set quando = now() where id = 1 returning quando into t;
  return t;
end $$;

-- ---------- permessi ----------

revoke execute on all functions in schema privato from public, anon, authenticated;
revoke execute on function public.crea_partita(), public.pubblica(text, text, jsonb, jsonb), public.leggi_iscritti(text, text),
  public.qr_personale(text, text, text, uuid), public.iscriviti(text, text, integer), public.leggi_partita(text, uuid, text, integer), public.batti(),
  public.cambia_nome(text, uuid, text, text),
  public.cambia_cartelle(text, uuid, text, integer), public.chiudi_richiesta(text, text, uuid, integer),
  public.compra(text, uuid, text, integer, integer) from public, authenticated;
grant execute on function public.crea_partita(), public.pubblica(text, text, jsonb, jsonb), public.leggi_iscritti(text, text),
  public.qr_personale(text, text, text, uuid), public.iscriviti(text, text, integer), public.leggi_partita(text, uuid, text, integer), public.batti(),
  public.cambia_nome(text, uuid, text, text),
  public.cambia_cartelle(text, uuid, text, integer), public.chiudi_richiesta(text, text, uuid, integer),
  public.compra(text, uuid, text, integer, integer) to anon;
