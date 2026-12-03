/**
 * metaPixel.js — Meta Pixel + dataLayer tracking helpers for RutaXAsia.
 */

export function flushPendingMetaPixelEvents() {
    if (typeof window === 'undefined' || typeof window.fbq !== 'function') return
    const pending = window._rutaxasiaPendingMetaEvents
    if (!Array.isArray(pending) || pending.length === 0) return

    window._rutaxasiaPendingMetaEvents = []
    for (const item of pending) {
        if (!item?.eventName) continue
        if (item.payload) {
            window.fbq('track', item.eventName, item.payload)
        } else {
            window.fbq('track', item.eventName)
        }
    }
}

function dispatchPixelEvent(eventName, payload) {
    if (typeof window === 'undefined') return

    if (typeof window.fbq === 'function') {
        if (payload) {
            window.fbq('track', eventName, payload)
        } else {
            window.fbq('track', eventName)
        }
    } else if (!window._rutaxasiaTrackingResolved) {
        if (!Array.isArray(window._rutaxasiaPendingMetaEvents)) {
            window._rutaxasiaPendingMetaEvents = []
        }
        if (window._rutaxasiaPendingMetaEvents.length < 25) {
            window._rutaxasiaPendingMetaEvents.push({ eventName, payload })
        }
    }

    if (Array.isArray(window.dataLayer)) {
        window.dataLayer.push({
            event: `meta_${eventName}`,
            ...(payload ?? {}),
        })
    }
}

export function trackPageView() {
    dispatchPixelEvent('PageView')
}

export function trackViewContent({ id, name, category = 'Viajes a Japón', price = 0 }) {
    dispatchPixelEvent('ViewContent', {
        content_ids: [id || name || 'rutaxasia-viaje'],
        content_name: name || 'Viaje RutaXAsia',
        content_category: category,
        content_type: 'product',
        value: Number(price) || 0,
        currency: 'MXN',
    })
}

export function trackInitiateCheckout({ contentName, totalMXN = 0, numItems = 1 }) {
    dispatchPixelEvent('InitiateCheckout', {
        content_name: contentName || 'Reserva de Viaje RutaXAsia',
        content_type: 'product',
        num_items: Math.max(1, Number(numItems) || 1),
        value: Number(totalMXN) || 0,
        currency: 'MXN',
    })
}

export function trackLead({ contentName, totalMXN = 0, source = 'checkout' }) {
    dispatchPixelEvent('Lead', {
        content_name: contentName || 'Cotización RutaXAsia',
        content_category: source,
        content_type: 'product',
        value: Number(totalMXN) || 0,
        currency: 'MXN',
    })
}

export function trackPurchase({ orderId, totalMXN = 0, contentName = 'Reserva RutaXAsia' }) {
    if (typeof window === 'undefined' || !orderId) return
    const dedupKey = `rutaxasia_pixel_purchased_${orderId}`
    try {
        if (window.sessionStorage.getItem(dedupKey) === '1') return
        window.sessionStorage.setItem(dedupKey, '1')
    } catch {
        // ignore storage errors
    }

    dispatchPixelEvent('Purchase', {
        order_id: orderId,
        content_name: contentName,
        content_type: 'product',
        value: Number(totalMXN) || 0,
        currency: 'MXN',
    })
}
