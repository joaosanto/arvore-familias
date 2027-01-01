# Árvore para qualquer família

Código comum a todas as famílias: `index.html`, sem compilação. Responder em português europeu, linguagem simples.

- O que é de uma família vive em `familia.json` (fora do git) e entra com `montar.mjs`. **Nunca** escrever no código nomes, emails, endereços, terras ou chaves de uma família.
- **Um só projeto, um só trabalho.** O site de cada família é este código mais o `familia.json` dela. Nunca corrigir uma cópia à parte: muda-se aqui, envia-se para o GitHub e publica-se com `node publicar.mjs` (`--ensaio` para experimentar), que recusa o que não esteja no GitHub. O que é só de uma família (música, por exemplo) vai em `extras/`, fora do git.
- **Nunca enviar dados pessoais para o GitHub**: nem em ficheiros, nem em imagens, nem em mensagens ou autores de commits (usar o email `@users.noreply.github.com`).
- Instalação da base: `montar.mjs` junta os SQL pela `ORDEM`. Um SQL novo entra no fim da lista e em `testes/instalacao.test.mjs`. Nunca correr `instalar.sql` numa base com dados.
- Dados reais só em `testes/dados/` (fora do git). Exemplos sempre inventados.
- Antes de cada commit: `node testes/publico.test.mjs` (nada privado) e `node testes/navegador.mjs` (a página). Um `<!--` ou um fecho de script escrito no código parte a página inteira.
- Sem base, a página é um só ficheiro: as bibliotecas vão em blocos `bib-…` (`bibDentro`, `juntaBibs`, `montar.mjs`). Uma biblioteca nova entra em `BIBS`, nos dois sítios.
- Demonstração pública: https://joaosanto.github.io/arvore-familias/ (família inventada). Sai sozinha a cada envio para `main`, depois dos testes (`.github/workflows/testes.yml`); nunca leva dados de uma família.
- Apresentação: `README.md`; guias em `docs/`; família inventada em `exemplos/` (`node exemplos/fazer-exemplo.mjs`).
- Pesquisa de antepassados: [PESQUISA.md](PESQUISA.md).
- As notas abaixo explicam porque o código é como é. As datas são de quando cada parte foi feita.

## Pedidos por link
- Base: `supabase/pedidos.sql`. Tabelas `change_requests` e `tree_settings`; papel `approver`; colunas novas em `guest_links` e `members`.
- Ninguém escreve diretamente em `change_requests`: só pelas funções `guest_request`, `member_request` e `decide_request`. A regra automática (`tree_settings.auto_accept`) começa desligada.
- Links de convidado escondem, no servidor, a data completa e as notas de quem não está dado como falecido.
- Testes: `node testes/base.test.mjs <pasta>` e `node testes/servidor-pedidos.mjs <pasta>` (porta 4181), em que `<pasta>` tem `npm i @electric-sql/pglite`. Correm numa base temporária em memória.

## Árvore com milhares de pessoas
- Nunca desenhar tudo. Abre a família próxima da pessoa central (`PERTO`), o resto fica em botões «+N», com um máximo à vista (`TETO`). Árvores até `TUDO` pessoas abrem inteiras. Quem decide é `aVista()`.
- Cálculos que passam por muita gente vão dentro de `comMemo(...)`: faz um índice de filhos e guarda parentescos só durante esse cálculo, por isso não fica desatualizado.
- Início e lista Pessoas só se desenham quando estão à vista (`verPane`). Não voltar a chamá-los em cada `render()`.
- Escolher uma pessoa: usar `campoPessoa` e `procurar`, nunca um `<select>` com toda a gente.
- Noutra cópia do projeto: `ARVORE_DADOS=<arvore.json original>` e `ARVORE_PORTA=<porta>` antes de `testes/servidor.py`. Prova rápida: `testes/verificar-arvore.js`.

## Contas, convites e atividade
- Base: `supabase/acessos.sql`. Tabelas `access_requests` (contas por autorizar) e `activity` (registo, só o administrador lê, guarda um ano); `members.person_id` liga a conta à pessoa da árvore e não dá nenhuma permissão.
- Na app, ninguém escreve diretamente em `activity` nem em `access_requests`: só `log_activity`, `ask_access`, `decide_access` e os gatilhos da árvore, das fotografias e dos pedidos. Um erro no registo nunca impede uma gravação.
- O email de um familiar fica só em `members`; nunca o pôr na ficha, nos dados da árvore, em endereços ou em cópias.
- Convites e respostas a pedidos: ver «Emails pelo Gmail». `/?nova` abre logo «Criar conta».
- As descargas ficam registadas em `download()`, pelo nome do ficheiro (`familia-…`). Não apanha capturas de ecrã nem «guardar página».
- Testes: `node testes/acessos.test.mjs <pasta>`; no browser, `testes/servidor-pedidos.mjs` com `/?como=novo&nome=Ana+Silva`.

