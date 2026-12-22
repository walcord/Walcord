import type { AppProps } from 'next/app'
import '../styles/globals.css'

import { LanguageProvider } from '../context/LanguageContext'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'

function MinimalRouteLoader({ visible }: { visible: boolean }) {
  if (!visible) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[9998] bg-white flex items-center justify-center pointer-events-none"
    >
      <span className="text-[10px] tracking-[0.28em] uppercase text-black/45 font-light">
        CHARGEMENT...
      </span>
    </div>
  )
}

export default function MyApp({ Component, pageProps }: AppProps) {
  const [isNavigating, setIsNavigating] = useState(false)
  const router = useRouter()

  const currentUrlRef = useRef(router.asPath)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    currentUrlRef.current = router.asPath
  }, [router.asPath])

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }

    const handleStart = (url: string) => {
      const cleanTarget = url.split('#')[0].split('?')[0]
      const cleanCurrent = currentUrlRef.current.split('#')[0].split('?')[0]
      if (cleanTarget === cleanCurrent) return

      clearTimer()
      timerRef.current = setTimeout(() => {
        setIsNavigating(true)
      }, 150)
    }

    const handleDone = () => {
      clearTimer()
      setIsNavigating(false)
    }

    router.events.on('routeChangeStart', handleStart)
    router.events.on('routeChangeComplete', handleDone)
    router.events.on('routeChangeError', handleDone)
    router.events.on('hashChangeComplete', handleDone)

    return () => {
      handleDone()
      router.events.off('routeChangeStart', handleStart)
      router.events.off('routeChangeComplete', handleDone)
      router.events.off('routeChangeError', handleDone)
      router.events.off('hashChangeComplete', handleDone)
    }
  }, [router.events])

  return (
    <LanguageProvider>
      <MinimalRouteLoader visible={isNavigating} />
      <Component {...pageProps} />
    </LanguageProvider>
  )
}