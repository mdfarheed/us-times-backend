const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Category = require('../models/Category');
const Post = require('../models/Post');
const Tag = require('../models/Tag');
const SiteSetting = require('../models/SiteSetting');
const slugify = require('../utils/slugify');
const sanitizeHtml = require('../utils/sanitizeHtml');
const buildToc = require('../utils/toc');
const excerptOf = require('../utils/excerpt');
const { readingTime } = require('../utils/readingTime');
const env = require('../config/env');
const { ROLES, POST_STATUS } = require('../constants');

const U = (id) => `https://images.unsplash.com/photo-${id}?ixlib=rb-4.1.0`;
const IMG = {
  capitolNight: U('1543372654-b45dd90eeee5'), capitolGold: U('1594581979864-36977b15d0dc'), capitolCloud: U('1581097543550-b3cbe2e6ea6e'), capitolDome: U('1611010638643-051de75362ff'),
  bitcoin: U('1590283603385-17ffb3a7f29f'), candles: U('1611974789855-9c2a0a7236a3'), chartDark: U('1689732888407-310424e3a372'), wallSt: U('1701831737236-f365b205f578'),
  robot: U('1485827404703-89b55fcc595e'), aiHands: U('1694903110330-cc64b7e1d21d'), android: U('1737644467636-6b0053476bb2'), aiText: U('1694903089438-bf28d4697d9a'), chip: U('1697577418970-95d99b5a55cf'),
  shuttle: U('1614728263952-84ea256f9679'), falcon: U('1541185933-ef5d8ed016c2'), soyuz: U('1614642240262-a452c2c11724'),
  football: U('1557174949-3b1f5b2e8fac'), stadium: U('1560354765-02010876efff'), hoop: U('1546519638-68e109498ffc'), arena: U('1504450758481-7338eba7524a'),
  eiffel: U('1784648684715-2650b6df9da2'), prague: U('1779111717580-a8a18827cced'), paris: U('1760281854309-3c5ea36d5d83'), skyline: U('1769543502361-32207a0a7a0f'),
  doctor: U('1532938911079-1b06ac7ceec7'), stetho: U('1505751172876-fa1923c5c528'), marquee: U('1702890764798-eda71e941da1'), festival: U('1604996577459-6cf8ecb6da1b'),
  fire: U('1511027643875-5cbb0439c8f1'), wildfire: U('1615092296061-e2ccfeb2f3d6'), phone: U('1511707171634-5f897ff02aa9'), devices: U('1426024084828-5da21e13f5dc'),
  press: U('1635847870914-3d79036809b0'), reporter: U('1596801129861-8592c97db6ad'),
};

const CATEGORIES = [
  { name: 'World', color: '#0F52BA', description: 'Breaking international news, analysis and dispatches from correspondents around the globe.', children: [
    { name: 'Americas' }, { name: 'Europe' }, { name: 'Asia Pacific' }, { name: 'Middle East' }] },
  { name: 'Politics', color: '#C8102E', description: 'Coverage of the White House, Congress, the courts and the campaigns shaping American power.', children: [
    { name: 'White House' }, { name: 'Congress' }, { name: 'Elections', children: [{ name: '2026 Midterms' }] }] },
  { name: 'Business', color: '#0F766E', description: 'Markets, the economy, companies and the people who run them.', children: [
    { name: 'Markets', children: [{ name: 'Stocks' }, { name: 'Crypto' }] }, { name: 'Economy' }, { name: 'Companies' }] },
  { name: 'Technology', color: '#10B981', description: 'The technology reshaping how we live, work and govern — from AI to cybersecurity.', children: [
    { name: 'Artificial Intelligence', slug: 'artificial-intelligence', children: [{ name: 'Generative AI' }, { name: 'AI Policy' }] }, { name: 'Gadgets' }, { name: 'Cybersecurity' }] },
  { name: 'Science', color: '#7C3AED', description: 'Discoveries in space, climate and the natural world.', children: [{ name: 'Space' }, { name: 'Climate' }] },
  { name: 'Health', color: '#DB2777', description: 'Medicine, public health and wellness reporting you can trust.' },
  { name: 'Sports', color: '#EA580C', description: 'Scores, analysis and stories from the NFL, NBA and beyond.', children: [{ name: 'NFL' }, { name: 'NBA' }] },
  { name: 'Culture', color: '#8B5CF6', description: 'Film, books, art and the ideas driving the conversation.', children: [{ name: 'Film' }, { name: 'Books' }] },
  { name: 'Opinion', color: '#475569', description: 'Columns, editorials and guest essays from voices across the spectrum.' },
];

