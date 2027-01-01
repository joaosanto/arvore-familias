# Pesquisa de antepassados

## Modelo
**Claude Opus 5.6** (definido em `.claude/settings.json`; o seletor da app pode sobrepor-se).

Teste de 24-12-2026, com dois batismos manuscritos de 1905 e 1910 e as notas à margem:

| Modelo | Datas dos casamentos | Nome da noiva | Tempo |
|---|---|---|---|
| Opus 5.6 | as duas completas | certo | 37 s |
| Sonnet 5.6 | as duas completas | errado | 49 s |
| Fable 5.2 | uma completa, outra sem o dia | errado (assinalou a dúvida) | 73 s |

São só dois registos: é uma indicação, não uma prova. Se o Opus não conseguir ler, pedir segunda leitura ao Fable 5.2, que gasta mais.

## Método
1. Na ficha da pessoa, «Copiar pedido para o Claude» junta o que se sabe e o que falta.
2. Ir ao registo original. Índices e árvores de outros são só pistas.
3. Batismos até 1911: livros paroquiais. Ler sempre as notas à margem (casamento e morte).
4. Ampliar em recortes. O que não se lê fica [ilegível], com hipóteses.
5. Só ligar se pais, terra e época baterem certo. Há muitos nomes repetidos, até entre irmãos.
6. Participações de falecimento: juntar todos os familiares nomeados.
7. Apresentar a quem trata da árvore: campo, valor, fonte (livro, folha, assento), certeza. Nada entra sem essa pessoa confirmar.

## Imagens do Digitarq
- Lista: `https://digitarq.arquivos.pt/api/rdigital/<uuid>?fromIndex=0&max=600` (ordenar pelo `m####` do nome).
- Imagem (TIFF): `https://digitarq.arquivos.pt/rdigital/dissemination?fileId=<id>`.
