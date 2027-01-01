-- Euro finti: budget virtuale e cartelle comprate dal telefono.
-- Va applicata DOPO premi-fissi.sql. Le app già aperte continuano a funzionare:
-- le chiamate di prima restano valide e i campi nuovi sono facoltativi.

alter table public.iscrizioni
  add column saldo     integer,                     -- euro finti disponibili, in centesimi, scritti dal cartellone
  add column compra    integer,                     -- cartelle che il telefono vuole in tutto per quel giro
  add column compra_giro integer,
  add column mossa     integer not null default 0,  -- aumenta a ogni richiesta del telefono
  add column applicata integer not null default 0;  -- ultima mossa già vista dal cartellone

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

create or replace function public.pubblica(codice text, segreto text, stato jsonb, iscritti jsonb default '[]') returns integer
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

create or replace function public.leggi_iscritti(codice text, segreto text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privato.controlla($1, $2);
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'nome', i.nome, 'richieste', i.richieste, 'esito', i.esito,
      'chiesto', i.nome_chiesto, 'chieste', i.cartelle_chieste, 'compra', i.compra, 'giro', i.compra_giro, 'mossa', i.mossa) order by i.creata, i.id)
    from public.iscrizioni i where i.codice = $1), '[]');
end $$;

create or replace function public.leggi_partita(codice text, id uuid default null, chiave text default null, da integer default -1) returns jsonb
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

revoke execute on function public.compra(text, uuid, text, integer, integer) from public, authenticated;
grant execute on function public.compra(text, uuid, text, integer, integer) to anon;