## Aspeto e datas da família
- Abre sempre em escuro (`data-theme="dark"` no `<html>`). Quem preferir claro escolhe em Dados › Aspeto; fica só nesse aparelho (`arvore-tema`). As cópias descarregadas abrem em escuro.
- Datas: `datas()` (nascimentos, falecimentos e casamentos sem estado «divorciados», «companheiros» ou «noivos»), só da família de quem está a ver (`minhaFamilia()`): parentes de sangue e os pares deles, mais sogros e cunhados. A família do par de um parente fica de fora. Vivos: todos. Falecidos: diretos até aos trisavós e descendentes dos bisavós; perdas à nascença nunca.
- Links que escondem os vivos só mostram datas de falecidos. Não contornar no browser: quem decide é `guest_tree`, na base.
- Avisos: `calendario()` cria um `.ics` no próprio aparelho (repete todos os anos, alerta às 9h). Não passa pelo servidor, não se atualiza sozinho e não fica na atividade.
- Datas especiais: `marco()`. Vivos: 1, 18, 75, de 10 em 10 e acima de 100; casamentos de 10 em 10 e prata, ouro, diamante. Falecimentos de 25 em 25; nascimentos e casamentos de falecidos de 50 em 50.
- Aceitar tudo (28-12-2026): `supabase/aceitar-tudo.sql`, `tree_settings.auto_all`. Testes: `node testes/aceitar-tudo.test.mjs <pasta com pglite>`.
- Email nos pedidos por link: `supabase/email-pedidos.sql`, `change_requests.contact_email`; obrigatório no formulário, salvo «Não tenho email». Aplicar o SQL antes de publicar a página.
- Registo das alterações: `supabase/registo.sql`, tabela `change_log` (campo: [antes, depois]), preenchida por gatilhos na árvore e nas fotografias; só administradores, um ano. `arv_apply` diz ao registo qual é o pedido (`arvore.pedido`). Na página: `renderLog()`, em «Dados». Testes: `testes/registo.test.mjs`.
- Repor uma alteração: `supabase/repor.sql`, `revert_change(id)`, só o dono (`tree_owner`, `can_revert()`), nem outros administradores; volta atrás na gravação inteira e recusa se algo já mudou depois. Na página: `reporAlt()`.
- Avisos por email: `supabase/avisos.sql` (o que falta avisar), `supabase/avisos-relogio.sql` (de 5 em 5 minutos, só na base verdadeira) e a função `supabase/functions/arvore-avisos` (sem verificação de JWT: confirma ela própria a chave da base). A palavra-passe do Gmail é o segredo `ARVORE_GMAIL_PASS`, guardado só no Supabase. Testes: `testes/repor.test.mjs`.
- Ordem na base: `registo.sql`, `repor.sql`, `avisos.sql`, função, `avisos-relogio.sql`; só depois a página.
- Poupar tráfego (o plano grátis do Supabase dá 5 GB por mês): `supabase/poupar.sql`. `tree_sync` devolve só os grupos de pessoas que mudaram em relação à cópia guardada no aparelho (IndexedDB `arvore-familia-copia`, apagada ao sair ou quando o link deixa de valer). Quem só vê recebe cada fotografia quando ela aparece no ecrã (`tree_photos`); até lá `p.photo` é uma marca (`FT`, `semFt()`), que nunca pode ser gravada. Antes de exportar chama-se `todasFotos()`. Quem edita recebe todas. Testes: `testes/poupar.test.mjs`.
- O gatilho `arv_log_fields` (em `repor.sql`) só pode passar a `arv_flat` os nomes de que precisa, nunca a árvore toda: com a árvore toda, cada pessoa alterada custava centenas de milissegundos e os pedidos dos convidados (limite de 3 s) falhavam. Teste de lotes: `testes/lote.test.mjs`. Numa base grátis com muitas pessoas, nada de medições pesadas.
- `supabase/mais-leve.sql` (29-12): versão mais rápida de `arv_clean`, `arv_apply` e `arv_log_fields`, com os mesmos resultados (`testes/mais-leve.test.mjs` compara com a antiga). Corre depois de `repor.sql` e `poupar.sql`.
- Cópia em HTML (`currentHtml`): os dados vão no bloco `seed` com «<» escrito como `\u003c`, para um fecho de script numa nota não correr código na cópia. Nunca escrever esse fecho dentro do script da página, nem em comentários: parte a página.
- Árvore com duas maneiras de ver (29-12): `MODO` «a» = uma família de cada vez (`renderFam`, no `#famEl`), «b» = a árvore inteira de sempre. Fica em `localStorage` («arvore-modo»), só neste aparelho; sem escolha, «a» abaixo de 700 px e «b» acima. A barra `#onde` («Está a ver…», «Voltar a mim», o seletor) serve as duas. Início ganhou «A minha família» (`minhaGente`, por lado do pai e da mãe) e a ficha ganhou Tios e Primos. Classes novas com prefixo `f`/`fs-` para não chocar com `.ab`, `.sp`, `.casal` do desenho antigo.

