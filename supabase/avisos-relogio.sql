-- Relógio dos avisos (só na base verdadeira: precisa de pg_cron e pg_net). Só chama a função quando há novidades.
select cron.schedule('arvore-avisos', '*/5 * * * *', $$
  select net.http_post(url := '__SUPABASE_URL__/functions/v1/arvore-avisos', body := '{}'::jsonb, timeout_milliseconds := 20000,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-arvore', (select token from public.notice_state where id = 1)))
  where public.arv_news() is not null $$);
