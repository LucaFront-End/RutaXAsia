import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
    DEFAULT_TRACKING_CONFIG,
    TRACKING_CONFIG_EVENT,
    fetchPublicTrackingConfig,
    getCachedTrackingConfig,
    hasCachedTrackingConfig,
    normalizeTrackingConfig,
} from '../lib/trackingService'
import { flushPendingMetaPixelEvents } from '../lib/metaPixel'

const SLOT_ATTR = 'data-rutaxasia-tracking-slot'

function extractPixelIdFallback(code = '') {
    const text = String(code || '')
    const initMatch = text.match(/fbq\(\s*['"]init['"]\s*,\s*['"](\d{8,24})['"]/i)
    if (initMatch?.[1]) return initMatch[1]
    const imgMatch = text.match(/facebook\.com\/tr\?id=(\d{8,24})/i)
    if (imgMatch?.[1]) return imgMatch[1]
    return ''
}

function clearInjectedSlot(slotName) {
    if (typeof document === 'undefined') return
    const existing = document.querySelectorAll(`[${SLOT_ATTR}="${slotName}"]`)
    existing.forEach((el) => el.remove())
}

function injectHtmlSlot(slotName, rawCode, container) {
    clearInjectedSlot(slotName)
    if (!container || typeof document === 'undefined') return

    const trimmed = String(rawCode || '').trim()
    if (!trimmed) return

    const hasHtmlTags = /<\s*[a-zA-Z!/]/.test(trimmed)
    if (!hasHtmlTags) {
        const scriptEl = document.createElement('script')
        scriptEl.setAttribute(SLOT_ATTR, slotName)
        scriptEl.textContent = trimmed
        container.appendChild(scriptEl)
        return
    }

    const template = document.createElement('template')
    template.innerHTML = trimmed
    const nodes = Array.from(template.content.childNodes)

    for (const node of nodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue
        const elem = node

        if (elem.tagName === 'SCRIPT') {
            const scriptEl = document.createElement('script')
            for (const attr of Array.from(elem.attributes)) {
                scriptEl.setAttribute(attr.name, attr.value)
            }
            scriptEl.setAttribute(SLOT_ATTR, slotName)
            if (elem.textContent) {
                scriptEl.textContent = elem.textContent
            }
            container.appendChild(scriptEl)
        } else {
            const cloned = elem.cloneNode(true)
            if (typeof cloned.setAttribute === 'function') {
                cloned.setAttribute(SLOT_ATTR, slotName)
            }
            const nestedScripts =
                typeof cloned.querySelectorAll === 'function'
                    ? Array.from(cloned.querySelectorAll('script'))
                    : []
            for (const oldScript of nestedScripts) {
                const freshScript = document.createElement('script')
                for (const attr of Array.from(oldScript.attributes)) {
                    freshScript.setAttribute(attr.name, attr.value)
                }
                freshScript.textContent = oldScript.textContent || ''
                oldScript.replaceWith(freshScript)
            }
            container.appendChild(cloned)
        }
    }
}

function upsertHeadMeta(attrName, attrValue, content) {
    if (typeof document === 'undefined') return
    const trimmed = String(content || '').trim()
    const existing = document.head.querySelector(`meta[${attrName}="${attrValue}"]`)
    if (!trimmed) {
        if (existing && existing.getAttribute('data-rh') !== 'true') {
            existing.remove()
        }
        return
    }
    if (existing) {
        existing.setAttribute('content', trimmed)
    } else {
        const el = document.createElement('meta')
        el.setAttribute(attrName, attrValue)
        el.setAttribute('content', trimmed)
        document.head.appendChild(el)
    }
}

function ensureMetaPixelRuntime(pixelId) {
    if (typeof window === 'undefined' || typeof document === 'undefined' || !pixelId) {
        return
    }

    if (typeof window.fbq !== 'function') {
        const fbqFn = function (...args) {
            if (fbqFn.callMethod) {
                fbqFn.callMethod(...args)
            } else {
                fbqFn.queue.push(args)
            }
        }
        fbqFn.queue = []
        fbqFn.loaded = true
        fbqFn.version = '2.0'
        fbqFn.push = (...args) => fbqFn(...args)

        window.fbq = fbqFn
        if (!window._fbq) window._fbq = fbqFn

        const scriptEl = document.createElement('script')
        scriptEl.async = true
        scriptEl.src = 'https://connect.facebook.net/en_US/fbevents.js'
        scriptEl.setAttribute(SLOT_ATTR, 'meta-fbevents')
        const firstScript = document.getElementsByTagName('script')[0]
        if (firstScript?.parentNode) {
            firstScript.parentNode.insertBefore(scriptEl, firstScript)
        } else {
            document.head.appendChild(scriptEl)
        }
    }

    if (!window._rutaxasiaMetaInitializedIds) {
        window._rutaxasiaMetaInitializedIds = new Set()
    }

    if (!window._rutaxasiaMetaInitializedIds.has(pixelId)) {
        window.fbq('init', pixelId)
        window._rutaxasiaMetaInitializedIds.add(pixelId)
    }

    clearInjectedSlot('meta-noscript')
    const noscript = document.createElement('noscript')
    noscript.setAttribute(SLOT_ATTR, 'meta-noscript')
    const img = document.createElement('img')
    img.height = 1
    img.width = 1
    img.style.display = 'none'
    img.alt = ''
    img.src = `https://www.facebook.com/tr?id=${encodeURIComponent(pixelId)}&ev=PageView&noscript=1`
    noscript.appendChild(img)
    document.body.appendChild(noscript)
}

function ensureGoogleTagRuntime(tagId) {
    if (typeof window === 'undefined' || typeof document === 'undefined' || !tagId) {
        return
    }

    if (!Array.isArray(window.dataLayer)) {
        window.dataLayer = []
    }
    if (typeof window.gtag !== 'function') {
        window.gtag = function () {
            window.dataLayer.push(arguments)
        }
        window.gtag('js', new Date())
    }

    if (!window._rutaxasiaGoogleTagIds) {
        window._rutaxasiaGoogleTagIds = new Set()
    }

    if (!window._rutaxasiaGoogleTagIds.has(tagId)) {
        const existingScript = document.querySelector(
            `script[${SLOT_ATTR}="google-gtag"][data-gtag-id="${tagId}"]`
        )
        if (!existingScript) {
            const scriptEl = document.createElement('script')
            scriptEl.async = true
            scriptEl.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tagId)}`
            scriptEl.setAttribute(SLOT_ATTR, 'google-gtag')
            scriptEl.setAttribute('data-gtag-id', tagId)
            document.head.appendChild(scriptEl)
        }
        window._rutaxasiaGoogleTagIds.add(tagId)
    }
}

export default function TrackingScriptsManager() {
    const location = useLocation()
    const routeKey = `${location.pathname}${location.search}`
    const isAdminRoute =
        location.pathname === '/admin-meta' || location.pathname === '/admin/meta'

    const [resolved, setResolved] = useState(() => hasCachedTrackingConfig())
    const [config, setConfig] = useState(() =>
        hasCachedTrackingConfig()
            ? getCachedTrackingConfig()
            : { ...DEFAULT_TRACKING_CONFIG }
    )

    const lastTrackedMetaKeyRef = useRef('')
    const lastTrackedGoogleKeyRef = useRef('')
    const lastAppliedSlotsRef = useRef({
        metaCustom: null,
        customHead: null,
        customBody: null,
    })

    useEffect(() => {
        let active = true
        void fetchPublicTrackingConfig().then((res) => {
            if (typeof window !== 'undefined') {
                window._rutaxasiaTrackingResolved = true
            }
            if (!active) return
            if (res?.config) {
                const next = normalizeTrackingConfig(res.config)
                const effectivePixel =
                    next.metaPixelId || extractPixelIdFallback(next.metaCustomCode)
                if (!next.metaEnabled || !effectivePixel) {
                    if (typeof window !== 'undefined') {
                        window._rutaxasiaPendingMetaEvents = []
                    }
                }
                setConfig((prev) =>
                    JSON.stringify(prev) === JSON.stringify(next) ? prev : next
                )
            }
            setResolved(true)
        })

        const handleUpdated = (event) => {
            if (event?.detail) {
                if (typeof window !== 'undefined') {
                    window._rutaxasiaTrackingResolved = true
                }
                const next = normalizeTrackingConfig(event.detail)
                setConfig(next)
                setResolved(true)
                lastTrackedMetaKeyRef.current = ''
                lastTrackedGoogleKeyRef.current = ''
            }
        }

        window.addEventListener(TRACKING_CONFIG_EVENT, handleUpdated)
        return () => {
            active = false
            window.removeEventListener(TRACKING_CONFIG_EVENT, handleUpdated)
        }
    }, [])

    const effectivePixelId =
        config.metaPixelId || extractPixelIdFallback(config.metaCustomCode)

    // Meta Tags, Verifications, Meta Pixel, Google Tag & Custom Slots
    useEffect(() => {
        if (typeof document === 'undefined' || !resolved) return

        // Verification meta tags
        upsertHeadMeta('name', 'facebook-domain-verification', config.facebookDomainVerification)
        upsertHeadMeta('name', 'google-site-verification', config.googleSiteVerification)

        // Robots protection for /admin-meta
        if (isAdminRoute) {
            upsertHeadMeta('name', 'robots', 'noindex, nofollow')
            document.title = 'Administrador de Meta Pixel y Meta Tags | RutaXAsia'
        } else {
            upsertHeadMeta('name', 'robots', 'index, follow')
        }

        // Global SEO Meta Tags
        if (!isAdminRoute && config.seoEnabled) {
            if (config.seoKeywords) {
                upsertHeadMeta('name', 'keywords', config.seoKeywords)
            }
            if (location.pathname === '/') {
                if (config.seoTitle) {
                    document.title = config.seoTitle
                }
                if (config.seoDescription) {
                    upsertHeadMeta('name', 'description', config.seoDescription)
                }
                if (config.ogTitle || config.seoTitle) {
                    upsertHeadMeta('property', 'og:title', config.ogTitle || config.seoTitle)
                }
                if (config.ogDescription || config.seoDescription) {
                    upsertHeadMeta(
                        'property',
                        'og:description',
                        config.ogDescription || config.seoDescription
                    )
                }
                if (config.ogImage) {
                    upsertHeadMeta('property', 'og:image', config.ogImage)
                }
            }
        }

        // Meta Pixel Runtime
        if (config.metaEnabled && effectivePixelId) {
            ensureMetaPixelRuntime(effectivePixelId)
            const currentMetaKey = `${effectivePixelId}::${routeKey}`
            if (
                lastTrackedMetaKeyRef.current !== currentMetaKey &&
                typeof window.fbq === 'function'
            ) {
                lastTrackedMetaKeyRef.current = currentMetaKey
                window.fbq('track', 'PageView')
            }
            flushPendingMetaPixelEvents()
        } else {
            clearInjectedSlot('meta-noscript')
        }

        // Google Tag (GA4 / Google Ads) Runtime
        if (config.googleEnabled && config.googleTagId) {
            ensureGoogleTagRuntime(config.googleTagId)
            const currentGoogleKey = `${config.googleTagId}::${routeKey}`
            if (
                lastTrackedGoogleKeyRef.current !== currentGoogleKey &&
                typeof window.gtag === 'function'
            ) {
                lastTrackedGoogleKeyRef.current = currentGoogleKey
                window.gtag('config', config.googleTagId, {
                    page_path: routeKey,
                })
            }
        }

        // Custom HTML Slots
        const desiredMetaCustom =
            config.metaEnabled && config.metaCustomCode
                ? config.metaCustomCode.trim()
                : ''
        if (lastAppliedSlotsRef.current.metaCustom !== desiredMetaCustom) {
            lastAppliedSlotsRef.current.metaCustom = desiredMetaCustom
            if (desiredMetaCustom) {
                injectHtmlSlot('meta-custom', desiredMetaCustom, document.head)
            } else {
                clearInjectedSlot('meta-custom')
            }
        }

        const desiredCustomHead =
            config.customEnabled && config.customHeadCode
                ? config.customHeadCode.trim()
                : ''
        if (lastAppliedSlotsRef.current.customHead !== desiredCustomHead) {
            lastAppliedSlotsRef.current.customHead = desiredCustomHead
            if (desiredCustomHead) {
                injectHtmlSlot('custom-head', desiredCustomHead, document.head)
            } else {
                clearInjectedSlot('custom-head')
            }
        }

        const desiredCustomBody =
            config.customEnabled && config.customBodyCode
                ? config.customBodyCode.trim()
                : ''
        if (lastAppliedSlotsRef.current.customBody !== desiredCustomBody) {
            lastAppliedSlotsRef.current.customBody = desiredCustomBody
            if (desiredCustomBody) {
                injectHtmlSlot('custom-body', desiredCustomBody, document.body)
            } else {
                clearInjectedSlot('custom-body')
            }
        }
    }, [
        resolved,
        isAdminRoute,
        location.pathname,
        routeKey,
        effectivePixelId,
        config.metaEnabled,
        config.facebookDomainVerification,
        config.metaCustomCode,
        config.seoEnabled,
        config.seoTitle,
        config.seoDescription,
        config.seoKeywords,
        config.ogTitle,
        config.ogDescription,
        config.ogImage,
        config.googleEnabled,
        config.googleTagId,
        config.googleSiteVerification,
        config.customEnabled,
        config.customHeadCode,
        config.customBodyCode,
    ])

    return null
}
