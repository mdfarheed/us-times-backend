const slugify = require('./slugify');
const { stripTags } = require('./readingTime');

// Adds stable ids to h2-h4 and returns the table of contents.
function buildToc(html = '') {
  const toc = [];
  const used = new Set();
  const out = String(html).replace(/<h([2-4])([^>]*)>([\s\S]*?)<\/h\1>/gi, (m, level, attrs, inner) => {
    const text = stripTags(inner);
    if (!text) return m;
    let id = slugify(text);
    let i = 2;
    while (used.has(id)) id = `${slugify(text)}-${i++}`;
    used.add(id);
    toc.push({ id, text, level: Number(level) });
    const cleanAttrs = attrs.replace(/\sid="[^"]*"/i, '');
    return `<h${level}${cleanAttrs} id="${id}">${inner}</h${level}>`;
  });
  return { html: out, toc };
}

module.exports = buildToc;
