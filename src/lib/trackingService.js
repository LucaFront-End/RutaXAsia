import { useEffect, useState } from 'react'

export const AUTHORIZED_META_ADMIN_EMAIL = 'wixpartner@dilodigitalmx.com'
export const TRACKING_CONFIG_STORAGE_KEY = 'rutaxasia_tracking_config_v1'
export const META_ADMIN_TOKEN_KEY = 'rutaxasia_meta_admin_token_v1'
export const TRACKING_CONFIG_EVENT = 'rutaxasia-tracking-config-updated'

export const DEFAULT_TRACKING_CONFIG = {
    slug: 'global-meta-config',
    title: 'Configuración Global Meta Pixel, Meta Tags y Tracking',
    metaPixelId: '1395401592515685',
    metaEnabled: true,
    facebookDomainVerification: 'zeefw7q4z4fxrbrf0buejs0dxeimwk',
    metaCustomCode: '',
    seoEnabled: true,
    seoTitle: 'RutaXAsia | Agencia #1 de Viajes a Japón desde México',
    seoDescription:
        'RutaXAsia, agencia #1 de viajes a Japón desde México. Encuentra viaje a Japón desde México, viajes a Corea del Sur, tours a Japón y los mejores precios a Japón.',
    seoKeywords:
        'agencia de viajes México, viajes a Japón, viaje a Japón desde México, viajes a Corea del Sur, tours a Japón, precios a Japón, RutaXAsia, viajes grupales Asia, paquetes Japón Corea',
    ogTitle: 'RutaXAsia | Agencia #1 de Viajes a Japón desde México',
    ogDescription:
        'RutaXAsia, agencia #1 de viajes a Japón desde México. Encuentra viaje a Japón desde México, viajes a Corea del Sur, tours a Japón y los mejores precios a Japón.',
    ogImage: 'https://www.rutaxasia.com/logo.png',
    googleEnabled: true,
    googleTagId: 'G-QVQ0W5YF1B',
    googleSiteVerification: '',
    customHeadCode: '',
    customBodyCode: '',
    customEnabled: false,
    updatedBy: '',
    updatedAt: '',
}

let inflightConfigPromise = null

export function normalizeTrackingEmail(email = '') {
    return String(email || '')
        .replace(/\s+/g, '')
        .trim()
        .toLowerCase()
}

function extractMetaContentValue(raw) {
    const text = String(raw || '').trim()
    if (!text) return ''
    const match = text.match(/content\s*=\s*["']([^"']+)["']/i)
    if (match?.[1]) return match[1].trim()
    return text
}

export function normalizeTrackingConfig(raw = {}) {
    const cleanPixelId = String(raw.metaPixelId ?? '')
        .replace(/\D/g, '')
        .slice(0, 24)

    return {
        slug: 'global-meta-config',
        title: 'Configuración Global Meta Pixel, Meta Tags y Tracking',
        metaPixelId: cleanPixelId,
        metaEnabled: Boolean(raw.metaEnabled),
        facebookDomainVerification: extractMetaContentValue(raw.facebookDomainVerification),
        metaCustomCode: String(raw.metaCustomCode ?? ''),
        seoEnabled: raw.seoEnabled === undefined ? true : Boolean(raw.seoEnabled),
        seoTitle: String(raw.seoTitle ?? ''),
        seoDescription: String(raw.seoDescription ?? ''),
        seoKeywords: String(raw.seoKeywords ?? ''),
        ogTitle: String(raw.ogTitle ?? ''),
        ogDescription: String(raw.ogDescription ?? ''),
        ogImage: String(raw.ogImage ?? ''),
        googleEnabled: raw.googleEnabled === undefined ? false : Boolean(raw.googleEnabled),
        googleTagId: String(raw.googleTagId ?? '').trim().slice(0, 64),
        googleSiteVerification: extractMetaContentValue(raw.googleSiteVerification),
        customHeadCode: String(raw.customHeadCode ?? ''),
        customBodyCode: String(raw.customBodyCode ?? ''),
        customEnabled: Boolean(raw.customEnabled),
        updatedBy: String(raw.updatedBy || ''),
        updatedAt: String(raw.updatedAt || ''),
    }
}

