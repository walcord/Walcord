import Document, { Html, Head, Main, NextScript } from 'next/document'

const LOGO_URL =
  'https://mbrdycxpztjtgsiyxikt.supabase.co/storage/v1/object/public/Assets/logo-walcord.png?v=3'

class MyDocument extends Document {
  render() {
    return (
      <Html lang="fr">
        <Head>
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1, viewport-fit=cover"
          />
          <meta name="p:domain_verify" content="6ebba9c771916698d4a62a70c36b0ca8" />

          <link rel="icon" href={LOGO_URL} type="image/png" />
          <link rel="shortcut icon" href={LOGO_URL} type="image/png" />
          <link rel="apple-touch-icon" sizes="180x180" href={LOGO_URL} />

          <meta name="theme-color" content="#ffffff" />
          <meta name="mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
          <meta name="format-detection" content="telephone=no" />

          <meta
            name="description"
            content="Walcord — Revue culturelle de danse classique et ballet."
          />
          <meta property="og:site_name" content="Walcord" />
          <meta property="og:type" content="website" />

          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'WebSite',
                name: 'Walcord',
                url: 'https://walcord.com/',
              }),
            }}
          />
        </Head>
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    )
  }
}

export default MyDocument