## Livro de memórias e fotografias ao centro
- Base: `supabase/enquadramento.sql`, . Só acrescenta a tabela `photo_frames` e as funções `photo_frames_get` e `photo_frame_save`; não mexe na árvore, nas fotografias nem no registo. Sem ela, a página funciona e avisa que não consegue guardar.
- Enquadramento: `ENQ[id]={h,x,y,z,r}` (marca da fotografia, centro, ampliação, forma). Nunca altera a fotografia; se a fotografia mudar, deixa de valer. A conta existe duas vezes, no CSS (`.av img.enq`) e em `enqCaixa()`: mudar sempre as duas.
- `rostos.js` só diz onde há caras, no próprio aparelho; nunca reconhece pessoas nem envia nada. Em grupos escolhe quem revê. Classificador do OpenCV, vindo do pacote `tracking` (BSD); manter o aviso da licença.
- Livro (`abreLivro`, `livroHtml`): só mostra o que está na base. `lerNotas()` separa notas, «Contado na família», «Por confirmar», registos e árvores da internet, por palavras: pode errar e não prova nada. «Com registo» exige uma fonte da própria pessoa, desse facto e com o ano certo. Não mostra nomes de pastas nem os recados «Ficha repetida» e «Corrigido a».
- O livro é uma página da árvore. O PDF é opcional e feito pelo próprio aparelho no botão de imprimir: não se guarda nem se gera nada no servidor.
- Vivos no livro: só o ano, sem notas, salvo escolha de quem abre; quem entra com os vivos escondidos não tem essa escolha.
- Testes: `node testes/enquadramento.test.mjs <pasta com pglite>`. Família inventada com retratos desenhados: `testes/ficticia.py` (precisa de Pillow), para usar em `ARVORE_DADOS`. `ARVORE_SEM_ENQ=1` simula a base sem a migração.

## Ligações com os antepassados
- `abreLigacoes(id)`, botão «Ligações» na ficha: dias e idades que se repetem, vidas lado a lado, factos para constelações, signos, números e Human Design. Não grava nada e não mexe na base. A hora de nascimento fica só em memória (`LGH`), nunca na árvore.
- Só conta datas completas e sem «cerca de». Onde faltam, diz «dados insuficientes». Diz sempre quantas coincidências se esperam só por acaso: não tirar.
- Factos com uma pergunta, nunca conclusões sobre a pessoa. Astrologia, numerologia e Human Design aparecem como maneiras simbólicas, sem base científica.
- Vivos: só a própria pessoa (`S.me`); os outros só com a caixa «com o acordo delas». Quem entra com os vivos escondidos não tem a caixa.
- `ceu.js`: Astronomy Engine 2.1.19 (MIT, manter a licença) e, no fim, o código da árvore. Carregado só nesta página. Dos antepassados só se sabe o dia, por isso nunca dar tipo, perfil ou autoridade. Teste: `node testes/ceu.test.mjs`.

## Pedidos por link que falhavam
- `supabase/mais-tempo.sql`: 15 s só para `guest_request` e `tree_sync` (os convidados têm 3 s; juntar uma pessoa chega a passar disso e a base desfaz tudo). A API lê o limite da própria função. Corre em último.
- Página: `57014` repete uma vez e depois explica, sem perder o que se escreveu; o convidado vê logo a pessoa nova (`puxaConvidado`); «+ filho(a)», «+ pai»… na ficha de quem só pode pedir (`.chip.pede`, `data-rel`).
- `ARVORE_AUTO=1` no servidor de testes aceita logo os pedidos de confiança, como na base verdadeira.

## Gravar só o que mudou
- Cada alteração enviava a árvore inteira (7,9 MB). Com duas pessoas a editar, gravar levava 10 a 40 s, falhava e repetia.
- `supabase/gravar-so-o-que-mudou.sql`: `save_changes(p_set, p_was, p_old_rev)`, com as permissões de quem chama. Se outra pessoa gravou fichas diferentes, junta; se mexeram na mesma, devolve -1 e a página avisa.
- Página: `gravaMudancas` compara com `lastTree`; a árvore inteira (`save_tree`) só em importações com mais de 500 mudanças ou se a base não tiver a função. As repetições vão espaçando até 2 minutos. `pullOnline(false,true)` não tapa o que se escreveu entretanto.
- Teste: `testes/gravar.test.mjs`.

