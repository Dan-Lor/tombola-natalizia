-- Aggiunta al database già creato con schema.sql: cambio del nome e delle cartelle dal telefono.
alter table public.iscrizioni add column nome_chiesto text, add column cartelle_chieste integer;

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

create or replace function public.leggi_iscritti(codice text, segreto text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privato.controlla($1, $2);
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'nome', i.nome, 'richieste', i.richieste, 'esito', i.esito, 'chiesto', i.nome_chiesto, 'chieste', i.cartelle_chieste) order by i.creata, i.id)
    from public.iscrizioni i where i.codice = $1), '[]');
end $$;

create or replace function public.leggi_partita(codice text, id uuid default null, chiave text default null, da integer default -1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.partite; i public.iscrizioni;
begin
  select * into p from public.partite x where x.codice = $1;
  if not found then raise exception 'partita_non_trovata'; end if;
  if $2 is null then
    return jsonb_build_object('versione', p.versione, 'fase', p.stato ->> 'fase', 'prezzo', p.stato -> 'prezzo');
  end if;
  select * into i from public.iscrizioni x where x.id = $2 and x.codice = $1 and x.chiave = privato.impronta($3);
  if not found then raise exception 'iscrizione_non_trovata'; end if;
  if p.versione = $4 then return jsonb_build_object('versione', p.versione); end if;
  return jsonb_build_object('versione', p.versione, 'stato', p.stato,
    'tu', jsonb_build_object('id', i.id, 'nome', i.nome, 'esito', i.esito, 'richieste', i.richieste, 'cartelle', i.cartelle, 'carte', i.carte, 'chieste', i.cartelle_chieste));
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

revoke execute on function public.cambia_nome(text, uuid, text, text) from public, authenticated;
grant execute on function public.cambia_nome(text, uuid, text, text) to anon;
revoke execute on function public.cambia_cartelle(text, uuid, text, integer), public.chiudi_richiesta(text, text, uuid, integer) from public, authenticated;
grant execute on function public.cambia_cartelle(text, uuid, text, integer), public.chiudi_richiesta(text, text, uuid, integer) to anon;
