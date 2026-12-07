const escapeHtml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const replaceMeta = (html, attr, key, value) => {
  const safe = escapeHtml(value);
  const regex = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")([^"]*)("[^>]*>)`, 'i');
  if (regex.test(html)) {
    return html.replace(regex, `$1${safe}$3`);
  }
  return html;
};

export default async (request, context) => {
  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const url = new URL(request.url);
  const match = url.pathname.match(/^\/(movie|serie|person|director)\/(\d+)/);
  if (!match) {
    return response;
  }

  const [, rawType, id] = match;
  const apiBase = Deno.env.get('VITE_API_BASE_URL') || Deno.env.get('API_BASE_URL');
  if (!apiBase) {
    return response;
  }

  const endpoint =
    rawType === 'movie'
      ? `${apiBase}/movies/${id}`
      : rawType === 'serie'
      ? `${apiBase}/series/${id}`
      : `${apiBase}/person/${id}`;

  try {
    const apiRes = await fetch(endpoint, {
      headers: { Accept: 'application/json', 'Accept-Language': 'fr-FR' }
    });
    if (!apiRes.ok) return response;
    const data = await apiRes.json();

    const name = data.title || data.name;
    if (!name) return response;

    const year = (data.release_date || data.first_air_date || '').split('-')[0];
    const title = year ? `${name} (${year}) · MyMovies` : `${name} · MyMovies`;
    const rawDesc = data.overview || data.biography || `Découvrez ${name} sur MyMovies.`;
    const description = rawDesc.length > 200 ? `${rawDesc.slice(0, 197)}...` : rawDesc;

    let image = 'https://mymovies.charlesmassuard.com/og-image.png';
    if (data.backdrop_path) {
      image = `https://image.tmdb.org/t/p/w1280${data.backdrop_path}`;
    } else if (data.poster_path) {
      image = `https://image.tmdb.org/t/p/w780${data.poster_path}`;
    } else if (data.profile_path) {
      image = `https://image.tmdb.org/t/p/w500${data.profile_path}`;
    }

    let html = await response.text();
    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`);
    html = replaceMeta(html, 'name', 'description', description);
    html = replaceMeta(html, 'property', 'og:title', title);
    html = replaceMeta(html, 'property', 'og:description', description);
    html = replaceMeta(html, 'property', 'og:image', image);
    html = replaceMeta(html, 'property', 'og:url', url.href);
    html = replaceMeta(html, 'name', 'twitter:title', title);
    html = replaceMeta(html, 'name', 'twitter:description', description);
    html = replaceMeta(html, 'name', 'twitter:image', image);

    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(html, { status: response.status, headers });
  } catch {
    return response;
  }
};