## Quem está na árvore, fotografias e emails
- `supabase/quem-esta.sql`: `estou_ca` (um sinal por minuto, só com a página à vista). Com conta veem-se todos os nomes; por link, só os de quem edita, o próprio e o número dos outros. Nunca devolver emails nem usar canais abertos do Realtime.
- Ao publicar: `update site_aviso set publica_ate = now() + interval '10 minutes'`, esperar 2 minutos, publicar, e depois `update site_aviso set publica_ate = null, versao = '<commit>'`. As páginas abertas mostram o aviso e o botão «Recarregar».
- Fotografias: «Escolher a parte que se vê» na fotografia grande, na ficha e depois de pôr uma nova. Quem entra por link de confiança grava com `guest_photo_frame`. A fotografia nunca muda.
- Emails pelo Gmail: `supabase/enviar-email.sql` e a função `supabase/functions/arvore-enviar` (com verificação de JWT). Só o dono envia, só para emails que a base conhece, até 60 por dia. Usa o segredo dos avisos. Nada sai sem alguém carregar em «Enviar email».
- Ordem: os dois SQL, a função, e só depois a página. Testes: `testes/quem-esta.test.mjs`, `testes/email.test.mjs`.

## Nada se perde
- O que ainda não chegou à base fica no aparelho (IndexedDB `arvore-familia-copia`, chave `pend:<conta>:<janela>`, 0,15 s depois de mudar) e volta a seguir ao reabrir, quando a rede volta ou ao fechar. Só se apaga quando a base confirma.
- Duas pessoas na mesma ficha: `junta3` junta campo a campo. Só o mesmo campo mudado de maneira diferente fica por decidir («Duas pessoas mudaram o mesmo», chave `choque:<conta>`), e espera até alguém escolher.
- Formulários a meio (`#ef` e `#rf`): rascunho em localStorage durante 14 dias, com «Continuar» ao reabrir. «Sair» apaga tudo isto do aparelho e avisa antes.
- Por resolver: um pedido por link cuja resposta se perca pelo caminho pode ser enviado duas vezes.

## Fichas parecidas
- `p.tb=[[id da outra, 1 provável | 2 por esclarecer, porquê, "s" se alguém disse que é a mesma]]`, guardado numa só das duas fichas. Só pessoas falecidas. Não precisa de alterações na base e não aparece no registo das alterações.

## Alterações por ficha, hora do nascimento e ecrã inteiro
- Alterações na ficha de cada pessoa (`plBox`, `plLiga`, `plLer`): no fundo da ficha, fechadas, lidas só ao abrir com `person_log(link, pessoa, quantas)` (`supabase/alteracoes-da-ficha.sql`). Vê quem pode ver a árvore, por conta ou link, sem emails; links que escondem os vivos só veem as de falecidos. `clRow(a, true)` é a linha sem nome nem «Repor».
- Hora do nascimento: `p.hora` ("14:30"), fora de `p.birth` para as páginas antigas não a apagarem ao gravar. `horaDe(p)` lê-a. Entra nos pedidos, no registo e no mapa das ligações; `guest_tree` e `tree_sync` tiram-na aos vivos nos links que os escondem (`supabase/hora-do-nascimento.sql`). No GEDCOM sai como nota do nascimento; a importação não a lê.
- **Ecrã inteiro da árvore** (29-12): botão em `#onde` (`entraCheio/saiCheio/cheioMuda`, classe `body.cheio`). Tira cabeçalho, separadores e filtros; o centro da vista mantém-se ao entrar, sair e rodar. Sai com o botão, Esc ou voltar do telemóvel, e recua no histórico **uma só vez** (`cheioVolta`). No iPhone as barras do Safari ficam: o navegador não deixa escondê-las.

## Ligar a quem já está na árvore
- `openLiga(id, father|mother|spouse|child, quem)`: procurar primeiro, criar só se não existir (`criaRel`). Usado por «+ pai/mãe/cônjuge/filho» da ficha, «+ pai/+ mãe» do cartão e da Roda. Na confirmação, propõe ligar também os irmãos com a mesma falta (`lgIguais`).
- `lgProvaveis(p, k)`: o pai ou a mãe dos irmãos e, a seguir, o par de quem já lá está. `lgSug` mostra-o na ficha com «Ligar»; nada se liga sozinho.
- `ljPeso` ordena a procura: prováveis primeiro, no fim quem não pode ser pelas datas. No «Editar», pai, mãe e cônjuge são `campoPessoa` com um campo escondido (`name=father|mother|spouse`); depois de mudar o valor por código, chamar `f.refresca()`.

