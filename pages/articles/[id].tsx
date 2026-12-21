import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import Header from '../../components/editorial/Header';
import MenuDrawer from '../../components/editorial/MenuDrawer';
import { useLanguage } from '../../context/LanguageContext';
import { supabase } from '../../lib/supabaseClient';

/**
 * Convierte únicamente *cursiva* en nodos React <em>.
 */
function renderItalicText(text: string): React.ReactNode[] {
  if (!text) return [];

  const parts = text.split(/(\*[^*\n]+\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={`it-${index}`} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={`txt-${index}`}>{part}</React.Fragment>;
  });
}

/**
 * Evita que ?, !, : o ; queden solos en la línea siguiente (especialmente en francés).
 */
function bindFrenchPunctuation(text: string): string {
  return text
    .replace(/\s*\n+\s*([?!:;])/g, '\u00A0$1')
    .replace(/[ \t]+([?!:;])/g, '\u00A0$1');
}

/**
 * Evita cortes feos en subtítulos tipo "Jeu. 26 Nov - ÉCOLE DE DANSE DE L'OPÉRA NATIONAL DE PARIS".
 */
function formatSubtitle(text: string): string {
  if (!text) return '';

  const bound = bindFrenchPunctuation(text.trim())
    .replace(/\s+-\s+/g, '\u00A0-\u00A0')
    .replace(/\s+–\s+/g, '\u00A0–\u00A0');

  const parts = bound.split(/\s+/);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1];
    if (last.length <= 7 && bound.length <= 90) {
      parts[parts.length - 2] = `${parts[parts.length - 2]}\u00A0${last}`;
      parts.pop();
    }
  }

  return parts.join(' ');
}

