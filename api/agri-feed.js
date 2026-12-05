const RSS_URL =
  'https://news.google.com/rss/search?q=Bihar+agriculture+OR+maize+farmers+OR+MSP+India&hl=en-IN&gl=IN&ceid=IN:en';

function decodeEntities(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseRssItems(xml = '', limit = 6) {
  const items = [];
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const block of itemMatches.slice(0, limit)) {
    const title = decodeEntities((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
    const link = decodeEntities((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '');
    const pubDate = decodeEntities((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '');
    const source = decodeEntities((block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || 'Google News');
    if (title && link) {
      items.push({ title, link, pubDate, source });
    }
  }
  return items;
}

export default async function handler(req, res) {
  try {
    const resp = await fetch(RSS_URL, {
      headers: { 'User-Agent': 'FasalLoop/1.0' },
    });
    if (!resp.ok) {
      throw new Error(`Feed HTTP ${resp.status}`);
    }
    const xml = await resp.text();
    const items = parseRssItems(xml, 6);
    return res.status(200).json({
      ok: true,
      source: 'live-rss',
      fetchedAt: new Date().toISOString(),
      items,
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      source: 'unavailable',
      error: err.message || 'Live news feed unreachable',
      items: [],
    });
  }
}
