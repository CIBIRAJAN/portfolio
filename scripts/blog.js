/**
 * @file blog.js
 * @description File-based blog: posts are listed in data/blog.json and written
 * in Markdown under blog/posts/. A post goes live automatically at 00:00 IST
 * on its `date`. No database is used.
 */

window.Blog = (function () {
    const IST_OFFSET = '+05:30';

    function publishTime(post) {
        return new Date(`${post.date}T00:00:00${IST_OFFSET}`).getTime();
    }

    function isPublished(post, now = Date.now()) {
        return !post.draft && publishTime(post) <= now;
    }

    async function loadIndex(prefix = '../') {
        const res = await fetch(`${prefix}data/blog.json`, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`blog.json: ${res.status}`);
        const posts = await res.json();
        return posts.sort((a, b) => publishTime(b) - publishTime(a));
    }

    function formatDate(date) {
        return new Date(`${date}T00:00:00${IST_OFFSET}`).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata'
        });
    }

    function readMinutes(markdown) {
        const words = markdown.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
        return Math.max(1, Math.round(words / 220));
    }

    // ---------- Markdown ----------
    const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    function inline(text) {
        const codes = [];
        let out = escapeHtml(text).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
        out = out
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
            .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
                const external = /^https?:/.test(url);
                return `<a href="${url}"${external ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
            });
        return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
    }

    const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    function renderMarkdown(md) {
        const lines = md.replace(/\r\n/g, '\n').split('\n');
        const html = [];
        const toc = [];
        let i = 0;

        const isBlockStart = (l) => /^(#{2,4}\s|```|>\s?|[-*]\s|\d+\.\s|\||:::)/.test(l);

        function parseBlocks(stop) {
            const out = [];
            while (i < lines.length) {
                const line = lines[i];
                if (stop && stop(line)) break;
                if (!line.trim()) { i++; continue; }

                // Custom containers: :::glossary Title / :::faq / :::note
                let m = line.match(/^:::(\w+)\s*(.*)$/);
                if (m) {
                    const kind = m[1];
                    const title = m[2];
                    i++;
                    const inner = parseBlocks((l) => l.trim() === ':::');
                    i++; // closing :::
                    if (kind === 'faq') {
                        out.push(`<section class="post-faq">${inner.replace(/<h3 id="[^"]*">([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3|$)/g,
                            (_, q, a) => `<details><summary>${q}</summary><div>${a}</div></details>`)}</section>`);
                    } else {
                        out.push(`<aside class="post-box post-box-${kind}">${title ? `<div class="post-box-title">${inline(title)}</div>` : ''}${inner}</aside>`);
                    }
                    continue;
                }

                m = line.match(/^(#{2,4})\s+(.*)$/);
                if (m) {
                    const level = m[1].length;
                    const text = inline(m[2]);
                    const id = slugify(m[2]);
                    if (level === 2) toc.push({ id, text: m[2].replace(/[*`]/g, '') });
                    out.push(`<h${level} id="${id}">${text}</h${level}>`);
                    i++;
                    continue;
                }

                if (line.startsWith('```')) {
                    const lang = line.slice(3).trim();
                    const code = [];
                    i++;
                    while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
                    i++;
                    out.push(`<pre class="post-code"${lang ? ` data-lang="${escapeHtml(lang)}"` : ''}><code>${escapeHtml(code.join('\n'))}</code></pre>`);
                    continue;
                }

                if (/^>\s?/.test(line)) {
                    const quote = [];
                    while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, ''));
                    out.push(`<blockquote>${quote.map(q => q.trim() ? `<p>${inline(q)}</p>` : '').join('')}</blockquote>`);
                    continue;
                }

                if (/^[-*]\s/.test(line) || /^\d+\.\s/.test(line)) {
                    const ordered = /^\d+\./.test(line);
                    const items = [];
                    const re = ordered ? /^\d+\.\s+/ : /^[-*]\s+/;
                    while (i < lines.length && re.test(lines[i])) {
                        let item = lines[i++].replace(re, '');
                        while (i < lines.length && /^\s{2,}\S/.test(lines[i])) item += ' ' + lines[i++].trim();
                        items.push(`<li>${inline(item)}</li>`);
                    }
                    out.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
                    continue;
                }

                if (line.startsWith('|')) {
                    const rows = [];
                    while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
                    const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
                    const head = cells(rows[0]);
                    const body = rows.slice(/^\|[\s:|-]+\|$/.test(rows[1] || '') ? 2 : 1);
                    out.push(`<div class="post-table"><table><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${cells(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
                    continue;
                }

                const para = [line.trim()];
                i++;
                while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i]) && !(stop && stop(lines[i]))) para.push(lines[i++].trim());
                out.push(`<p>${inline(para.join(' '))}</p>`);
            }
            return out.join('\n');
        }

        html.push(parseBlocks());
        return { html: html.join('\n'), toc };
    }

    // Typographic cover used when a post has no cover image.
    function coverHtml(post, prefix = '../') {
        if (post.cover) {
            return `<div class="blog-cover has-image"><img src="${prefix}${post.cover}" alt="" loading="lazy"></div>`;
        }
        return `<div class="blog-cover" data-tone="${post.tone || 'green'}">
            <span class="blog-cover-tag">${escapeHtml(post.category || 'Notes')}</span>
            <span class="blog-cover-word">${escapeHtml(post.cover_word || post.title.split(' ').slice(0, 2).join(' '))}</span>
        </div>`;
    }

    return { loadIndex, isPublished, publishTime, formatDate, readMinutes, renderMarkdown, coverHtml, escapeHtml };
})();
