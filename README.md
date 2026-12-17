# Estudos vivos · design + tecnologia

Um plano de estudos vivo sobre design e tecnologia: história, gráfico, industrial, anos 2000, UX, UI, design engineering, design conversacional e design brasileiro.

Cada item traz link, o motivo pra consumir e uma ideia de pauta. Dá pra marcar o progresso, salvar na estante, fazer anotações e guardar achados novos.

## Arquivos

| Arquivo | O que tem |
|---|---|
| `index.html` | Estrutura da página |
| `style.css` | Visual |
| `app.js` | Módulos, motivos visuais de cada área e toda a lógica |
| `data.js` | A biblioteca de itens (gerada da planilha). |
| `data-extra.js` | Itens extras: a sua lista pessoal e as fontes de IA e agentes |
| `trilhas.js` / `trilhas-extra.js` | As trilhas, com o texto das aulas |
| `roadmaps.js` | Os roadmaps (Design + Tecnologia e Formação completa) |

Não tem build. Abra o `index.html` no navegador e funciona.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `estudos-vivos`).
2. Suba estes arquivos na raiz do repositório.
3. Em **Settings → Pages**, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`.
4. Em 1 ou 2 minutos o site fica em `https://SEU_USUARIO.github.io/estudos-vivos/`.

## Como funcionam as trilhas

- Cada trilha é uma sequência de aulas. Dentro da aula, **selecione um trecho** pra grifar (4 cores) ou comentar.
- Cada aula tem painel lateral com grifos, nota geral, roteiro e imagens (botão, Ctrl+V ou arrastar).
- O **Caderno** junta tudo e exporta em Markdown.
- Aulas ficam em `trilhas.js` e `trilhas-extra.js`. Cada string do `corpo` é um bloco; `## ` vira subtítulo e `> ` vira destaque. Prefira **acrescentar** blocos no fim de uma aula já grifada, pra não deslocar os grifos antigos.

## Onde ficam os dados salvos

O progresso, a estante, as anotações, os grifos e os achados ficam no **navegador** (localStorage). As **imagens** ficam no IndexedDB do navegador. Isso quer dizer que:

- são privados: quem visitar o seu site vê a biblioteca, mas não vê o que você salvou;
- não passam de um aparelho para outro sozinhos. Use **Exportar backup** e **Importar backup** no rodapé (o backup leva as imagens junto) para levar os dados para outro computador ou celular, ou para não perder nada.

## Adicionar itens fixos à biblioteca

Em `data.js`, copie um bloco e edite:

```js
{
  "id": "nome-unico-sem-espaco",
  "nome": "Nome do item",
  "tipo": "Vídeo",          // Conceito, Artigo, Livro, Vídeo, Documentário, Filme, Produto, Pessoa, Site, Podcast, Ferramenta
  "area": "UX",
  "semana": 5,               // 1 a 9 = módulo; 0 = contínuo
  "link": "https://...",
  "porque": "Por que vale consumir.",
  "pauta": "Ideia de conteúdo."
}
```

## Atalhos (antigos)

- `/` foca a busca.
- No círculo de cada item, um clique muda o status: a fazer → fazendo → feito.

## Atalhos e desfazer

| Tecla | O que faz |
|---|---|
| `Ctrl+Z` | Desfaz a última ação (grifo, cor, imagem, status, etapa de roadmap...) |
| `Ctrl+Shift+Z` ou `Ctrl+Y` | Refaz |
| `H` | Grifa o trecho selecionado (amarelo) |
| `C` | Comenta o trecho selecionado |
| `Delete` | Exclui o grifo que estiver em foco |
| `N` / `P` | Próxima / aula anterior |
| `/` | Busca |
| `?` | Ajuda e atalhos |

Dentro de um campo de texto, o `Ctrl+Z` continua desfazendo a digitação, como sempre.
Ações destrutivas não pedem mais confirmação: elas mostram um aviso com o botão **Desfazer**.

## Visual

O tema (claro ou escuro) segue o seu sistema e dá pra trocar no botão ◐ do topo. As cores ficam no começo do `style.css` (`:root`).