## Linhas da árvore e corrigir pelo link
- `allTree`: casal com alguém pelo meio desce de baixo do cartão da pessoa mais à direita (`longe`, `famX`). Cada família tem a sua altura (`filas`), escolhida para não se sobrepor e cruzar pouco. `redondo()` arredonda; `path.hl` faz o corte nos cruzamentos.
- Quem não edita tem «Corrigir ligações» na ficha (`corrige`, `corrConfirma`, `corrFaz`), que chama `corrige_ligacao`. Só links e contas de confiança mudam logo; dos outros fica um recado. Tudo no registo, com `can_undo`. Limites por dia: 100 mudanças, 20 pessoas retiradas.
- Testes: `node testes/corrigir.test.mjs <pasta pglite>`.
- Linhas todas em dourado, finas e muito arredondadas; não voltar às quatro cores.

## Cartão «Sobre mim»
- Abre ao tocar no nome de quem entrou (`#who` → `sobreMim`). Três partes: `smParente` (parentesco e caminho até à última ficha aberta ou à pessoa do centro, com campo para escolher outra), `smOrigens` (antepassados por terra) e `smFalta` (o que falta, com botão). Só mexe na página, não na base.
- Nos links que escondem os vivos não se diz que falta o dia ou a hora. Não usar `.chip.add` dentro de `.rel` aqui: `body.ro` esconde a secção toda; usar `.chip.pede`.

## Separador «Constelação»
- Vista em 3D (canvas, sem bibliotecas) dos antepassados: a pessoa de frente para nós, o pai atrás do ombro direito dela (esquerda do ecrã) e a mãe atrás do esquerdo. Quatro gerações. Código no bloco «constelação» do `index.html`, tudo com o prefixo `ct`.
- Só lê a árvore, nunca grava. Cada figura tem como chave o caminho desde quem abriu (`P` = pai, `M` = mãe), por isso a mesma pessoa pode aparecer duas vezes. Respeita as vistas pessoais (`HID`), menos «O meu ramo».
- «Irmãos» (desligado por defeito, lembrado em localStorage `arvore-ct-irmaos`): os irmãos e meios-irmãos de quem está à frente, na mesma fila, por ordem de nascimento, os mais velhos à direita dessa pessoa. Chave das figuras `s:<id>`; tocar abre a ficha.
- É um desenho simbólico: não interpretar a família nem prometer efeitos.
- `testes/servidor.py` não responde a `tree_sync`: `/online` e `/leitor` não abrem com esta versão. Testado em modo local.

- `fotoCt()` recorta pelo enquadramento (`enqDe`) e só lê. A quem só vê, pede as fotografias em grupo com `trazFotos`; se falhar, fica a silhueta. `relevo()` (WebGL, sem IA) move pouco o centro da fotografia: não aumentar, deforma as caras. Sem WebGL, fotografia lisa.
- Os nomes chegam-se até 30 px para o lado (`DESVIO`) para não ficarem tapados.

## «Em memória» e «Conte uma história sobre…»
- Início: rostos de quem partiu (`rostos()`), convite para contar (`convite()`) e, no dia de anos, um cartão (`hoje()`). Nunca uma janela que salta. Apresentação em `abre(id)`.
- Entram os falecidos de `minhaFamilia()` com fotografia ou histórias, e sempre pais e avós. Crianças e perdas nunca entram sozinhas. Quem partiu há menos de um ano não aparece no cartão do dia de anos.
- Nada inventado, nenhum rosto animado, as vozes só tocam quando se carrega. As histórias estão em `memories`, fora da árvore e das cópias; retirar esconde, não apaga. Quem não é de confiança espera pela aprovação de um administrador, na ficha.
- `vercel.json`: `microphone=(self)` e `media-src blob:`, para a voz.
- Testes: `node testes/memorias.test.mjs <pasta com pglite>`; `ARVORE_SEM_MEM=1` simula a base sem a migração; `ARVORE_EU=<id>` escolhe quem vê, em `servidor.py`.
## Menu a flutuar, com ícones
- Uma só barra (`#tabs`) em todos os separadores: em cima à esquerda com o símbolo no computador, em baixo no telemóvel. Cores em `--bar`, largura de cada botão em `--dk`. Desenhada de raiz: não trazer código da empresa.
- No telemóvel, o que desliza passa por trás da barra (`.pane{bottom:-84px}`) e acaba acima dela; com o aviso de publicação aberto fica como dantes.
## Botões a flutuar
- Na árvore inteira (`MODO` «b», fora do ecrã inteiro) o corpo da página leva a classe `ilhas`: a árvore ocupa o ecrã todo e os comandos flutuam por cima. `ilhasUI()` muda os comandos de sítio (não os duplica) e devolve-os ao lugar ao sair; `currentHtml` chama-a antes de copiar a página. «Uma família» não muda.
- `ilArruma()` empilha os avisos e `bordas()` diz quanto espaço os botões ocupam, para «Ver tudo» e o centrar não ficarem por baixo deles.
- Cartões: as medidas existem no CSS (`.stage .card`) e em `medidas()`: mudar sempre as duas. A distância entre gerações já não é fixa: `YG` dá a cada uma só o que as linhas dela precisam.

