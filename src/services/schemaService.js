const { absoluteUrl } = require('../utils/postUrl');

// JSON-LD builders. Every function returns a plain schema.org object.
const org = (s) => ({
  '@type': 'NewsMediaOrganization',
  '@id': `${absoluteUrl('/')}#organization`,
  name: s.organization?.name || s.siteName,
  legalName: s.organization?.legalName || undefined,
  url: absoluteUrl('/'),
  logo: { '@type': 'ImageObject', url: s.organization?.logoUrl || s.logo?.url || absoluteUrl('/logo.png') },
  sameAs: (s.organization?.sameAs || []).filter(Boolean),
});

const organization = (s) => ({ '@context': 'https://schema.org', ...org(s) });

const website = (s) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${absoluteUrl('/')}#website`,
  name: s.siteName,
  url: absoluteUrl('/'),
  publisher: { '@id': `${absoluteUrl('/')}#organization` },
  potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${absoluteUrl('/search')}?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
});

const breadcrumb = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
});

const imageObject = (img) => (img?.url ? { '@type': 'ImageObject', url: img.url, width: img.width || undefined, height: img.height || undefined, caption: img.caption || img.alt || undefined } : undefined);

const person = (u) => ({
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: u.name,
  url: absoluteUrl(`/author/${u.slug}`),
  image: u.avatar?.url || undefined,
  jobTitle: u.jobTitle || undefined,
  description: u.bio || undefined,
  sameAs: Object.values(u.social || {}).filter(Boolean),
});

function article(post, url, s) {
  const type = post.seo?.schemaType || (post.type === 'blog' ? 'BlogPosting' : 'NewsArticle');
  const img = post.seo?.ogImage?.url ? { url: post.seo.ogImage.url } : post.featuredImage;
  return {
    '@context': 'https://schema.org',
    '@type': type,
    mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrl(url) },
    headline: post.title.slice(0, 110),
    description: post.seo?.metaDescription || post.excerpt,
    image: img?.url ? [imageObject(img)] : undefined,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    wordCount: post.wordCount,
    articleSection: post.category?.name,
    keywords: (post.tags || []).map((t) => t.name).join(', ') || undefined,
    inLanguage: post.locale || 'en',
    author: [post.author, ...(post.coAuthors || [])].filter(Boolean).map((a) => ({ '@type': 'Person', name: a.name, url: absoluteUrl(`/author/${a.slug}`) })),
    publisher: org(s),
  };
}

const faq = (items = []) => (items.length ? {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.filter((f) => f.question && f.answer).map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
} : null);

const collectionPage = (cat, posts, path) => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: cat.seo?.metaTitle || cat.name,
  description: cat.seo?.metaDescription || cat.description,
  url: absoluteUrl(path),
  mainEntity: { '@type': 'ItemList', itemListElement: posts.slice(0, 20).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: absoluteUrl(p.url) })) },
});

module.exports = { organization, website, breadcrumb, person, article, faq, collectionPage, imageObject };