const POSTS = [
  { t: 'Senate Clears Landmark Infrastructure Package After Marathon Overnight Session', s: 'The 68-31 vote sends a $1.2 trillion bill to the House, where leaders expect a final vote before the August recess.', c: 'politics/congress', img: IMG.capitolNight, tags: ['Congress', 'Infrastructure', 'Senate'], f: { isFeatured: true, isPinned: true, isBreaking: true }, h: 2 },
  { t: 'Federal Reserve Signals Two Rate Cuts as Inflation Cools to Three-Year Low', s: 'Chair says the central bank is "increasingly confident" price growth is heading back to its 2 percent target.', c: 'business/economy', img: IMG.wallSt, tags: ['Federal Reserve', 'Inflation', 'Interest Rates'], f: { isFeatured: true, isBreaking: true }, h: 4 },
  { t: 'Inside the Race to Build an AI Model That Can Reason Like a Scientist', s: 'Labs in San Francisco and London are betting that the next leap will come from systems that plan, test and revise.', c: 'technology/artificial-intelligence/generative-ai', img: IMG.aiText, tags: ['Artificial Intelligence', 'Research', 'Silicon Valley'], f: { isFeatured: true }, h: 6, type: 'news' },
  { t: 'Stocks Rally to Record High as Chipmakers Lead Broad Tech Surge', s: 'The S&P 500 closed above 6,400 for the first time, powered by semiconductor shares and upbeat earnings guidance.', c: 'business/markets/stocks', img: IMG.candles, tags: ['Stock Market', 'Semiconductors', 'Earnings'], f: { isFeatured: true, isBreaking: true }, h: 8 },
  { t: 'Reusable Rocket Completes Record 30th Flight, Cutting Launch Costs Again', s: 'The milestone strengthens the case that orbital access is becoming routine — and cheap.', c: 'science/space', img: IMG.falcon, tags: ['Space', 'SpaceX', 'Launch'], f: { isFeatured: true }, h: 10 },
  { t: 'White House Unveils Executive Order on Federal Use of Artificial Intelligence', s: 'Agencies will be required to appoint chief AI officers and publish risk assessments for high-impact systems.', c: 'technology/artificial-intelligence/ai-policy', img: IMG.capitolDome, tags: ['Artificial Intelligence', 'White House', 'Regulation'], f: { isBreaking: true }, h: 12 },
  { t: 'Bitcoin Swings Past $120,000 as Institutional Inflows Hit a Monthly Record', s: 'Spot exchange-traded funds absorbed more than $9 billion in June, according to industry data.', c: 'business/markets/crypto', img: IMG.bitcoin, tags: ['Bitcoin', 'Crypto', 'ETFs'], f: {}, h: 14 },
  { t: 'European Leaders Agree on Joint Defense Fund at Brussels Summit', s: 'The €150 billion facility marks the bloc’s most ambitious step toward shared military procurement.', c: 'world/europe', img: IMG.prague, tags: ['European Union', 'Defense', 'Diplomacy'], f: { isFeatured: true }, h: 16 },
  { t: 'Wildfire Season Arrives Early Across the West as Drought Deepens', s: 'Fire officials in five states warn of extreme conditions weeks ahead of the historical peak.', c: 'science/climate', img: IMG.wildfire, tags: ['Climate', 'Wildfires', 'Drought'], f: { isBreaking: true }, h: 18 },
  { t: 'The Midterm Map: Ten House Races That Will Decide the Majority', s: 'Redistricting, retirements and a restless electorate have narrowed the battlefield to a handful of suburban seats.', c: 'politics/elections/2026-midterms', img: IMG.capitolGold, tags: ['Elections', 'House', 'Midterms'], f: {}, h: 22 },
  { t: 'New Foldable Phones Finally Get the Hinge Right — Mostly', s: 'We spent two weeks with this year’s crop of folding devices. Here’s what has improved and what still frustrates.', c: 'technology/gadgets', img: IMG.phone, tags: ['Smartphones', 'Reviews'], f: {}, h: 26, type: 'blog' },
  { t: 'Ransomware Gang Disrupts Hospital Networks in Three States', s: 'Emergency rooms diverted ambulances as administrators raced to restore patient-record systems.', c: 'technology/cybersecurity', img: IMG.devices, tags: ['Cybersecurity', 'Ransomware', 'Hospitals'], f: {}, h: 30 },
  { t: 'Quarterback Signs Richest Contract in NFL History Ahead of Training Camp', s: 'The five-year extension is worth up to $310 million, with $250 million guaranteed.', c: 'sports/nfl', img: IMG.stadium, tags: ['NFL', 'Contracts'], f: {}, h: 34 },
  { t: 'Finals Preview: Why This Matchup Could Redefine Modern Basketball', s: 'Two teams built on opposite philosophies meet in a series that will test pace, size and depth.', c: 'sports/nba', img: IMG.arena, tags: ['NBA', 'Playoffs'], f: {}, h: 38 },
  { t: 'Summer Film Festival Opens With a Quiet Drama That Has Critics Buzzing', s: 'A first-time director’s portrait of a fishing town is already drawing early awards talk.', c: 'culture/film', img: IMG.marquee, tags: ['Film', 'Festivals'], f: {}, h: 42 },
  { t: 'FDA Approves First Once-Yearly Shot for Preventing Heart Disease', s: 'The injection lowers LDL cholesterol by more than half in clinical trials, regulators said.', c: 'health', img: IMG.doctor, tags: ['FDA', 'Heart Health', 'Medicine'], f: { isFeatured: true }, h: 46 },
  { t: 'Opinion: America Needs a Grand Bargain on Housing, Not Another Tax Credit', s: 'Zoning reform, not subsidies, is the only lever large enough to bring prices back to earth.', c: 'opinion', img: IMG.skyline, tags: ['Housing', 'Economy'], f: {}, h: 50, type: 'opinion' },
  { t: 'Tokyo and Seoul Sign Supply-Chain Pact on Critical Minerals', s: 'The agreement aims to reduce dependence on a single supplier for battery-grade materials.', c: 'world/asia-pacific', img: IMG.paris, tags: ['Trade', 'Asia', 'Supply Chain'], f: {}, h: 56 },
  { t: 'Retail Giant Posts Surprise Profit Jump as Shoppers Trade Down', s: 'Value-seeking customers from higher-income households drove a 9 percent rise in comparable sales.', c: 'business/companies', img: IMG.chartDark, tags: ['Retail', 'Earnings'], f: {}, h: 60 },
  { t: 'How Robots Are Quietly Taking Over the Warehouse Night Shift', s: 'Automation is spreading fastest in the jobs workers least want — and that is changing the debate.', c: 'technology/artificial-intelligence', img: IMG.robot, tags: ['Artificial Intelligence', 'Automation', 'Jobs'], f: {}, h: 64 },
  { t: 'Paris Prepares for Record Tourist Season Under New Visitor Caps', s: 'City officials are testing timed-entry systems at landmarks to manage crowds.', c: 'world/europe', img: IMG.eiffel, tags: ['Travel', 'Europe'], f: {}, h: 70 },
  { t: 'Supreme Court to Hear Major Case on Social Media Moderation', s: 'The justices will decide whether states can restrict how platforms rank and remove posts.', c: 'politics/white-house', img: IMG.capitolCloud, tags: ['Supreme Court', 'Social Media', 'First Amendment'], f: {}, h: 74 },
  { t: 'Booker Shortlist Leans Into Big Novels About Small Lives', s: 'This year’s six finalists favor intimate, character-driven stories over sweeping epics.', c: 'culture/books', img: IMG.festival, tags: ['Books', 'Awards'], f: {}, h: 80 },
  { t: 'A Beginner’s Guide to Understanding How Large Language Models Work', s: 'No math degree required: the core ideas behind chatbots, explained in plain English.', c: 'technology/artificial-intelligence/generative-ai', img: IMG.android, tags: ['Artificial Intelligence', 'Explainers'], f: {}, h: 90, type: 'blog', schemaType: 'BlogPosting', faq: true },
  { t: 'Astronomers Detect Possible Signs of Water on a Nearby Exoplanet', s: 'Telescope data suggests a temperate world 40 light-years away may host a steamy atmosphere.', c: 'science/space', img: IMG.shuttle, tags: ['Space', 'Astronomy'], f: {}, h: 96 },
  { t: 'Brazil’s Election Campaign Tightens as Economy Takes Center Stage', s: 'Polls show a statistical tie, with voters citing inflation and jobs as top concerns.', c: 'world/americas', img: IMG.reporter, tags: ['Elections', 'Latin America'], f: {}, h: 104 },
];

