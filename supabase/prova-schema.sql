\set ON_ERROR_STOP 1
set role anon;
select public.crea_partita() as r \gset
select :'r'::jsonb->>'codice' as c, :'r'::jsonb->>'segreto' as s \gset
\echo codice :c
select public.iscriviti(:'c', '  Zia   Pina ', 3) as i \gset
select :'i'::jsonb->>'id' as id, :'i'::jsonb->>'chiave' as k \gset
select public.leggi_iscritti(:'c', :'s');
select public.leggi_partita(:'c');
select public.pubblica(:'c', :'s', '{"fase":"gioco","estratti":[5]}', jsonb_build_array(jsonb_build_object('id', :'id', 'esito','accettata','nome','Zia Pina','cartelle',2,'carte','[[1]]'::jsonb)));
select public.leggi_partita(codice=>:'c', id=>:'id', chiave=>:'k', da=>0);
select public.leggi_partita(:'c', :'id', :'k', 1);
select public.qr_personale(:'c', :'s', 'x', :'id') as q \gset
\set ON_ERROR_STOP 0
\echo --- attesi solo errori:
select public.leggi_partita(:'c', :'id', :'k');
select public.pubblica(:'c', 'no', '{}');
select public.leggi_iscritti(:'c', null);
select public.iscriviti(:'c', ' ', 1);
select public.iscriviti(:'c', 'a', 99);
select public.iscriviti('ZZZ', 'a', 1);
select * from public.partite;
select privato.casuale();
reset role;
select topic,event,count(*) from realtime.messaggi group by 1,2;
update partite set aggiornata = now()-interval '8 days';
set role anon; select public.crea_partita() is not null; reset role;
select count(*) as partite, (select count(*) from iscrizioni) as iscrizioni from partite;
