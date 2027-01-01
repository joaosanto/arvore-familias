# Trazer uma árvore e oferecê-la

## Começar
| Tem… | Faça |
|---|---|
| Nada ainda | «Começar por mim» e vá juntando pais e avós |
| Uma árvore noutro programa (MyHeritage, Ancestry, Gramps, Geni…) | Exporte-a em GEDCOM (`.ged`) e use «Importar GEDCOM», em Dados |
| Uma cópia desta aplicação | «Importar dados (.json)», em Dados |
| Um ficheiro `.html` que lhe ofereceram | Abra-o: a árvore já vem dentro |

Importar **substitui** a árvore que está aberta. A aplicação pergunta antes.

| Formato | Pessoas, datas e notas | Fotografias | Abre noutros programas |
|---|---|---|---|
| `.html` | sim | sim | é a própria aplicação |
| `.json` | sim | sim | não |
| `.ged` | sim | não | sim |

## Exemplos para experimentar
- [`exemplos/arvore-simples.json`](../exemplos/arvore-simples.json): três pessoas, para ver como se escreve.
- [`exemplos/arvore.json`](../exemplos/arvore.json): a família de demonstração, com 26 pessoas e retratos desenhados.
- [`exemplos/arvore.ged`](../exemplos/arvore.ged): a mesma família em GEDCOM.

No `.json`, cada pessoa tem um `id`. `father`, `mother` e `spouses` apontam para outros `id`. A chave de cada casamento são os dois `id` por ordem alfabética, separados por `|`. As datas escrevem-se `1921`, `JUN 1921` ou `19 JUN 1921`.

## A árvore num só ficheiro, no computador
Em Dados, «Guardar ficheiro HTML» cria um ficheiro com a aplicação, as pessoas e as fotografias. Abre-se com dois cliques no navegador (testado no Chrome), sem instalar nem criar conta.

- **Sem internet** funciona quase tudo. Só o mapa precisa de ligação, e as letras ficam mais simples.
- **Alterações:** ficam nesse navegador. Para as levar para outro lado, guarde outra vez o ficheiro. No Chrome e no Edge há a opção de gravar sempre no mesmo ficheiro.
- **No telemóvel** nem todos os programas abrem um `.html` por completo. Para a família usar no telemóvel, é melhor [pô-la online](instalar.md).

## Oferecer a alguém
1. Faça a árvore, ou importe-a.
2. Junte fotografias e escreva nas notas as histórias que se contam.
3. Em Dados, guarde o ficheiro HTML e dê-lhe um nome, por exemplo `A nossa família.html`.
4. Ponha-o numa pen, com a Roda impressa («Guardar quadro»), e ofereça.

Quem recebe abre, diz quem é na árvore e continua-a. Cada cópia é independente: o que uma pessoa muda não aparece nas outras.

**Antes de oferecer:** o ficheiro leva tudo, incluindo datas e notas de pessoas vivas, e não tem palavra-passe. Retire o que não quer partilhar.

## Procurar antepassados com o Claude
Na ficha de uma pessoa, «Copiar pedido para o Claude» junta o que se sabe e o que falta. Cole-o no Claude. O método e os cuidados estão em [PESQUISA.md](../PESQUISA.md). Nada entra na árvore sozinho: quem trata dela confirma cada achado no registo original.