function body(p, catName, catPath) {
  const topic = p.tags[0];
  const faq = p.faq ? `<h2>Frequently asked questions</h2><details data-type="accordion"><summary>What is a large language model?</summary><div><p>A large language model is a neural network trained on vast amounts of text to predict the next word, which lets it generate fluent responses.</p></div></details><details data-type="accordion"><summary>Do these models actually understand language?</summary><div><p>Researchers disagree. The models capture statistical structure remarkably well, but whether that amounts to understanding is an open question.</p></div></details>` : '';
  return `<p><strong>WASHINGTON —</strong> ${p.s} The development, confirmed by multiple people familiar with the matter, caps weeks of speculation and sets the stage for a consequential stretch ahead.</p>
<p>Officials and analysts said the decision reflects a broader shift in how ${topic.toLowerCase()} is being approached, with stakeholders increasingly focused on long-term outcomes rather than short-term headlines. "This is the moment many people have been waiting for," one senior official said, speaking on condition of anonymity to discuss internal deliberations.</p>
<div data-type="key-takeaways"><p><strong>Key takeaways</strong></p><ul><li><p>The move is the most significant development in ${catName.toLowerCase()} coverage this year.</p></li><li><p>Supporters argue it will deliver measurable results within 12 months.</p></li><li><p>Critics warn that implementation details remain unresolved.</p></li></ul></div>
<h2>What happened</h2>
<p>The announcement came after a series of closed-door meetings that stretched late into the evening. People briefed on the talks described a tense but productive atmosphere, with negotiators trading proposals until a framework emerged shortly before midnight.</p>
<p>According to documents reviewed by The Biz Frontier, the final agreement includes a phased timeline, new reporting requirements and an independent review mechanism designed to track progress. For more context, see our full <a href="/${catPath}">${catName} coverage</a>.</p>
<blockquote><p>"We did not get everything we wanted, but we got something that will work. That is what matters to the people we represent."</p></blockquote>
<h2>Why it matters</h2>
<p>The stakes extend well beyond the immediate news cycle. Economists, researchers and community leaders have spent years arguing that ${topic.toLowerCase()} deserves sustained attention, and many see this as a test of whether institutions can still deliver on complex, long-horizon problems.</p>
<h3>The numbers behind the story</h3>
<ul><li><p>Roughly 62 percent of respondents in a recent national survey said the issue would affect their decisions this year.</p></li><li><p>Spending in the sector has grown at an annual rate of about 7 percent since 2021.</p></li><li><p>Analysts expect the first measurable effects to appear within two quarters.</p></li></ul>
<div data-type="callout" data-variant="info"><p><strong>Context:</strong> Similar efforts in 2019 and 2022 stalled amid disagreements over funding and oversight. Supporters say this version addresses those concerns directly.</p></div>
<h2>What comes next</h2>
<p>Attention now turns to implementation. Several deadlines fall within the next 90 days, and observers will be watching closely to see whether early milestones are met. Opponents have signaled they will continue to press for changes, setting up further debate in the weeks ahead.</p>
<p>"The hard part starts now," said a policy analyst who has followed the issue for more than a decade. "Announcements are easy. Execution is where these things succeed or fail."</p>
${faq}
<p><em>The Biz Frontier correspondents contributed reporting. This story is developing and will be updated.</em></p>`;
}

