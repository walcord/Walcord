export function slugify(input: string): string {
  if (!input) return '';

  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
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

export function getCampaignUrl(campaign: {
  id: string;
  slug?: string | null;
  title?: string | null;
  subjects?: string | null;
}): string {
  const base = campaign.slug
    ? slugify(campaign.slug)
    : slugify([campaign.title, campaign.subjects].filter(Boolean).join(' '));
  return base ? `/campaigns/${base}--${campaign.id}` : `/campaigns/${campaign.id}`;
}

export function extractCampaignIdFromParam(param: string): string {
  return extractArticleIdFromParam(param);
}

export function getReportUrl(report: {
  id: string;
  slug?: string | null;
  title?: string | null;
}): string {
  const cleanSlug = report.slug ? slugify(report.slug) : '';
  const fallbackSlug = cleanSlug || slugify(report.title || '');
  return fallbackSlug ? `/reports/${fallbackSlug}--${report.id}` : `/reports/${report.id}`;
}

export function extractReportIdFromParam(param: string): string {
  return extractArticleIdFromParam(param);
}