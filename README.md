# Árvore para qualquer família

**Um arquivo de família privado: quem é quem, as fotografias, as terras e as histórias.** Cada família tem o seu site e a sua base de dados. Este projeto não traz dados de ninguém.

### [Experimentar agora, no navegador →](https://joaosanto.github.io/arvore-familias/)
Uma família inventada, sem instalar nada e sem conta. Pode mudar o que quiser: fica só no seu navegador.

![A árvore da família de demonstração](docs/imagens/arvore.jpg)

> *In English:* [try the demo](https://joaosanto.github.io/arvore-familias/). A private family tree website, self-hosted, one site and one database per family. The interface is in European Portuguese for now; an English version is being considered.

## O que faz
As famílias guardam a sua história em sítios soltos: uma caixa de fotografias, um caderno, a memória de uma avó. Este projeto junta tudo num sítio que é da família, e não de uma empresa.

- **Guarda** pessoas, datas, terras, fotografias, fontes e histórias contadas.
- **Mostra** a mesma família de várias maneiras: em árvore, em roda, com os antepassados atrás de si ou nas casas onde viveram.
- **Ajuda a completar:** aponta o que falta, datas que não batem certo e fichas repetidas.
- **Deixa participar:** cada familiar pode sugerir correções, e quem trata da árvore decide.

Pode usá-la de três maneiras:

| | Para quem | Precisa de |
|---|---|---|
| **Um ficheiro no computador** | Fazer a sua árvore, ou oferecê-la a alguém | Só um navegador |
| **Um site privado** | A família toda, cada um com a sua conta | Supabase e um alojamento |
| **O código** | Quem quer mudar ou melhorar | Node.js |

## O que tem

| | |
|---|---|
| **Constelação**: os antepassados de pé, atrás de si | **Roda**: as gerações em círculo, para guardar como quadro |
| ![Constelação](docs/imagens/constelacao.jpg) | ![Roda](docs/imagens/roda.jpg) |
| **Casas**: cada casal numa casa, na terra onde viveu | **Início**: a sua família num relance |
| ![Casas](docs/imagens/casas.jpg) | ![Início](docs/imagens/inicio.jpg) |
| **Ficha**: linha da vida, fontes e fotografias | **No telemóvel**: uma família de cada vez |
| ![Ficha](docs/imagens/ficha.jpg) | <img src="docs/imagens/telemovel.jpg" alt="No telemóvel" width="260"> |

Com a árvore online, a família entra com conta, envia pedidos de alteração por link e quem manda aceita ou recusa. Importa e exporta GEDCOM, o formato dos outros programas de genealogia.

*As pessoas das imagens são inventadas e os retratos são desenhos.*

## Experimentar
**No navegador:** [abra a demonstração](https://joaosanto.github.io/arvore-familias/). Vê-se melhor num computador.

**No seu computador:** só precisa do [Node.js](https://nodejs.org). Não precisa de contas.

```bash
git clone https://github.com/joaosanto/arvore-familias.git
cd arvore-familias
node montar.mjs --exemplo
```

Abra `demonstracao/publicar/index.html`. As alterações ficam só nesse navegador.

## Fazer a da sua família
1. **Só para si, num aparelho:** copie `familia.example.json` para `familia.json`, apague as linhas `site`, `supabase` e `dono`, mude o `nome` e corra `node montar.mjs`. Abra `publicar/index.html`.
2. **Para a família toda, online:** siga o [guia de instalação](docs/instalar.md).
3. **Trazer uma árvore que já tem, ou oferecer uma:** veja [como importar e oferecer](docs/trazer-e-oferecer.md), com exemplos prontos.

## Privacidade
- Os dados ficam na base da própria família, ou só no aparelho. Este projeto não os recebe.
- A página usa serviços de fora para o mapa (Esri), as letras (Google Fonts) e algumas bibliotecas (jsDelivr e cdnjs).
- Uma árvore tem dados de pessoas vivas. Peça-lhes licença e não publique `familia.json`, cópias nem fotografias num repositório.

## Ajudar
Diga o que melhorava: [deixe uma sugestão](https://github.com/joaosanto/arvore-familias/issues/new?template=sugestao.yml) ou [conte um erro](https://github.com/joaosanto/arvore-familias/issues/new?template=erro.yml). Para mudar código ou escrever por email, veja [como contribuir](CONTRIBUTING.md). Nunca junte dados reais de uma família a um pedido ou a uma imagem.

## Licença
[MIT](LICENSE): pode usar, mudar e partilhar, mantendo o aviso de autoria. O que é de outros autores está em [licenças de terceiros](docs/licencas-de-terceiros.md).
