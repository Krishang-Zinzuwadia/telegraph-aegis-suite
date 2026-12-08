import { fetchJson } from '../utils.mjs';

function makeBrief(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= 80) return clean;
  return clean.slice(0, 77).trimEnd() + '...';
}

export async function handleNewsSearch(params) {
  const query = String(params.query || params.q || '').trim();
  if (!query) {
    return {
      statusCode: 400,
      body: { error: { code: 'MISSING_QUERY', message: 'A search query is required.' } },
    };
  }

  let articles = [];
  let sourceName = 'gdelt-doc-v2';

  // Primary: GDELT 2.0 Global News Doc API (free, keyless, global real-time coverage)
  try {
    const gdeltUrl = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=artlist&maxrecords=6&format=json&sort=datedesc`;
    const data = await fetchJson(gdeltUrl, { timeoutMs: 7000 });
    if (Array.isArray(data?.articles) && data.articles.length > 0) {
      articles = data.articles.map((a) => ({
        title: a.title,
        url: a.url,
        domain: a.domain,
        published: a.seendate,
      }));
    }
  } catch {
    // Fall back to Hacker News Algolia
  }

  // Fallback: HN Algolia Search API
  if (articles.length === 0) {
    try {
      sourceName = 'hn-algolia';
      const hn = await fetchJson(
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=6`,
        { timeoutMs: 6000 }
      );
      articles = (hn?.hits || [])
        .filter((h) => h.title && (h.url || h.objectID))
        .map((h) => ({
          title: h.title,
          url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
          domain: h.url ? new URL(h.url).hostname : 'news.ycombinator.com',
          published: h.created_at,
        }));
    } catch (err) {
      return {
        statusCode: 502,
        body: { error: { code: 'NEWS_UPSTREAM_ERROR', message: err.message } },
      };
    }
  }

  const sources = articles.map((a) => a.url).filter(Boolean);
  const answer =
    articles.length > 0
      ? articles.map((a, i) => `${i + 1}. ${a.title} (${a.domain})`).join(' | ')
      : `No recent news articles found for "${query}".`;
  const brief =
    articles.length > 0
      ? makeBrief(`${articles[0].title}`)
      : makeBrief(`No recent news articles found for ${query}.`);

  return {
    statusCode: 200,
    body: {
      query,
      answer,
      result_count: articles.length,
      sources,
      brief,
      articles,
      provider: sourceName,
      as_of: new Date().toISOString(),
    },
  };
}