export default function ArticleDetail() {
  const router = useRouter();
  const { id } = router.query;
  const { language, t } = useLanguage();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [article, setArticle] = useState<any>(null);
  const [photos, setPhotos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    const fetchArticleData = async () => {
      // 1. First fetch from 'articles' table (where existing content lives)
      let { data: articleData } = await supabase
        .from('articles')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      // 2. Fallback to 'interviews' table if not found in 'articles'
      if (!articleData) {
        const { data: interviewData } = await supabase
          .from('interviews')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (interviewData) {
          articleData = interviewData;
        }
      }

      // 3. Fetch associated gallery photos
      const { data: photosData } = await supabase
        .from('article_photos')
        .select('*')
        .eq('article_id', id)
        .order('display_order', { ascending: true });

      if (articleData) {
        setArticle(articleData);
      }

      if (photosData && photosData.length > 0) {
        setPhotos(photosData);
      }

      setLoading(false);
    };

    fetchArticleData();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-white flex justify-center items-center">
        <span className="text-[10px] tracking-[0.2em] uppercase text-gray-400 animate-pulse">
          {t('loading')}
        </span>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-[100dvh] bg-white flex flex-col justify-center items-center gap-6">
        <span className="text-[10px] tracking-[0.2em] uppercase text-gray-900">
          {t('not_found')}
        </span>
        <Link href="/" className="text-[10px] uppercase tracking-widest border-b border-black pb-1">
          {t('back')}
        </Link>
      </div>
    );
  }

  const getLocalizedField = (fieldName: string) => {
    const langKey = language ? language.toLowerCase() : 'fr';
    if (langKey === 'en') {
      return article[fieldName] || article[`${fieldName}_en`] || article[`${fieldName}_fr`] || '';
    }
    return article[`${fieldName}_${langKey}`] || article[fieldName] || article[`${fieldName}_fr`] || '';
  };

  const localizedTitle = getLocalizedField('title');
  const localizedSubtitle = getLocalizedField('subtitle');
  const localizedContent = getLocalizedField('content');

  const date = new Date(article.created_at);
  const fallbackDate = date
    .toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
    .toUpperCase();
  const finalDate = article.display_date || fallbackDate;

  // Split content by paragraph line breaks
  const paragraphs = localizedContent
    ? localizedContent.split(/\n+/).filter((p: string) => p.trim() !== '')
    : [];

  const siteUrl = 'https://walcord.com';
  const articleImage =
    article.cover_horizontal_url || article.cover_url || article.cover_vertical_url;

  const newsArticleSchema = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: localizedTitle,
    description: localizedSubtitle || localizedTitle,
    image: articleImage ? [articleImage] : [],
    datePublished: article.created_at,
    dateModified: article.updated_at || article.created_at,
    author: [
      {
        '@type': 'Person',
        name: article.author_name || 'WALCORD Editorial',
      },
    ],
    publisher: {
      '@type': 'Organization',
      name: 'WALCORD',
      logo: {
        '@type': 'ImageObject',
        url: `${siteUrl}/logo.png`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${siteUrl}${router.asPath}`,
    },
  };

  const coverHorizontalLocation =
    article.cover_horizontal_location || article.cover_vertical_location;
  const coverVerticalLocation =
    article.cover_vertical_location || article.cover_horizontal_location;

  return (
    <div className="min-h-[100dvh] bg-white text-black font-sans selection:bg-black selection:text-white">
      <Head>
        <title>{localizedTitle} — WALCORD</title>
        <meta name="description" content={localizedSubtitle || localizedTitle} />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(newsArticleSchema) }}
        />
      </Head>

      <Header onOpenMenu={() => setIsMenuOpen(true)} />
      <MenuDrawer isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

      <main className="pb-32 md:pb-40">
        {/* COVER HEADER */}
        <section className="w-full px-4 md:px-12 max-w-screen-2xl mx-auto mb-12 md:mb-20 pt-24 md:pt-32">
          <div className="w-full relative">
            <picture>
              <source
                media="(min-width: 768px)"
                srcSet={article.cover_horizontal_url || article.cover_url}
              />
              <img
                src={article.cover_vertical_url || article.cover_url}
                alt={localizedTitle}
                className="w-full h-auto max-h-[85vh] object-cover bg-gray-50"
              />
            </picture>

            {coverHorizontalLocation && (
              <div className="hidden md:block mt-3 text-right">
                <span className="text-[9px] md:text-[10px] tracking-[0.25em] uppercase text-gray-400 font-light">
                  {coverHorizontalLocation}
                </span>
              </div>
            )}

            {coverVerticalLocation && (
              <div className="block md:hidden mt-3 text-right">
                <span className="text-[9px] md:text-[10px] tracking-[0.25em] uppercase text-gray-400 font-light">
                  {coverVerticalLocation}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* ARTICLE CONTENT */}
        <article className="max-w-4xl mx-auto px-6 sm:px-10">
          <header className="mb-16 md:mb-24 text-center">
            {/* Título de la Entrevista en Times New Roman */}
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-times font-normal text-gray-900 tracking-tight leading-[1.08] mb-8 text-balance">
              {renderItalicText(localizedTitle)}
            </h1>

            {localizedSubtitle && (
              <p className="text-xl md:text-2xl font-times text-gray-600 max-w-4xl mx-auto leading-relaxed italic text-balance">
                {renderItalicText(formatSubtitle(localizedSubtitle))}
              </p>
            )}
          </header>

          {/* MAIN TEXT - Restaurada la fuente anterior (font-serif) */}
          <div className="prose prose-stone prose-lg md:prose-xl max-w-none text-gray-800 font-serif">
            {paragraphs.map((p: string, idx: number) => {
              const trimmedText = p.trim();

              if (trimmedText.startsWith('/')) {
                const questionText = bindFrenchPunctuation(trimmedText.substring(1).trim());
                return (
                  <span
                    key={`text-${idx}`}
                    className="block font-sans font-semibold text-xs md:text-sm tracking-wider uppercase text-black mb-4 mt-12 text-left"
                  >
                    {renderItalicText(questionText)}
                  </span>
                );
              }

              const formattedParagraph =
                language?.toLowerCase() === 'fr' ? bindFrenchPunctuation(p) : p;

              return (
                <p
                  key={`text-${idx}`}
                  className="whitespace-pre-wrap font-serif leading-relaxed md:leading-loose text-gray-800 mb-8 md:mb-10"
                >
                  {renderItalicText(formattedParagraph)}
                </p>
              );
            })}
          </div>

          {/* GALLERY PHOTOS AT BOTTOM */}
          {photos && photos.length > 0 && (
            <div className="mt-20 md:mt-32 pt-12 border-t border-gray-200">
              {article.gallery_location && (
                <div className="mb-8 md:mb-10 text-center">
                  <span className="text-[9px] md:text-[10px] tracking-[0.25em] uppercase text-gray-400 font-light">
                    {article.gallery_location}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                {photos.map((photo, idx) => (
                  <figure key={`photo-${photo.id || idx}`} className="w-full flex flex-col">
                    <img
                      src={photo.image_url}
                      alt={photo.caption || 'Article image'}
                      className="w-full h-auto object-cover aspect-[3/4] bg-gray-50"
                      loading="lazy"
                    />
                    {photo.caption && (
                      <figcaption className="mt-3 text-left text-[9px] md:text-[10px] tracking-[0.2em] uppercase text-gray-500 font-light">
                        {renderItalicText(photo.caption)}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </div>
          )}
        </article>
      </main>
    </div>
  );
}