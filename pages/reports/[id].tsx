import React, { useState } from 'react';
import type { GetServerSideProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import Header from '../../components/editorial/Header';
import MenuDrawer from '../../components/editorial/MenuDrawer';
import { supabase } from '../../lib/supabaseClient';
import { useLanguage } from '../../context/LanguageContext';
import { extractReportIdFromParam, getReportUrl } from '../../lib/slug';

const SITE_URL = 'https://walcord.com';

function stripText(input?: string | null): string {
  if (!input) return '';
  return String(input).replace(/\s+/g, ' ').trim();
}

function parseAuthors(authorName?: string | null) {
  if (!authorName || typeof authorName !== 'string') {
    return [{ '@type': 'Organization', name: 'WALCORD' }];
  }

  const names = authorName
    .split(/,|&|\+|\/|\band\b|\by\b/i)
    .map((n) => n.trim())
    .filter(Boolean);

  if (!names.length) {
    return [{ '@type': 'Organization', name: 'WALCORD' }];
  }

  return names.map((name) => ({
    '@type': 'Person',
    name,
  }));
}

interface ReportDetailProps {
  report: any | null;
  photos: any[];
  canonicalUrl: string;
}

export const getServerSideProps: GetServerSideProps<ReportDetailProps> = async (ctx) => {
  const rawParam = String(ctx.params?.id || '');
  const reportId = extractReportIdFromParam(rawParam);

  if (!reportId) {
    return { notFound: true };
  }

  const [{ data: report, error: reportError }, { data: photos }] = await Promise.all([
    supabase.from('reports').select('*').eq('id', reportId).maybeSingle(),
    supabase
      .from('report_photos')
      .select('*')
      .eq('report_id', reportId)
      .order('display_order', { ascending: true }),
  ]);

  if (reportError || !report) {
    return { notFound: true };
  }

  const canonicalPath = getReportUrl(report);
  const currentPath = `/reports/${rawParam}`;

  if (report.slug && currentPath !== canonicalPath) {
    return {
      redirect: {
        destination: canonicalPath,
        permanent: true,
      },
    };
  }

  if (ctx.res) {
    ctx.res.setHeader(
      'Cache-Control',
      'public, s-maxage=300, stale-while-revalidate=86400'
    );
  }

  return {
    props: {
      report,
      photos: photos || [],
      canonicalUrl: `${SITE_URL}${canonicalPath}`,
    },
  };
};

export default function ReportDetail({ report, photos = [], canonicalUrl }: ReportDetailProps) {
  const { language, t } = useLanguage();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  if (!report) {
    return (
      <div className="min-h-[100dvh] flex flex-col justify-center items-center gap-6 bg-white">
        <p className="text-xs tracking-[0.2em] uppercase text-gray-900">
          {t('not_found')}
        </p>
        <Link href="/" className="text-[10px] uppercase tracking-widest border-b border-black pb-1">
          {t('back')}
        </Link>
      </div>
    );
  }

  const getLocalizedField = (fieldName: string) => {
    const langKey = language ? language.toLowerCase() : 'fr';

    if (langKey === 'en') {
      return (
        report[fieldName] ||
        report[`${fieldName}_en`] ||
        report[`${fieldName}_fr`] ||
        ''
      );
    }

    return (
      report[`${fieldName}_${langKey}`] ||
      report[fieldName] ||
      report[`${fieldName}_fr`] ||
      ''
    );
  };

  const localizedTitle = getLocalizedField('title');
  const localizedSubtitle = getLocalizedField('subtitle');
  const localizedContent = getLocalizedField('content');

  const dateSource = report.published_at || report.created_at;
  const date = dateSource ? new Date(dateSource) : new Date();
  const fallbackDate = `${date.toLocaleString('en-US', { month: 'short' })}. ${date
    .getFullYear()
    .toString()
    .slice(2)}'`.toUpperCase();
  const finalDate = report.display_date || fallbackDate;

  const publishedIso = dateSource ? new Date(dateSource).toISOString() : undefined;
  const modifiedIso = report.updated_at
    ? new Date(report.updated_at).toISOString()
    : publishedIso;

  const authors = parseAuthors(report.author_name);

  const ogImage =
    report.cover_horizontal_url ||
    report.cover_url ||
    report.cover_vertical_url ||
    `${SITE_URL}/logo.png`;

  const metaDescription =
    stripText(localizedSubtitle) ||
    stripText(localizedContent).slice(0, 160) ||
    `${localizedTitle} — WALCORD`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    headline: localizedTitle,
    description: metaDescription,
    image: [ogImage],
    datePublished: publishedIso,
    dateModified: modifiedIso,
    author: authors,
    publisher: {
      '@type': 'Organization',
      name: 'WALCORD',
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/logo.png`,
      },
    },
  };

  const paragraphs = localizedContent
    ? localizedContent.split(/\n\s*\n/).filter((p: string) => p.trim() !== '')
    : [];

  const renderParagraph = (text: string, key: string | number) => {
    const colonIndex = text.indexOf(' : ');

    if (colonIndex !== -1 && text.substring(0, colonIndex).split(' ').length < 15) {
      const speaker = text.substring(0, colonIndex).trim();
      const statement = text.substring(colonIndex + 3).trim();

      return (
        <div key={key} className="mb-10 text-left">
          <div className="flex items-center gap-3 mb-3">
            <span className="w-5 h-[1px] bg-black" />
            <span className="font-sans font-bold text-[11px] md:text-xs tracking-[0.2em] uppercase text-black">
              {speaker}
            </span>
          </div>

          <blockquote className="whitespace-pre-line text-gray-900 font-serif border-l border-black/30 pl-4 md:pl-6 py-0.5 text-base md:text-lg leading-relaxed">
            {statement}
          </blockquote>
        </div>
      );
    }

    return (
      <p
        key={key}
        className="mb-6 whitespace-pre-line text-justify md:text-left text-gray-800 font-serif text-base md:text-lg leading-relaxed"
      >
        {text}
      </p>
    );
  };

  const renderPhotoBlock = (block: any[], key: string) => {
    if (block.length === 2) {
      return (
        <div key={key} className="max-w-6xl mx-auto px-4 md:px-12 my-10 md:my-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
            {block.map((photo) => (
              <div key={photo.id} className="w-full">
                <img
                  src={photo.image_url}
                  alt={localizedTitle || 'Report shot'}
                  className="w-full h-auto object-cover"
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div key={key} className="w-full max-w-5xl mx-auto px-4 md:px-12 my-10 md:my-16">
        <div className="w-full">
          <img
            src={block[0].image_url}
            alt={localizedTitle || 'Report shot'}
            className="w-full h-auto object-cover"
            loading="lazy"
          />
        </div>
      </div>
    );
  };

  const renderEditorialStream = () => {
    if (!paragraphs.length && !photos.length) return null;

    if (!photos.length) {
      return (
        <div className="max-w-2xl mx-auto px-6 md:px-0 my-10 md:my-16 font-serif text-gray-900 leading-relaxed text-base md:text-lg">
          {paragraphs.map((p: string, idx: number) => renderParagraph(p, idx))}
        </div>
      );
    }

    const photoBlocks: any[][] = [];
    let i = 0;
    while (i < photos.length) {
      if (i + 1 < photos.length && i % 3 === 1) {
        photoBlocks.push(photos.slice(i, i + 2));
        i += 2;
      } else {
        photoBlocks.push([photos[i]]);
        i += 1;
      }
    }

    if (!paragraphs.length) {
      return (
        <div className="w-full space-y-12 my-12">
          {photoBlocks.map((block, idx) => renderPhotoBlock(block, `photo-standalone-${idx}`))}
        </div>
      );
    }

    const stream: React.ReactNode[] = [];
    const totalParagraphs = paragraphs.length;
    const totalBlocks = photoBlocks.length;
    let blockIdx = 0;

    paragraphs.forEach((paragraph: string, pIdx: number) => {
      stream.push(
        <div
          key={`text-seg-${pIdx}`}
          className="max-w-2xl mx-auto px-6 md:px-0 my-8 md:my-12 font-serif text-gray-900 leading-relaxed text-base md:text-lg selection:bg-black selection:text-white"
        >
          {renderParagraph(paragraph, pIdx)}
        </div>
      );

      const remainingParagraphs = totalParagraphs - pIdx;
      const remainingBlocks = totalBlocks - blockIdx;

      if (remainingBlocks > 0) {
        const blocksForThisStep = Math.ceil(remainingBlocks / remainingParagraphs);

        for (let b = 0; b < blocksForThisStep && blockIdx < totalBlocks; b++) {
          stream.push(renderPhotoBlock(photoBlocks[blockIdx], `photo-seg-${pIdx}-${blockIdx}`));
          blockIdx++;
        }
      }
    });

    return stream;
  };

  return (
    <div className="min-h-[100dvh] bg-white text-black font-sans selection:bg-black selection:text-white">
      <Head>
        <title>{localizedTitle ? `${localizedTitle} — WALCORD` : 'WALCORD'}</title>
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={canonicalUrl} />

        <meta property="og:type" content="article" />
        <meta property="og:site_name" content="WALCORD" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content={localizedTitle ? `${localizedTitle} — WALCORD` : 'WALCORD'} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:image" content={ogImage} />
        <meta property="og:image:alt" content={localizedTitle || 'WALCORD'} />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={localizedTitle ? `${localizedTitle} — WALCORD` : 'WALCORD'} />
        <meta name="twitter:description" content={metaDescription} />
        <meta name="twitter:image" content={ogImage} />

        {publishedIso && (
          <meta property="article:published_time" content={publishedIso} />
        )}
        {authors.map((a, idx) =>
          a['@type'] === 'Person' ? (
            <meta key={`author-${idx}`} property="article:author" content={a.name} />
          ) : null
        )}

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </Head>

      <Header onOpenMenu={() => setIsMenuOpen(true)} />
      <MenuDrawer isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

      <main className="pt-24 md:pt-32 pb-32 md:pb-40">
        <section className="w-full px-4 md:px-12 max-w-screen-2xl mx-auto mb-12 md:mb-20">
          <div className="w-full relative">
            <picture>
              <source
                media="(min-width: 768px)"
                srcSet={report.cover_horizontal_url || report.cover_url}
              />
              <img
                src={report.cover_vertical_url || report.cover_url}
                alt={localizedTitle}
                className="w-full h-auto max-h-[85vh] object-cover"
              />
            </picture>
          </div>

          <div className="mt-8 md:mt-16 flex flex-col items-center text-center px-4 max-w-4xl mx-auto">
            <span className="text-[9px] md:text-[10px] tracking-[0.3em] uppercase text-gray-400 mb-6 font-light">
              REPORT — {finalDate}
              {report.author_name ? ` — ${report.author_name}` : ''}
            </span>

            <h1 className="text-4xl md:text-7xl font-serif font-normal text-gray-900 tracking-tight leading-[1.1]">
              {localizedTitle}
            </h1>

            {localizedSubtitle && (
              <p className="mt-4 md:mt-6 text-sm md:text-lg font-serif italic text-gray-600 tracking-wide max-w-2xl leading-relaxed">
                {localizedSubtitle}
              </p>
            )}
          </div>
        </section>

        <section className="w-full">{renderEditorialStream()}</section>
      </main>
    </div>
  );
}