## «De onde vieram estes dados» no Início
- `fontes()`: os números contam-se nas notas de todas as fichas; os textos dos arquivos e as ligações estão em `FONTES` e `SITIOS`. Um arquivo novo nas notas só aparece depois de entrar em `FONTES`. Nada de caminhos de pastas do Mac.

## Casas da família em 3D
- «Entrar nas casas» no Início e «Casas em 3D» na ficha: `abre(id)` no bloco «casas da família em 3D» do `index.html`. Cada casa `c` (1 a 31) é o casal das pessoas `2c` (ele) e `2c+1` (ela); os pais da pessoa `n` vivem na casa `n`. Só lê a árvore, nunca grava.
- `casas.js` é só desenho (three.js 0.188, MIT) e não tem dados. É feito a partir de `fontes-casas/` com `node fontes-casas/construir.mjs` (precisa de `three` e `esbuild` em `fontes-casas/node_modules`, fora do git). Nunca editar `casas.js` à mão. O nome global é `CasasCodigo`: não pode ser igual ao id do ecrã (`casas3d`).
- Objetos: só o ofício da própria pessoa, quando a frase da ficha é só isso (`OFI`), ou um objeto escrito na história (`COI`). A ficha da casa mostra a frase de onde veio. Nada inventado.
- Vivos: só o ano, sem notas nem objetos. Nos links que escondem os vivos não se diz o ano do casamento deles.

## Casas no mapa
- Botão «No mapa» nas casas em 3D: cada casal na terra onde nasceram mais filhos; sem isso, onde casaram; sem isso, onde nasceram os dois. A ficha diz sempre de onde se tirou. Sem prova, a casa não vai ao mapa.
- A posição certa é a da terra (`placeOf`). Dentro dela as casas são só arrumadas à volta, com o lugar escrito (ex.: Jardoeira): não é a morada.
- Casais com alguém vivo só aparecem pelo casamento, e nunca em links que escondem os vivos.
- Imagem do mapa: Esri, a mesma origem de «Terras da família»; só se pede o quadrado do mapa, nunca nomes.

## Onde viveu
- `p.moradas`: texto, uma linha por local, «2015–2019 · local» ou só o local (`morLe`, `morPoe`). Vários locais por pessoa; no «Editar», um visto diz se o cônjuge também lá viveu e grava nos dois. Corrigir corrige nos dois; retirar tira só daquela ficha.
- Privado: quem entra por link com os vivos escondidos não recebe moradas de ninguém. Quem garante isso é o servidor (`supabase/moradas.sql`): **aplicar antes de publicar a página**.

## «Casas» no menu
- `#menuCasas` abre as casas em 3D já no mapa; é um botão, não um separador (sem `data-tab`), e ao fechar volta-se onde se estava. Pelo Início e pelas fichas abre a vista de sempre.

## Fotografias melhoradas e «Ver original»
- `p.photo` é sempre a original: é ela que se edita, grava e exporta. A melhorada está em `photo_better`, à parte, e só serve para mostrar (`fotoDe(p)`, `usaMelhor(p)`). Qualquer ecrã novo com fotografias usa `avatar(p)` ou `fotoDe(p)`, nunca `p.photo` diretamente.
- `de` é a marca da original. Se alguém trocar ou tirar a original, a melhorada deixa de aparecer sozinha; não se apaga.
- «Ver original»: na ficha e na fotografia grande, para todos. «Voltar a usar a original» e «Usar a melhorada»: só administradores. A parte que se vê da melhorada guarda-se à parte (`foto_melhor_quadro`); o enquadramento da original não muda.
- Testes: `node testes/fotos-melhoradas.test.mjs <pasta pglite>`; em `servidor-pedidos.mjs`, `ARVORE_MELH=<json>` põe melhoradas e `ARVORE_SEM_MELH=1` simula a base sem o SQL.

