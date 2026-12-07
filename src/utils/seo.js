const DEFAULT_TITLE = 'MyMovies — Suivez, notez et découvrez vos films & séries';
const DEFAULT_DESCRIPTION =
  'Découvrez, suivez et notez vos films et séries préférés sur MyMovies. Gérez votre bibliothèque, votre historique de visionnage, vos sagas et vos alertes de sorties.';
const DEFAULT_IMAGE = 'https://mymovies.charlesmassuard.com/og-image.png';

const setMeta = (attr, key, content) => {
  if (!content) return;
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

export const updateCanonical = (href) => {
  if (!href) return;
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
};

export function updatePageMeta({ title, description, image, url } = {}) {
  const fullTitle = title ? `${title} · MyMovies` : DEFAULT_TITLE;
  const desc = description || DEFAULT_DESCRIPTION;
  const img = image || DEFAULT_IMAGE;
  const canonicalUrl = url || `${window.location.origin}${window.location.pathname}`;

  document.title = fullTitle;
  updateCanonical(canonicalUrl);
  setMeta('name', 'description', desc);
  setMeta('property', 'og:title', fullTitle);
  setMeta('property', 'og:description', desc);
  setMeta('property', 'og:image', img);
  setMeta('property', 'og:url', canonicalUrl);
  setMeta('name', 'twitter:title', fullTitle);
  setMeta('name', 'twitter:description', desc);
  setMeta('name', 'twitter:image', img);
}
