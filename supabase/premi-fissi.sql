-- Aggiunta per i premi fissi: chi non è ancora iscritto deve sapere come si gioca,
-- quante cartelle può chiedere e che cosa si vince (senza i nomi di chi ha vinto).
-- Va applicata DOPO cambia-nome.sql. Le app già aperte continuano a funzionare.
create or replace function public.leggi_partita(codice text, id uuid default null, chiave text default null, da integer default -1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.partite; i public.iscrizioni;
begin
  select * into p from public.partite x where x.codice = $1;
  if not found then raise exception 'partita_non_trovata'; end if;
  if $2 is null then
    return jsonb_build_object('versione', p.versione, 'fase', p.stato ->> 'fase', 'prezzo', p.stato -> 'prezzo',
      'modo', p.stato -> 'modo', 'massimo', p.stato -> 'massimo',
      'premi', (select jsonb_agg(x - 'vincitori') from jsonb_array_elements(p.stato -> 'premi') x));
  end if;
  select * into i from public.iscrizioni x where x.id = $2 and x.codice = $1 and x.chiave = privato.impronta($3);
  if not found then raise exception 'iscrizione_non_trovata'; end if;
  if p.versione = $4 then return jsonb_build_object('versione', p.versione); end if;
  return jsonb_build_object('versione', p.versione, 'stato', p.stato,
    'tu', jsonb_build_object('id', i.id, 'nome', i.nome, 'esito', i.esito, 'richieste', i.richieste, 'cartelle', i.cartelle, 'carte', i.carte, 'chieste', i.cartelle_chieste));
end $$;
