-- Hora do nascimento: campo «hora» da pessoa ("14:30"). Entra nos pedidos e no registo das alterações,
-- e os links que escondem os dados dos vivos não a recebem. Muda só estas partes das funções que já existem; se alguma não estiver como se espera, nada muda.
do $do$
declare r record; d text; n int;
begin
  for r in select * from (values
    ('public.arv_flat(jsonb,jsonb)', $$'birth.place','death.date'$$, $$'birth.place','hora','death.date'$$, 1),
    ('public.arv_add(text,text,jsonb,text,text,text,text,text,boolean)', $$'birth.place','death.date'$$, $$'birth.place','hora','death.date'$$, 2),
    ('public.arv_add(text,text,jsonb,text,text,text,text,text,boolean)', $$elsif k = 'dead' then v := 'sim';$$, $$elsif k = 'dead' then v := 'sim';
    elsif k = 'hora' then if v !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Escreva a hora assim: 14:30.'; end if;$$, 1),
    ('public.guest_tree(text)', $$value || jsonb_build_object('notes', '')$$, $$(value - 'hora') || jsonb_build_object('notes', '')$$, 1),
    ('public.tree_sync(text,jsonb)', $$value || jsonb_build_object('notes', '')$$, $$(value - 'hora') || jsonb_build_object('notes', '')$$, 1)) v(f, de, para, vezes)
  loop
    d := pg_get_functiondef(r.f::regprocedure);
    n := (length(d) - length(replace(d, r.de, ''))) / length(r.de);
    if n <> r.vezes then raise exception '% mudou: % em vez de %', r.f, n, r.vezes; end if;
    execute replace(d, r.de, r.para);
  end loop;
end $do$;