## Aspeto das casas
- O cabeçalho das casas é um `<div>`: a página pinta todos os `<header>`, e a barra escura do menu apareceu por cima do 3D. Dentro de `#casas3d` não usar `<header>`, `<nav>` nem `<main>`, e dar às classes o prefixo `k3-` (`.terra`, `.zona` já são da página).
- Os nomes são letra do ecrã por cima do 3D (`nome`, `porNomes`), não desenhos: ficam nítidos e do mesmo tamanho. Procuram lugar por baixo, por cima e aos lados; longe só vai o nome, sem a segunda linha.
- `cabe()` enquadra as casas entre o cabeçalho e os botões. Ver sempre também num ecrã largo (1900 px), não só a 1280 e no telemóvel.

## Linha do tempo no mapa
- Botão «Linha do tempo» no mapa das casas. `anos()` no `index.html` dá a cada casal o primeiro ano (casamento, primeiro filho ou morada mais antiga) e o último que a árvore tem dos dois; com alguém vivo, até hoje. Sem datas, a casa não aparece e isso é dito. Não mostra mudanças de terra: cada casal fica na sua.
- Com os vivos escondidos não entram os anos dos filhos vivos nem o casamento de vivos.
- `tempo(ano)` liga e desliga (null); a casa levanta-se no primeiro ano e fica transparente depois do último. Fechar a ficha de uma casa no mapa deixa-nos no mapa.

## Vídeos da família
- Vídeos do YouTube «não listados», ligados a uma ou mais pessoas: painel «Vídeos da família» no Início, antes de «Em memória» (o mais próximo de quem vê primeiro, com o parentesco), e botão dourado na ficha. Abrem dentro da página (youtube-nocookie). Nada se pede ao YouTube antes de se carregar: a capa (`cover`, JPEG até 90 000 letras) e a duração (`secs`) vêm da base; a capa escolhe-se no formulário (2:3, ao alto) e a duração põe-se por SQL. Mudar o link apaga as duas.
- Em «Em memória», fila e apresentação, as fotografias aparecem a preto e branco: só um efeito de CSS, a fotografia guardada nunca muda.
- Família = quem descende dos avós de alguém que aparece num vídeo 'familia', e os cônjuges, menos os divorciados (`video_familia`, uns 30 ms). Quem decide é a base; a quem não pode, ela não diz que há vídeos. Dizer quem se é não é prova: nada de sensível em 'familia'.
- Só administradores juntam, corrigem e retiram; nada se apaga. Um vídeo novo começa em 'direta'.
- O leitor precisa de `referrerpolicy` no `<iframe>` (a página usa `no-referrer` e o YouTube recusa sem isso) e de `frame-src` no `vercel.json`.
- Testes: `node testes/videos.test.mjs <pasta pglite>`; em `servidor-pedidos.mjs`, `ARVORE_VID=<json>` põe vídeos inventados e `ARVORE_SEM_VID=1` simula a base sem o SQL.

## Antepassados comuns e «Onde as famílias se juntam»
- `abreComuns(id,t)`: botão «Antepassados comuns» na ficha (compara duas pessoas) e painel no Início (`t` = o laço já filtrado). Só lê a árvore, nunca grava.
- Três laços entre os antepassados de uma pessoa (`acLacos`): `com`, casais que já eram parentes; `irm`, irmãos que casaram com irmãos; `fam`, outros casamentos entre as mesmas duas famílias, até primos. Cada casamento conta uma só vez.
- `acComuns` só conta caminhos sem mais ninguém em comum além do casal de cima: evita repetir os antepassados desse casal. O mesmo casal por vários lados fica em «Ver mais caminhos».
- Nos links que escondem os vivos não se diz quando os vivos casaram (`acM`). Testes: `node testes/comuns.test.mjs`.

