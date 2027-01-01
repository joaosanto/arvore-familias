-- Onde viveu: campo «moradas» da pessoa (texto, uma linha por local). Fica no registo das alterações,
-- e os links que escondem os dados dos vivos nunca o recebem, nem o dos falecidos (podem ter vivido com alguém vivo).
-- APLICAR ANTES de publicar a página e antes de escrever a primeira morada. Muda só estas partes; se alguma não estiver como se espera, nada muda.
do $do$
declare r record; d text; n int;
begin
  for r in select * from (values
    ('public.arv_flat(jsonb,jsonb)', $$'loss','notes'$$, $$'loss','notes','moradas'$$, 1),
    ('public.guest_tree(text)', $$when public.arv_past(value) then value else$$, $$when public.arv_past(value) then value - 'moradas' else$$, 1),
    ('public.guest_tree(text)', $$(value - 'hora')$$, $$(value - 'hora' - 'moradas')$$, 1),
    ('public.tree_sync(text,jsonb)', $$when public.arv_past(value) then value else$$, $$when public.arv_past(value) then value - 'moradas' else$$, 1),
    ('public.tree_sync(text,jsonb)', $$(value - 'hora')$$, $$(value - 'hora' - 'moradas')$$, 1),
    ('public.person_log(text,text,integer)', $$'fields', x.fields,$$, $$'fields', case when esconde then x.fields - 'moradas' else x.fields end,$$, 1)) v(f, de, para, vezes)
  loop
    d := pg_get_functiondef(r.f::regprocedure);
    n := (length(d) - length(replace(d, r.de, ''))) / length(r.de);
    if n <> r.vezes then raise exception '% mudou: % em vez de %', r.f, n, r.vezes; end if;
    execute replace(d, r.de, r.para);
  end loop;
end $do$;
