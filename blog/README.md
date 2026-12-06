# Blog: how to post

Posts are plain Markdown files. No database is involved.

## Publish a new post

1. Write the article in `blog/posts/<slug>.md`. Start with the intro paragraph. Don't add a `#` title; the title comes from `data/blog.json`.
2. Add an entry to `data/blog.json`:

```json
{
  "slug": "my-new-post",
  "title": "The full article title",
  "excerpt": "One or two sentences shown on the card and under the title.",
  "date": "2026-12-21",
  "category": "Machine Learning",
  "tags": ["Python", "scikit-learn"],
  "cover_word": "Short cover text",
  "tone": "green",
  "project": null
}
```

3. Commit and push. Vercel deploys, and the post appears on its `date` at 00:00 IST. Before that date it stays hidden from the blog page.

Optional fields:

- `tone`: one of `green`, `ink`, `violet` or `sand`. Picks the cover colour.
- `cover`: an image path, such as `assets/images/blog/x.jpg`. Use it instead of the text cover.
- `draft: true`: hides the post even after its date.

**Preview before the date:** open `/pages/post.html?slug=<slug>&preview=1`.

## Markdown you can use

- `## Heading` (listed in the "On this page" sidebar) and `### Subheading`
- Paragraphs, `**bold**`, `*italic*`, `` `code` `` and `[links](https://…)`
- `- bullet` and `1. numbered` lists
- Tables with `| a | b |` rows and a `|---|---|` separator
- Fenced code blocks: ```` ```python ````
- `> quote`
- Boxes:

```
:::glossary Words you'll see in this article
- **Term**: definition
:::

:::note Optional title
Text for a highlighted note.
:::

:::faq
### Question?
Answer paragraph.
:::
```
