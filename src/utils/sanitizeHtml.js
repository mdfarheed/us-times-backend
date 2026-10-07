const sanitize = require('sanitize-html');
const { EMBED_DOMAINS } = require('../constants');

const DATA_ATTRS = ['data-type', 'data-provider', 'data-src', 'data-url', 'data-align', 'data-width', 'data-layout', 'data-variant', 'data-images', 'data-title', 'data-caption', 'data-credit', 'data-checked', 'data-open'];

const options = {
  allowedTags: [
    'h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'mark', 'span', 'sub', 'sup',
    'a', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'figure', 'figcaption', 'img', 'table', 'thead', 'tbody',
    'tr', 'th', 'td', 'colgroup', 'col', 'div', 'aside', 'details', 'summary', 'iframe', 'label', 'input', 'cite', 'small',
  ],
  allowedAttributes: {
    '*': ['class', 'id', 'style', ...DATA_ATTRS],
    a: ['href', 'target', 'rel', 'title'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading', 'decoding'],
    iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'loading', 'title', 'frameborder'],
    td: ['colspan', 'rowspan', 'colwidth'],
    th: ['colspan', 'rowspan', 'colwidth'],
    input: ['type', 'checked', 'disabled'],
    details: ['open'],
  },
  allowedStyles: {
    '*': {
      'text-align': [/^(left|right|center|justify)$/],
      color: [/^#[0-9a-f]{3,8}$/i, /^rgb\([\d\s,.%]+\)$/i],
      'background-color': [/^#[0-9a-f]{3,8}$/i, /^rgb\([\d\s,.%]+\)$/i],
      width: [/^\d{1,3}%$/, /^\d{1,4}px$/],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedIframeHostnames: EMBED_DOMAINS,
  allowProtocolRelative: false,
  transformTags: {
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy', decoding: 'async' } }),
  },
  exclusiveFilter: (frame) => {
    if (frame.tag !== 'div' || frame.attribs['data-type'] !== 'embed') return false;
    try {
      return !EMBED_DOMAINS.includes(new URL(frame.attribs['data-src']).hostname);
    } catch {
      return true;
    }
  },
};

function sanitizeHtml(html = '') {
  return sanitize(String(html), options);
}

module.exports = sanitizeHtml;
