export function slugify(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getArticleUrl(article: {
  id: string;
  slug?: string | null;
  title?: string | null;
}): string {
  const cleanSlug = article.slug ? slugify(article.slug) : '';
  const fallbackSlug = cleanSlug || slugify(article.title || '');
  return fallbackSlug ? `/articles/${fallbackSlug}--${article.id}` : `/articles/${article.id}`;
}

export function extractArticleIdFromParam(param: string): string {
  if (!param) return '';
  const match = param.match(
    /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
  );
  return match ? match[1] : param;
}