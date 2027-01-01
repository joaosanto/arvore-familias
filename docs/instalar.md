# Pôr a árvore online para a família

Precisa de uma conta no Supabase (a base de dados) e de um alojamento para a página. Para só experimentar, veja o [início](../README.md).

1. **Base de dados.** Crie um projeto novo e vazio em supabase.com. Em Authentication › Sign In, deixe ligada a confirmação do email: é ela que impede alguém de entrar com o email do dono.
2. **Configuração.** Copie `familia.example.json` para `familia.json` e preencha. A `key` é a chave **pública** (`sb_publishable_…`), nunca a secreta. `dono.email` é a conta que manda na árvore.
3. **Montar.** `node montar.mjs` confere tudo e cria `publicar/` (o site) e `instalar.sql` (a base).
4. **Instalar a base.** Cole `instalar.sql` no SQL Editor do projeto novo e corra uma vez. Se a base já tiver uma árvore, para sem mudar nada.
5. **Publicar.** Ponha a pasta `publicar/` num alojamento (na Vercel: `npx vercel link` uma vez e depois `node publicar.mjs`, que confere, monta, publica e confirma o que ficou no ar). Em Authentication › URL Configuration, escreva o endereço do site em Site URL e em Redirect URLs.
6. **Entrar.** Abra o site e crie conta com o `dono.email`. A árvore pergunta se quer começar por si ou trazer uma árvore (GEDCOM ou .json).

## Emails (opcional)
O `montar.mjs` cria `funcoes/`, já com o seu endereço e o nome da árvore. Publique `arvore-enviar` (com verificação de JWT) e `arvore-avisos` (sem), e guarde nos segredos das funções só a palavra-passe de aplicação do Gmail, em `ARVORE_GMAIL_PASS`. Para os avisos, ligue `pg_cron` e `pg_net` e corra `avisos-relogio.sql`. Nunca escreva a palavra-passe num ficheiro.

## O que se pode mudar em `familia.json`
| Campo | Para quê |
|---|---|
| `nome`, `descricao`, `site` | O que aparece no separador e nas ligações partilhadas |
| `terras` | Lugares do mapa: `["nome em minúsculas sem acentos", "Nome a mostrar", latitude, longitude]`. O mais específico primeiro. As capitais de distrito e algumas cidades já vêm incluídas, com coordenadas aproximadas |
| `terrasMoradas` | Igual, mas só para as moradas |
| `textosDasTerras` | Uma frase sobre cada terra |
| `fontes` | Arquivos consultados: `["Nome", "texto a procurar nas notas", "descrição"]`. Sem isto, os arquivos distritais saem das notas |
| `sitios` | Onde pesquisar: `["Nome", "https://…", "descrição"]` |

`familia.json` vai em parte para a página, que se lê sem entrar: não ponha lá nomes de pessoas nem factos da família.

## Mudar de versão
Volte a correr `node montar.mjs` e publique a pasta. A base não se reinstala: se houver SQL novo, corre-se só o ficheiro novo.

## Testes
Uma vez: `npm i --prefix <pasta> @electric-sql/pglite`.

- **Base de dados:** `node testes/instalacao.test.mjs <pasta>`. Os outros `testes/*.test.mjs` correm da mesma maneira.
- **Página:** `node testes/navegador.mjs` (precisa do Chrome). Abre a demonstração, importa, guarda e tenta correr texto malicioso em todos os ecrãs.
- **Nada privado no repositório:** `node testes/publico.test.mjs`. Corra-o antes de cada envio.
- **Ver com uma base de testes:** `ARVORE_NOVA=familia.example.json ARVORE_DADOS=<saída de testes/ficticia.py> node testes/servidor-pedidos.mjs <pasta>` e abrir `http://localhost:4181/?como=dono`.

No GitHub, os três primeiros correm sozinhos a cada alteração.