## Roda no menu, submenu por vista, quadro e tamanho real
- «Roda» é um botão do menu (`#menuRoda`), mas vive no separador `tree`: `tab("roda")` liga `wheelMode` e `tab("tree")` desliga-o. `marcaMenu()` é o único sítio que marca o botão ativo. Funciona também em «Uma família».
- Cada vista tem o seu submenu: `#vistaMenu` (Árvore; na Roda só com o que lhe serve, classe `na-roda`), `#ctMenu` (Constelação) e `#k3menu` (Casas; os botões são os de `casas.js`, mudados de sítio por `casasMenu`). `opMenu()` abre e fecha os dois últimos.
- Casas dentro da aplicação: `abreEcra(…,true)` deixa o cabeçalho e o menu à vista (classe `casas-on`). As margens do enquadramento vão em `topo` e `fundo`; essa alteração está em `fontes-casas/casas.js` e, à mão, em `casas.js`.
- Quadro: `abreQuadro()` redesenha o SVG da roda numa tela, letra a letra com as letras da página. Tudo no aparelho, nada é enviado. Se o aparelho não aguentar o tamanho, tenta mais pequeno.
- Tamanho real (`real`, por defeito; localStorage `arvore-ct-real`): pessoas recortadas do fundo, com contorno, como figuras de cartão de pé. É de propósito que não parece uma fotografia de grupo: não juntar pessoas numa fotografia que nunca existiu nem inventar corpos. Sem máscara, retrato com moldura; sem fotografia, silhueta.
- As máscaras fazem-se no Mac (`ferramentas/recortes.swift` e `recortes.py`) a partir da imagem que se mostra, e guardam-se em `photo_masks`. Fotografia nova = máscara nova; até lá, a fotografia fica com as bordas esfumadas (`esfumada()`). **Nunca há molduras**, nem enquanto a máscara não chega: vê-se a silhueta, que dá lugar à pessoa (`recEsp`, `nasce`). Teste: `node testes/recortes.test.mjs <pasta pglite>`.
- 159 de 163 fotografias com recorte (31-12-2026). Ficam com as bordas esfumadas quatro em que não dá para separar a pessoa. Gravam-se com `fotos_recortes_guardar` (só administradores, até 100 de cada vez; recusa recortes de uma fotografia que já não é a que se mostra).
- Com a conta aberta o cabeçalho tem mais botões («Online», «pessoas aqui», pedidos): nas Casas escondem-se, senão tapam a procura. Ensaiar sempre com eles à vista e passando da Constelação para as Casas.

## Constelação: holograma
- Opção em `#ctMenu` (`arvore-ct-holo`), só em tamanho real (`emHolo()`); cor em `arvore-ct-tom`: `real` (por defeito, cores da fotografia), `ouro`, `azul` (`HOLO`).
- `emLuz()` só muda cor e transparência do recorte: **não mexe nas feições nem inventa corpo ou cores**. A profundidade são contornos repetidos atrás da figura (`luzes()`), não mais relevo na cara.
- A cena mexe-se sempre (balanço pequeno); para com «reduzir movimento», fora da vista e em aparelhos lentos (`lento`). `medidas()` limita os pontos em ecrãs grandes. Os nomes só se recolocam quando a vista muda (`etiquetas()`), no balanço seguem a pessoa.
- O holograma é sempre escuro, mesmo no aspeto claro: as cores dos botões estão em `.ct-holo`.
- Corpo inteiro (`inteiro`, por defeito; `arvore-ct-corpo`): a parte que a fotografia não tem é uma figura **desenhada** (`corpoDe()`, `tracos()`), nunca uma fotografia inventada. O tom vem da roupa; se parecer pele, fica escuro. A luz sobe dos pés para a fotografia (`sobeLuz()`).
- Crianças (nascidas depois de 2008) ficam só com a fotografia. Uma fotografia já de corpo inteiro (com recorte) não leva desenho.
- Roupa em tom de pele nunca serve de cor para o corpo: escura, ou cinzento claro se a roupa for clara.

## Constelação: irmãos em qualquer vista
- «Com os irmãos ao lado» (`comIrm`) é um botão à parte: funciona com corpo a desvanecer, holograma e de costas. Sem irmãos conhecidos, fica desligado e di-lo.
- `camara()` afasta-se conforme o número de pessoas na fila (`linha()`), centrada no ecrã; se não couberem, ficam em duas ou três filas (`L.filas`). Ao mudar de pessoa, a câmara desliza (`mudaL`, em `compor()`). O nome de quem está atrás vai para cima da cabeça.
- O `#ctMenu` rola por dentro em ecrãs baixos.
- Tocar em quem está ao lado traz essa pessoa para a frente (`traz()`): passa a ser a `base` (os antepassados contam-se dela) e, em vez dos irmãos, aparecem o cônjuge e os filhos (`fam`). «Voltar» repõe tudo (`hist` guarda base, caminho, legenda e `fam`). `raiz` é quem abriu a vista. A ficha abre-se tocando em quem está à frente ou em «Ver ficha».
- Em `compor()`, quem muda de papel continua a ser a mesma figura (procura por pessoa), para andar até ao lugar novo.
- Fios de luz dos pais também aos irmãos; a um meio-irmão, só do lado em que o é.

## Telemóvel (01-01-2027)
- A app foi pensada para computador. No telemóvel, à entrada, aparece o aviso `#avTel` até se tocar em «Percebi»; fica lembrado nesse aparelho (`LS-aviso-tel`). Não aparece por cima do ecrã de entrada nem dos ecrãs inteiros.
- Regras só para o `<header>` da app escrevem-se com `body>header` ou `.ilhas>header`: a capa do Livro também é um `<header>`.
- Experimentar sempre em 390×844, 360×640 e deitado (740×360).