function getStoredMetaAdminToken() {
    if (typeof window === 'undefined') return ''
    try {
        return window.localStorage.getItem(META_ADMIN_TOKEN_KEY) || ''
    } catch {
        return ''
    }
}

function persistMetaAdminToken(token) {
    if (typeof window === 'undefined') return
    try {
        if (token) {
            window.localStorage.setItem(META_ADMIN_TOKEN_KEY, token)
        } else {
            window.localStorage.removeItem(META_ADMIN_TOKEN_KEY)
        }
    } catch {
        // ignore storage errors
    }
}

export function hasCachedTrackingConfig() {
    if (typeof window === 'undefined') return false
    try {
        return Boolean(window.localStorage.getItem(TRACKING_CONFIG_STORAGE_KEY))
    } catch {
        return false
    }
}

export function getCachedTrackingConfig() {
    if (typeof window === 'undefined') return { ...DEFAULT_TRACKING_CONFIG }
    try {
        const raw = window.localStorage.getItem(TRACKING_CONFIG_STORAGE_KEY)
        if (!raw) return { ...DEFAULT_TRACKING_CONFIG }
        return normalizeTrackingConfig(JSON.parse(raw))
    } catch {
        return { ...DEFAULT_TRACKING_CONFIG }
    }
}

export function setCachedTrackingConfig(config) {
    const normalized = normalizeTrackingConfig(config)
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(
                TRACKING_CONFIG_STORAGE_KEY,
                JSON.stringify(normalized)
            )
        } catch {
            // ignore storage quota errors
        }
    }
    return normalized
}

export async function fetchPublicTrackingConfig() {
    if (inflightConfigPromise) {
        return inflightConfigPromise
    }

    inflightConfigPromise = (async () => {
        try {
            const res = await fetch('/api/tracking-config', { cache: 'no-store' })
            if (res.ok) {
                const data = await res.json()
                if (data?.config) {
                    const cached = setCachedTrackingConfig(data.config)
                    return { config: cached, source: data.source || 'api' }
                }
            }
        } catch {
            // fallback to local cache
        } finally {
            inflightConfigPromise = null
        }

        return { config: getCachedTrackingConfig(), source: 'local-cache' }
    })()

    return inflightConfigPromise
}

export async function verifyMetaAdminSession() {
    const token = getStoredMetaAdminToken()
    if (!token) {
        return {
            authorized: false,
            status: 'unauthenticated',
            email: '',
            member: null,
            message: `Inicia sesión con tu cuenta autorizada (${AUTHORIZED_META_ADMIN_EMAIL}).`,
        }
    }

    try {
        const res = await fetch('/api/tracking-config?verify=1', {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
        })
        const data = await res.json().catch(() => ({}))

        if (res.ok && data?.authorized && data.member) {
            return {
                authorized: true,
                status: 'authorized',
                email: data.member.email || AUTHORIZED_META_ADMIN_EMAIL,
                member: data.member,
                message: 'Acceso autorizado.',
            }
        }

        if (res.status === 403 || data?.reason === 'unauthorized_role') {
            return {
                authorized: false,
                status: 'forbidden',
                email: data.email || '',
                member: null,
                message:
                    data.message ||
                    `La cuenta actual no tiene acceso. Exclusivo para ${AUTHORIZED_META_ADMIN_EMAIL}.`,
            }
        }

        if (res.status === 401) {
            persistMetaAdminToken(null)
        }

        return {
            authorized: false,
            status: 'expired',
            email: data.email || '',
            member: null,
            message: data.message || 'Tu sesión expiró. Inicia sesión nuevamente.',
        }
    } catch (err) {
        return {
            authorized: false,
            status: 'error',
            email: '',
            member: null,
            message:
                err instanceof Error
                    ? err.message
                    : 'No se pudo validar tu sesión con el servidor.',
        }
    }
}