async function insertTree(nodes, parent = null, created = {}) {
  for (const [i, n] of nodes.entries()) {
    const slug = n.slug || slugify(n.name);
    const path = parent ? `${parent.path}/${slug}` : slug;
    const doc = await Category.create({
      name: n.name, slug, path, order: i, color: n.color || parent?.color || '', description: n.description || `The latest ${n.name} news, analysis and features from The Biz Frontier.`,
      parent: parent?._id || null, ancestors: parent ? [...parent.ancestors, parent._id] : [], level: parent ? parent.level + 1 : 0,
      seo: { metaTitle: `${n.name} News & Analysis`, metaDescription: n.description || `The latest ${n.name} news, analysis and features from The Biz Frontier.` },
    });
    created[path] = doc;
    if (n.children) await insertTree(n.children, doc, created);
  }
  return created;
}

async function seedDemoIfEmpty() {
  if (await Post.estimatedDocumentCount()) return;
  console.log('[seed] seeding demo data…');
  await SiteSetting.findOneAndUpdate({ key: 'site' }, {
    $set: {
      siteName: 'The Biz Frontier', tagline: 'Independent journalism for a connected nation',
      defaultMetaDescription: 'The Biz Frontier delivers breaking news, in-depth analysis and original reporting on politics, business, technology, science, sports and culture.',
      titleTemplate: '%title% | %sitename%', defaultOgImage: { url: IMG.press, alt: 'The Biz Frontier' },
      social: { twitter: '@thebizfrontier', facebook: 'https://facebook.com/thebizfrontier', instagram: 'https://instagram.com/thebizfrontier', linkedin: 'https://linkedin.com/company/thebizfrontier', youtube: 'https://youtube.com/@thebizfrontier' },
      organization: { name: 'The Biz Frontier', legalName: 'The Biz Frontier Media Group, Inc.', foundingDate: '2026', sameAs: ['https://twitter.com/thebizfrontier', 'https://facebook.com/thebizfrontier'] },
      pages: [
        { title: 'About Us', slug: 'about', metaDescription: 'Learn about The Biz Frontier, our mission and our newsroom standards.', content: '<h2>Our mission</h2><p>The Biz Frontier is an independent digital newsroom dedicated to accurate, fair and fast journalism. We cover the stories that shape American life and the world beyond.</p><h2>Our standards</h2><p>Every story is reported, edited and fact-checked by professional journalists. We correct errors promptly and transparently.</p>', isPublished: true },
        { title: 'Contact', slug: 'contact', metaDescription: 'How to reach the The Biz Frontier newsroom.', content: '<h2>Reach the newsroom</h2><p>News tips: tips@thebizfrontier.example</p><p>Corrections: corrections@thebizfrontier.example</p><p>Advertising: ads@thebizfrontier.example</p>', isPublished: true },
      ],
    },
  }, { upsert: true });

  const pw = await bcrypt.hash('Editor@12345', 12);
  const admin = await User.findOne({ email: env.admin.email.toLowerCase() });
  const editor = await User.findOneAndUpdate({ email: 'editor@newsplatform.com' }, { $setOnInsert: { name: 'Maya Lin', email: 'editor@newsplatform.com', password: pw, role: ROLES.EDITOR, slug: 'maya-lin', jobTitle: 'Senior Political Correspondent', bio: 'Maya Lin covers Congress and the White House. She previously reported from Beijing and Brussels.', avatar: { url: U('1609436132311-e4b0c9370469'), alt: 'Maya Lin' }, social: { twitter: 'https://twitter.com/mayalin' } } }, { upsert: true, returnDocument: 'after' });
  const author = await User.findOneAndUpdate({ email: 'author@newsplatform.com' }, { $setOnInsert: { name: 'Daniel Brooks', email: 'author@newsplatform.com', password: await bcrypt.hash('Author@12345', 12), role: ROLES.AUTHOR, slug: 'daniel-brooks', jobTitle: 'Technology Reporter', bio: 'Daniel Brooks writes about artificial intelligence, chips and the business of Silicon Valley.', avatar: { url: U('1507003211169-0a1dd7228f2d'), alt: 'Daniel Brooks' } } }, { upsert: true, returnDocument: 'after' });
  await User.updateOne({ _id: admin._id }, { $set: { jobTitle: 'Editor-in-Chief', avatar: { url: U('1507003211169-0a1dd7228f2d'), alt: env.admin.name } } });

  await Category.deleteMany({});
  const cats = await insertTree(CATEGORIES);
  const tagMap = {};
  for (const name of [...new Set(POSTS.flatMap((p) => p.tags))]) tagMap[name] = await Tag.create({ name, slug: slugify(name) });

  const writers = [editor, author, admin];
  for (const [i, p] of POSTS.entries()) {
    const cat = cats[p.c];
    const rootName = cats[p.c.split('/')[0]].name;
    const { html, toc } = buildToc(sanitizeHtml(body(p, cat.name, cat.path)));
    const rt = readingTime(html);
    const when = new Date(Date.now() - p.h * 3600 * 1000);
    const w = p.c.startsWith('technology') ? author : writers[i % 3];
    await Post.create({
      title: p.t, slug: slugify(p.t), subtitle: p.s, excerpt: excerptOf(p.s, 200), content: html, toc, wordCount: rt.words, readingTime: rt.minutes,
      featuredImage: { url: p.img, alt: p.t, caption: `${p.t.split(' ').slice(0, 6).join(' ')}…`, credit: 'Unsplash', width: 1600, height: 900 },
      category: cat._id, tags: p.tags.map((t) => tagMap[t]._id), author: w._id, type: p.type || 'news', status: POST_STATUS.PUBLISHED,
      publishedAt: when, createdAt: when, isFeatured: !!p.f.isFeatured, isBreaking: !!p.f.isBreaking, isPinned: !!p.f.isPinned, views: Math.round(5000 / (i + 1)) * 3,
      seo: {
        metaTitle: p.t.length > 60 ? `${p.t.slice(0, 57)}…` : p.t, metaDescription: p.s.slice(0, 158), focusKeyword: p.tags[0].toLowerCase(),
        schemaType: p.schemaType || (p.type === 'blog' ? 'BlogPosting' : 'NewsArticle'),
        faq: p.faq ? [{ question: 'What is a large language model?', answer: 'A neural network trained on vast amounts of text to predict the next word.' }, { question: 'Do these models actually understand language?', answer: 'Researchers disagree; it remains an open question.' }] : [],
      },
      revisions: [{ title: p.t, content: html, editor: w._id, editorName: w.name, note: 'Imported', createdAt: when }],
    });
    void rootName;
  }
  // One draft and one in-review post for the editorial workflow.
  await Post.create({ title: 'Draft: Inside the Newsroom’s New Fact-Checking Desk', slug: 'draft-inside-the-newsrooms-fact-checking-desk', content: '<p>Work in progress.</p>', category: cats.opinion._id, author: author._id, status: POST_STATUS.DRAFT, wordCount: 3 });
  await Post.create({ title: 'Chip Export Rules Tighten Again, Industry Braces for Impact', slug: 'chip-export-rules-tighten-again', content: '<p>Awaiting editor review.</p>', category: cats['technology/artificial-intelligence/ai-policy']._id, author: author._id, status: POST_STATUS.IN_REVIEW, wordCount: 3 });
  console.log(`[seed] created ${Object.keys(cats).length} categories and ${POSTS.length + 2} posts`);
}

module.exports = { seedDemoIfEmpty };
