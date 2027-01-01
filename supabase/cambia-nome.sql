-- Aggiunta al database già creato con schema.sql: cambio del nome dal telefono.
alter table public.iscrizioni add column nome_chiesto text;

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
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'nome', i.nome, 'richieste', i.richieste, 'esito', i.esito, 'chiesto', i.nome_chiesto) order by i.creata, i.id)
    from public.iscrizioni i where i.codice = $1), '[]');
end $$;

revoke execute on function public.cambia_nome(text, uuid, text, text) from public, authenticated;
grant execute on function public.cambia_nome(text, uuid, text, text) to anon;
