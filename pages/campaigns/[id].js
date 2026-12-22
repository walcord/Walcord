import React, { useState } from 'react';
import Head from 'next/head';
import Header from '../../components/editorial/Header';
import MenuDrawer from '../../components/editorial/MenuDrawer';
import { supabase } from '../../lib/supabaseClient';
import { useLanguage } from '../../context/LanguageContext';
import { extractCampaignIdFromParam, getCampaignUrl } from '../../lib/slug';

const SITE_URL = 'https://walcord.com';

function parseAuthors(authorName) {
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

function stripText(input) {
  if (!input) return '';
  return String(input).replace(/\s+/g, ' ').trim();
}

export async function getServerSideProps({ params, query, res }) {
  const rawParam = Array.isArray(params?.id) ? params.id[0] : params?.id || '';
  const campaignId = extractCampaignIdFromParam(rawParam);

  if (!campaignId) {
    return { notFound: true };
  }

  const [{ data: campaign, error: campaignError }, { data: photos }] = await Promise.all([
    supabase.from('campaigns').select('*').eq('id', campaignId).single(),
    supabase
      .from('campaign_photos')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('display_order', { ascending: true }),
  ]);

  if (campaignError || !campaign) {
    return { notFound: true };
  }

  const langParam = typeof query?.lang === 'string' ? query.lang.toLowerCase() : '';
  const localizedTitleForUrl =
    (langParam && campaign[`title_${langParam}`]) || campaign.title || '';
  const localizedSubjectsForUrl =
    (langParam && campaign[`subjects_${langParam}`]) || campaign.subjects || '';

  const canonicalPath = getCampaignUrl({
    ...campaign,
    title: localizedTitleForUrl,
    subjects: localizedSubjectsForUrl,
  });

  const expectedSlugSegment = canonicalPath.replace(/^\/campaigns\//, '');
  if (rawParam !== expectedSlugSegment) {
    return {
      redirect: {
        destination: canonicalPath,
        permanent: true,
      },
    };
  }

  if (res) {
    res.setHeader(
      'Cache-Control',
      'public, s-maxage=300, stale-while-revalidate=86400'
    );
  }

  return {
    props: {
      campaign,
      photos: photos || [],
      canonicalUrl: `${SITE_URL}${canonicalPath}`,
    },
  };
}

export default function CampaignDetail({ campaign, photos = [], canonicalUrl }) {
  const { language, t } = useLanguage();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  if (!campaign) {
    return (
      <div className="min-h-[100dvh] flex justify-center items-center bg-white">
        <p className="text-xs tracking-[0.2em] uppercase text-gray-900">{t('not_found')}</p>
      </div>
    );
  }

  const getLocalizedField = (fieldName) => {
    const langKey = language ? language.toLowerCase() : 'fr';

    if (langKey === 'en') {
      return (
        campaign[fieldName] ||
        campaign[`${fieldName}_en`] ||
        campaign[`${fieldName}_fr`] ||
        ''
      );
    }

    return (
      campaign[`${fieldName}_${langKey}`] ||
      campaign[fieldName] ||
      campaign[`${fieldName}_fr`] ||
      ''
    );
  };

  const localizedTitle = getLocalizedField('title');
  const localizedSubtitle = getLocalizedField('subtitle');
  const localizedInterview = getLocalizedField('interview');
  const localizedSubjects = getLocalizedField('subjects');
  const localizedCredits = getLocalizedField('credits');
  const localizedAcknowledgments = getLocalizedField('acknowledgments');

  const dateSource = campaign.published_at || campaign.created_at;
  const date = dateSource ? new Date(dateSource) : new Date();
  const fallbackDate = `${date.toLocaleString('en-US', { month: 'short' })}. ${date
    .getFullYear()
    .toString()
    .slice(2)}'`.toUpperCase();
  const finalDate = campaign.display_date || fallbackDate;

  const ogImage =
    campaign.cover_horizontal_url ||
    campaign.cover_url ||
    campaign.cover_vertical_url ||
    `${SITE_URL}/og-default.jpg`;

  const metaDescription =
    stripText(localizedSubtitle) ||
    stripText(
      [localizedTitle, localizedSubjects, 'WALCORD editorial campaign']
        .filter(Boolean)
        .join(' — ')
    ).slice(0, 160);

  const publishedIso = dateSource ? new Date(dateSource).toISOString() : undefined;
  const modifiedIso = campaign.updated_at
    ? new Date(campaign.updated_at).toISOString()
    : publishedIso;

  const authors = parseAuthors(campaign.author_name);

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
    },
  };

  const paragraphs = localizedInterview
    ? localizedInterview.split(/\n\s*\n/).filter((p) => p.trim() !== '')
    : [];

  const renderParagraph = (text, key) => {
    const colonIndex = text.indexOf(' : ');
    if (colonIndex !== -1) {
      const question = text.substring(0, colonIndex).trim();
      const answer = text.substring(colonIndex + 3).trim();

      return (
        <div key={key} className="mb-8 text-left">
          <span className="block font-sans font-semibold text-xs md:text-sm tracking-wider uppercase text-black mb-1.5">
            {question}
          </span>
          <p className="whitespace-pre-line text-gray-800 font-serif">{answer}</p>
        </div>
      );
    }

    return (
      <p
        key={key}
        className="mb-6 whitespace-pre-line text-justify md:text-left text-gray-800 font-serif"
      >
        {text}
      </p>
    );
  };

  const renderEditorialStream = () => {
    if (!paragraphs.length && !photos.length) return null;

    if (!photos.length) {
      return (
        <div className="max-w-2xl mx-auto px-6 md:px-0 my-10 md:my-16 font-serif text-gray-900 leading-relaxed text-base md:text-lg">
          {paragraphs.map((p, idx) => renderParagraph(p, idx))}
        </div>
      );
    }

    const photoBlocks = [];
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

    const totalBlocks = photoBlocks.length;
    const totalParagraphs = paragraphs.length;
    const numSegments = totalBlocks + 1;

    const baseItemsPerSegment = Math.floor(totalParagraphs / numSegments);
    const remainder = totalParagraphs % numSegments;

    const stream = [];
    let pIdx = 0;

    for (let s = 0; s < numSegments; s++) {
      const count = baseItemsPerSegment + (s < remainder ? 1 : 0);

      if (count > 0 && pIdx < totalParagraphs) {
        const textChunk = paragraphs.slice(pIdx, pIdx + count);
        pIdx += count;

        stream.push(
          <div
            key={`text-seg-${s}`}
            className="max-w-2xl mx-auto px-6 md:px-0 my-10 md:my-16 font-serif text-gray-900 leading-relaxed text-base md:text-lg selection:bg-black selection:text-white"
          >
            {textChunk.map((p, idx) => renderParagraph(p, `${s}-${idx}`))}
          </div>
        );
      }

      if (s < totalBlocks) {
        const block = photoBlocks[s];

        if (block.length === 2) {
          stream.push(
            <div key={`photo-pair-${s}`} className="max-w-6xl mx-auto px-4 md:px-12 my-12 md:my-20">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
                {block.map((photo) => (
                  <div key={photo.id} className="w-full">
                    <img
                      src={photo.image_url}
                      alt={localizedTitle || 'Editorial shot'}
                      className="w-full h-auto object-cover"
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        } else {
          stream.push(
            <div
              key={`photo-single-${s}-${block[0].id}`}
              className="w-full max-w-5xl mx-auto px-4 md:px-12 my-12 md:my-20"
            >
              <div className="w-full">
                <img
                  src={block[0].image_url}
                  alt={localizedTitle || 'Editorial shot'}
                  className="w-full h-auto object-cover"
                  loading="lazy"
                />
              </div>
            </div>
          );
        }
      }
    }

    return stream;
  };

  return (
    <div className="min-h-[100dvh] bg-white text-black font-sans selection:bg-black selection:text-white">
      <Head>
        <title>{localizedTitle} — WALCORD</title>
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={canonicalUrl} />

        <meta property="og:type" content="article" />
        <meta property="og:site_name" content="WALCORD" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content={`${localizedTitle} — WALCORD`} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:image" content={ogImage} />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${localizedTitle} — WALCORD`} />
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
        {/* HERO PORTADA */}
        <section className="w-full px-4 md:px-12 max-w-screen-2xl mx-auto mb-12 md:mb-20">
          <div className="w-full relative">
            <picture>
              <source
                media="(min-width: 768px)"
                srcSet={campaign.cover_horizontal_url || campaign.cover_url}
              />
              <img
                src={campaign.cover_url}
                alt={localizedTitle}
                className="w-full h-auto max-h-[85vh] object-cover"
              />
            </picture>
          </div>

          <div className="mt-8 md:mt-16 flex flex-col items-center text-center px-4 max-w-4xl mx-auto">
            <span className="text-[9px] md:text-[10px] tracking-[0.3em] uppercase text-gray-400 mb-6 font-light">
              {finalDate} {localizedSubjects && `— ${localizedSubjects}`}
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

        {/* INTERVIEW STREAM */}
        <section className="w-full">{renderEditorialStream()}</section>

        {/* CRÉDITOS Y AGRADECIMIENTOS EDITORIALES */}
        {(localizedCredits || localizedAcknowledgments) && (
          <section className="max-w-4xl mx-auto px-6 md:px-12 mt-20 md:mt-28">
            <div className="border-t border-gray-200 pt-12 md:pt-16 flex flex-col items-center text-center space-y-8">
              {localizedCredits && (
                <div className="text-[9px] md:text-[10px] tracking-[0.28em] uppercase text-gray-500 font-light leading-[2.2] whitespace-pre-line">
                  {localizedCredits}
                </div>
              )}

              {localizedAcknowledgments && (
                <p className="text-[9px] md:text-[10px] tracking-[0.3em] uppercase text-gray-400 font-light leading-relaxed max-w-2xl whitespace-pre-line">
                  {localizedAcknowledgments}
                </p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}