-- Pedidos por link com mais tempo (29-12-2026). Corre depois de poupar.sql, email-pedidos.sql e mais-leve.sql.
-- Quem entra por link tem 3 segundos por pedido; juntar uma pessoa demora entre 1 e 4 na base verdadeira e, passado o limite, tudo é desfeito.
-- Só muda o limite destas duas funções (a API lê-o antes de as chamar). Os outros pedidos continuam com 3 segundos.
alter function public.guest_request(text,text,text,text,jsonb,text,text) set statement_timeout = '15s';
alter function public.tree_sync(text,jsonb) set statement_timeout = '15s';
notify pgrst, 'reload schema';