export async function loginStrictMetaAdmin({ email, password }) {
    const cleanEmail = normalizeTrackingEmail(email)
    if (!cleanEmail || !cleanEmail.includes('@')) {
        return {
            success: false,
            message: 'Ingresa un correo electrónico válido.',
        }
    }

    if (cleanEmail !== AUTHORIZED_META_ADMIN_EMAIL) {
        return {
            success: false,
            errorCode: 'unauthorizedEmail',
            message: `Acceso denegado. Solo el usuario autorizado (${AUTHORIZED_META_ADMIN_EMAIL}) puede ingresar.`,
        }
    }

    if (!password) {
        return {
            success: false,
            errorCode: 'invalidPassword',
            message: 'Ingresa la contraseña de acceso.',
        }
    }

    try {
        const serverRes = await fetch('/api/tracking-config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'admin_login',
                email: cleanEmail,
                password,
            }),
        })
        const serverData = await serverRes.json().catch(() => ({}))

        if (serverRes.ok && serverData?.ok && serverData?.token) {
            persistMetaAdminToken(serverData.token)
            return {
                success: true,
                member: serverData.member,
            }
        }

        return {
            success: false,
            errorCode: serverData?.reason || 'invalidPassword',
            message: serverData?.message || 'Contraseña incorrecta.',
        }
    } catch (err) {
        return {
            success: false,
            message:
                err instanceof Error
                    ? err.message
                    : 'No se pudo validar el acceso administrativo.',
        }
    }
}

export async function startWixAdminOAuthLogin(returnPath = '/admin-meta') {
    if (typeof window === 'undefined') return { success: false }
    const clientId = (import.meta?.env?.VITE_WIX_CLIENT_ID || '').trim()
    if (!clientId) return { success: false }

    try {
        const tokenRes = await fetch('https://www.wixapis.com/oauth2/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId, grantType: 'anonymous' }),
        })
        const tokenData = await tokenRes.json().catch(() => ({}))
        const visitorToken = tokenData?.access_token
        if (!visitorToken) return { success: false }

        const postFlowUrl = `${window.location.origin}${returnPath}`
        const res = await fetch(
            'https://www.wixapis.com/redirects-api/v1/redirect-session',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: visitorToken,
                },
                body: JSON.stringify({
                    login: {},
                    callbacks: { postFlowUrl },
                    preferences: { additionalQueryParameters: { lang: 'es' } },
                }),
            }
        )
        if (!res.ok) return { success: false }
        const data = await res.json().catch(() => ({}))
        if (data.redirectSession?.fullUrl) {
            window.location.href = data.redirectSession.fullUrl
            return { success: true, redirected: true }
        }
    } catch {
        // Fallback quietly
    }
    return { success: false }
}

export async function logoutMetaAdmin() {
    persistMetaAdminToken(null)
}

export async function saveTrackingConfig(configPayload) {
    const token = getStoredMetaAdminToken()
    if (!token) {
        return {
            success: false,
            message:
                'Tu sesión expiró. Vuelve a iniciar sesión con tu cuenta autorizada.',
        }
    }

    const res = await fetch('/api/tracking-config', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(configPayload),
    })

    const data = await res.json().catch(() => ({}))

    if (!res.ok || !data?.ok) {
        return {
            success: false,
            status: res.status,
            message:
                data?.message || 'No se pudo guardar la configuración en Wix CMS.',
        }
    }

    const savedConfig = setCachedTrackingConfig(data.config || configPayload)
    if (typeof window !== 'undefined') {
        window.dispatchEvent(
            new CustomEvent(TRACKING_CONFIG_EVENT, { detail: savedConfig })
        )
    }

    return {
        success: true,
        source: data.source || 'wix-cms',
        config: savedConfig,
        itemId: data.itemId || null,
    }
}

export function useTrackingConfig() {
    const [state, setState] = useState(() => ({
        config: hasCachedTrackingConfig()
            ? getCachedTrackingConfig()
            : { ...DEFAULT_TRACKING_CONFIG },
        loaded: hasCachedTrackingConfig(),
    }))

    useEffect(() => {
        let active = true
        void fetchPublicTrackingConfig().then((res) => {
            if (!active || !res?.config) return
            setState({ config: normalizeTrackingConfig(res.config), loaded: true })
        })

        const handleUpdated = (event) => {
            if (event?.detail) {
                setState({
                    config: normalizeTrackingConfig(event.detail),
                    loaded: true,
                })
            }
        }

        window.addEventListener(TRACKING_CONFIG_EVENT, handleUpdated)
        return () => {
            active = false
            window.removeEventListener(TRACKING_CONFIG_EVENT, handleUpdated)
        }
    }, [])

    return state
}
