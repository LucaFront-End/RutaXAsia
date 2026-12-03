const WIX_API_BASE = 'https://www.wixapis.com'
const DEFAULT_WIX_SITE_ID = 'eb570f22-c7fd-4816-9a7a-68911d31ff7b'
const COLLECTION_ID = 'ConfiguracionMeta'
const CONFIG_SLUG = 'global-meta-config'

export const AUTHORIZED_META_ADMIN_EMAIL = 'wixpartner@dilodigitalmx.com'

const ADMIN_TOKEN_PREFIX = 'rutaxasia_admin_v1.'
const ADMIN_TOKEN_TTL_SECONDS = 60 * 60 * 24
const DEFAULT_ADMIN_PASSWORD_SALT = 'jasman_meta_admin_2026_v1'
const DEFAULT_ADMIN_PASSWORD_HASH =
    'c734e73e29f8b81907e5cbfb74ad4bb895a335233a0c75064271c2a64fe9257489c6e2982ffb3565d08d4dff86ebb32c5f8f560465d6722c39f15946bce0e0ff'

const FALLBACK_COLLECTION_ID = 'Popup'
const FALLBACK_RECORD_MARKER = '__RUTAXASIA_META_CONFIG__'

export const DEFAULT_CONFIG = {
    slug: CONFIG_SLUG,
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

const FALLBACK_ADMIN_MEMBER = {
    id: 'wix-partner-admin',
    email: AUTHORIZED_META_ADMIN_EMAIL,
    name: 'Dilo Digital MX · Wix Partner',
    status: 'APPROVED',
    loginEmailVerified: true,
    roleLabel: 'Wix Partner / Admin',
    photoUrl: '',
}

function getEnv(name) {
    return (globalThis?.process?.env?.[name] ?? '').trim()
}

function sendJson(res, statusCode, data) {
    res.statusCode = statusCode
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(data))
}

function normalizeEmail(value) {
    return String(value || '')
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

function normalizeConfigPayload(raw = {}) {
    const cleanPixelId = String(raw.metaPixelId ?? '')
        .replace(/\D/g, '')
        .slice(0, 24)

    return {
        slug: CONFIG_SLUG,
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
        updatedBy: String(raw.updatedBy || AUTHORIZED_META_ADMIN_EMAIL),
        updatedAt: String(raw.updatedAt || new Date().toISOString()),
    }
}

async function parseJsonBody(req) {
    if (req.body && typeof req.body === 'object') {
        return req.body
    }
    if (typeof req.body === 'string' && req.body.trim()) {
        try {
            return JSON.parse(req.body)
        } catch {
            return {}
        }
    }
    if (typeof req.on !== 'function') return {}

    return new Promise((resolve) => {
        let raw = ''
        req.on('data', (chunk) => {
            raw += String(chunk || '')
        })
        req.on('end', () => {
            if (!raw.trim()) {
                resolve({})
                return
            }
            try {
                resolve(JSON.parse(raw))
            } catch {
                resolve({})
            }
        })
        req.on('error', () => resolve({}))
    })
}

function extractBearerToken(req) {
    const rawHdr =
        req.headers?.authorization ||
        req.headers?.Authorization ||
        req.headers?.['x-wix-member-token'] ||
        ''
    const hdr = Array.isArray(rawHdr) ? rawHdr[0] || '' : rawHdr
    const trimmed = String(hdr).trim()
    if (!trimmed) return ''
    return trimmed.replace(/^Bearer\s+/i, '').trim()
}

function bytesToBase64Url(bytes) {
    let binary = ''
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i])
    }
    return btoa(binary)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '')
}

function base64UrlToBytes(b64Url) {
    const pad = b64Url.length % 4 === 0 ? '' : '='.repeat(4 - (b64Url.length % 4))
    const b64 = b64Url.replace(/-/g, '+').replace(/_/g, '/') + pad
    const binary = atob(b64)
    const out = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
        out[i] = binary.charCodeAt(i)
    }
    return out
}

function utf8ToBase64Url(str) {
    return bytesToBase64Url(new TextEncoder().encode(str))
}

function base64UrlToUtf8(b64Url) {
    return new TextDecoder().decode(base64UrlToBytes(b64Url))
}

function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false
    let diff = 0
    for (let i = 0; i < a.length; i++) {
        diff |= a[i] ^ b[i]
    }
    return diff === 0
}

async function getHmacKeyBytes(apiKey) {
    const customSecret = getEnv('META_ADMIN_TOKEN_SECRET')
    const seed = customSecret || apiKey || DEFAULT_WIX_SITE_ID
    const enc = new TextEncoder()
    const digest = await crypto.subtle.digest(
        'SHA-256',
        enc.encode(`rutaxasia-meta-admin-signing-v1:${seed}`)
    )
    return new Uint8Array(digest)
}

async function hmacSha256Sign(keyBytes, message) {
    const rawKey = new Uint8Array(keyBytes)
    const msgBytes = new Uint8Array(new TextEncoder().encode(message))
    const cryptoKey = await crypto.subtle.importKey(
        'raw',
        rawKey,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    )
    const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, msgBytes)
    return new Uint8Array(sigBuf)
}

async function verifyConfiguredAdminPassword(candidatePassword) {
    const candidate = String(candidatePassword || '')
    if (!candidate) return false

    const envPassword = getEnv('META_ADMIN_PASSWORD')
    if (envPassword) {
        const enc = new TextEncoder()
        const [aBuf, bBuf] = await Promise.all([
            crypto.subtle.digest('SHA-256', enc.encode(candidate)),
            crypto.subtle.digest('SHA-256', enc.encode(envPassword)),
        ])
        return constantTimeEqual(new Uint8Array(aBuf), new Uint8Array(bBuf))
    }

    try {
        const modName = 'node:' + 'crypto'
        const nodeCrypto = await import(/* @vite-ignore */ modName)
        if (typeof nodeCrypto.scryptSync === 'function') {
            const derived = nodeCrypto.scryptSync(
                candidate,
                DEFAULT_ADMIN_PASSWORD_SALT,
                64
            )
            const expected = new Uint8Array(
                (DEFAULT_ADMIN_PASSWORD_HASH.match(/.{2}/g) || []).map((h) =>
                    parseInt(h, 16)
                )
            )
            return constantTimeEqual(new Uint8Array(derived), expected)
        }
    } catch {
        return false
    }

    return false
}

async function verifyWixAdminMemberToken(accessToken) {
    if (!accessToken) {
        return {
            authorized: false,
            statusCode: 401,
            reason: 'missing_token',
            message: 'Debes iniciar sesión con tu cuenta autorizada.',
        }
    }

    try {
        const res = await fetch(
            `${WIX_API_BASE}/members/v1/members/my?fieldsets=FULL`,
            {
                headers: { Authorization: accessToken },
            }
        )

        if (!res.ok) {
            return {
                authorized: false,
                statusCode: 401,
                reason: 'invalid_or_expired_token',
                message: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.',
            }
        }

        const payload = await res.json()
        const member = payload?.member
        if (!member) {
            return {
                authorized: false,
                statusCode: 401,
                reason: 'member_not_found',
                message: 'No se encontró el perfil del miembro en Wix.',
            }
        }

        const memberEmail = normalizeEmail(
            member.loginEmail || member.contact?.emails?.[0] || ''
        )
        const fullName =
            [member.contact?.firstName, member.contact?.lastName]
                .filter(Boolean)
                .join(' ')
                .trim() ||
            member.profile?.nickname ||
            memberEmail

        if (member.status !== 'APPROVED') {
            return {
                authorized: false,
                statusCode: 403,
                reason: 'member_not_approved',
                email: memberEmail,
                message: 'La cuenta no se encuentra aprobada para acceso administrativo.',
            }
        }

        if (memberEmail !== AUTHORIZED_META_ADMIN_EMAIL) {
            return {
                authorized: false,
                statusCode: 403,
                reason: 'unauthorized_role',
                email: memberEmail,
                message: `Acceso denegado para ${memberEmail || 'esta cuenta'}. Exclusivo para ${AUTHORIZED_META_ADMIN_EMAIL}.`,
            }
        }

        return {
            authorized: true,
            statusCode: 200,
            member: {
                id: member.id || 'wix-partner-admin',
                email: memberEmail,
                name: fullName,
                status: member.status || 'APPROVED',
                loginEmailVerified: Boolean(member.loginEmailVerified),
                roleLabel: 'Wix Partner / Admin',
                photoUrl: member.profile?.photo?.url || '',
            },
        }
    } catch (err) {
        return {
            authorized: false,
            statusCode: 500,
            reason: 'wix_verify_failed',
            message:
                err instanceof Error
                    ? err.message
                    : 'Error al verificar credenciales en Wix.',
        }
    }
}

async function fetchAuthorizedWixMemberRecord(apiKey, siteId) {
    if (!apiKey || !siteId) return { ...FALLBACK_ADMIN_MEMBER }

    try {
        const res = await fetch(`${WIX_API_BASE}/members/v1/members/query`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: apiKey,
                'wix-site-id': siteId,
            },
            body: JSON.stringify({
                query: {
                    filter: { loginEmail: AUTHORIZED_META_ADMIN_EMAIL },
                    paging: { limit: 1 },
                },
                fieldsets: ['FULL'],
            }),
        })

        if (!res.ok) return { ...FALLBACK_ADMIN_MEMBER }
        const data = await res.json()
        const member = data?.members?.[0]
        if (!member || (member.status && member.status !== 'APPROVED')) {
            return { ...FALLBACK_ADMIN_MEMBER }
        }

        const fullName =
            [member.contact?.firstName, member.contact?.lastName]
                .filter(Boolean)
                .join(' ')
                .trim() ||
            member.profile?.nickname ||
            FALLBACK_ADMIN_MEMBER.name

        return {
            id: member.id || FALLBACK_ADMIN_MEMBER.id,
            email: AUTHORIZED_META_ADMIN_EMAIL,
            name: fullName,
            status: member.status || 'APPROVED',
            loginEmailVerified: Boolean(member.loginEmailVerified),
            roleLabel: 'Wix Partner / Admin',
            photoUrl: member.profile?.photo?.url || '',
        }
    } catch {
        return { ...FALLBACK_ADMIN_MEMBER }
    }
}

async function signAdminSessionToken(member, signingKeyBytes) {
    const nowSec = Math.floor(Date.now() / 1000)
    const payload = {
        sub: AUTHORIZED_META_ADMIN_EMAIL,
        id: member.id,
        name: member.name,
        roleLabel: member.roleLabel || 'Wix Partner / Admin',
        photoUrl: member.photoUrl || '',
        iat: nowSec,
        exp: nowSec + ADMIN_TOKEN_TTL_SECONDS,
    }
    const payloadB64 = utf8ToBase64Url(JSON.stringify(payload))
    const sigBytes = await hmacSha256Sign(signingKeyBytes, payloadB64)
    return `${ADMIN_TOKEN_PREFIX}${payloadB64}.${bytesToBase64Url(sigBytes)}`
}

async function verifySignedAdminToken(token, signingKeyBytes) {
    const body = token.slice(ADMIN_TOKEN_PREFIX.length)
    const parts = body.split('.')
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return {
            authorized: false,
            statusCode: 401,
            reason: 'malformed_admin_token',
            message: 'Token administrativo inválido. Vuelve a iniciar sesión.',
        }
    }

    const [payloadB64, sigB64] = parts
    const expectedSig = await hmacSha256Sign(signingKeyBytes, payloadB64)
    let providedSig
    try {
        providedSig = base64UrlToBytes(sigB64)
    } catch {
        providedSig = new Uint8Array(0)
    }

    if (!constantTimeEqual(providedSig, expectedSig)) {
        return {
            authorized: false,
            statusCode: 401,
            reason: 'invalid_admin_signature',
            message: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.',
        }
    }

    let payload
    try {
        payload = JSON.parse(base64UrlToUtf8(payloadB64))
    } catch {
        return {
            authorized: false,
            statusCode: 401,
            reason: 'invalid_admin_payload',
            message: 'Sesión administrativa inválida.',
        }
    }

    const nowSec = Math.floor(Date.now() / 1000)
    if (!payload?.exp || payload.exp <= nowSec) {
        return {
            authorized: false,
            statusCode: 401,
            reason: 'expired_admin_token',
            message: 'Tu sesión expiró. Vuelve a iniciar sesión.',
        }
    }

    if (normalizeEmail(payload.sub) !== AUTHORIZED_META_ADMIN_EMAIL) {
        return {
            authorized: false,
            statusCode: 403,
            reason: 'unauthorized_role',
            email: payload.sub || '',
            message: `Acceso denegado. Exclusivo para ${AUTHORIZED_META_ADMIN_EMAIL}.`,
        }
    }

    return {
        authorized: true,
        statusCode: 200,
        member: {
            id: payload.id || 'wix-partner-admin',
            email: AUTHORIZED_META_ADMIN_EMAIL,
            name: payload.name || FALLBACK_ADMIN_MEMBER.name,
            status: 'APPROVED',
            loginEmailVerified: true,
            roleLabel: payload.roleLabel || 'Wix Partner / Admin',
            photoUrl: payload.photoUrl || '',
        },
    }
}

async function verifyAdminRequestToken(token, apiKey) {
    if (token && token.startsWith(ADMIN_TOKEN_PREFIX)) {
        const signingKey = await getHmacKeyBytes(apiKey)
        return verifySignedAdminToken(token, signingKey)
    }
    return verifyWixAdminMemberToken(token)
}

async function wixDataFetch(path, apiKey, siteId, options = {}) {
    const res = await fetch(`${WIX_API_BASE}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: apiKey,
            'wix-site-id': siteId,
            ...(options.headers || {}),
        },
    })

    const text = await res.text()
    let data = {}
    try {
        data = text ? JSON.parse(text) : {}
    } catch {
        throw new Error(`Wix Data API returned invalid JSON (${res.status})`)
    }

    if (!res.ok) {
        const msg =
            typeof data.message === 'string'
                ? data.message
                : `Wix Data error ${res.status}`
        const err = new Error(msg)
        err.status = res.status
        err.data = data
        throw err
    }

    return data
}

async function ensureCollectionExists(apiKey, siteId) {
    try {
        await wixDataFetch(
            `/wix-data/v2/collections/${COLLECTION_ID}`,
            apiKey,
            siteId
        )
        return true
    } catch (err) {
        if (err?.status !== 404) throw err
        await wixDataFetch('/wix-data/v2/collections', apiKey, siteId, {
            method: 'POST',
            body: JSON.stringify({
                collection: {
                    id: COLLECTION_ID,
                    displayName: 'Configuracion Meta y Tracking',
                    permissions: {
                        read: 'ANYONE',
                        insert: 'ADMIN',
                        update: 'ADMIN',
                        remove: 'ADMIN',
                    },
                    fields: [
                        { key: 'title', displayName: 'Title', type: 'TEXT' },
                        { key: 'slug', displayName: 'Slug', type: 'TEXT' },
                        { key: 'metaPixelId', displayName: 'Meta Pixel ID', type: 'TEXT' },
                        { key: 'metaEnabled', displayName: 'Meta Enabled', type: 'BOOLEAN' },
                        { key: 'facebookDomainVerification', displayName: 'Facebook Domain Verification', type: 'TEXT' },
                        { key: 'metaCustomCode', displayName: 'Meta Custom Code', type: 'TEXT' },
                        { key: 'seoEnabled', displayName: 'SEO Enabled', type: 'BOOLEAN' },
                        { key: 'seoTitle', displayName: 'SEO Title', type: 'TEXT' },
                        { key: 'seoDescription', displayName: 'SEO Description', type: 'TEXT' },
                        { key: 'seoKeywords', displayName: 'SEO Keywords', type: 'TEXT' },
                        { key: 'ogTitle', displayName: 'OG Title', type: 'TEXT' },
                        { key: 'ogDescription', displayName: 'OG Description', type: 'TEXT' },
                        { key: 'ogImage', displayName: 'OG Image', type: 'TEXT' },
                        { key: 'googleEnabled', displayName: 'Google Enabled', type: 'BOOLEAN' },
                        { key: 'googleTagId', displayName: 'Google Tag ID', type: 'TEXT' },
                        { key: 'googleSiteVerification', displayName: 'Google Site Verification', type: 'TEXT' },
                        { key: 'customHeadCode', displayName: 'Custom Head Code', type: 'TEXT' },
                        { key: 'customBodyCode', displayName: 'Custom Body Code', type: 'TEXT' },
                        { key: 'customEnabled', displayName: 'Custom Enabled', type: 'BOOLEAN' },
                        { key: 'updatedBy', displayName: 'Updated By', type: 'TEXT' },
                        { key: 'updatedAt', displayName: 'Updated At', type: 'TEXT' },
                    ],
                },
            }),
        })
        return true
    }
}

async function readFallbackConfig(apiKey, siteId) {
    try {
        const queryRes = await wixDataFetch('/wix-data/v2/items/query', apiKey, siteId, {
            method: 'POST',
            body: JSON.stringify({
                dataCollectionId: FALLBACK_COLLECTION_ID,
                query: {
                    filter: { nombre: FALLBACK_RECORD_MARKER },
                    paging: { limit: 1 },
                },
            }),
        })

        const existing = queryRes?.dataItems?.[0]
        if (!existing) return null
        const rawJson = existing.data?.mensaje || ''
        if (!rawJson) return null
        const parsed = JSON.parse(rawJson)
        return {
            itemId: existing.id || existing.data?._id || null,
            config: normalizeConfigPayload(parsed),
            source: 'wix-cms-fallback',
        }
    } catch {
        return null
    }
}

async function upsertFallbackConfig(apiKey, siteId, configData) {
    const existing = await readFallbackConfig(apiKey, siteId)
    const itemBody = {
        title_fld: AUTHORIZED_META_ADMIN_EMAIL,
        nombre: FALLBACK_RECORD_MARKER,
        telfono: '',
        ciudad: '',
        viajeDeInteres: 'META_CONFIG',
        mensaje: JSON.stringify(configData),
    }

    if (existing?.itemId) {
        const updated = await wixDataFetch(
            `/wix-data/v2/items/${encodeURIComponent(existing.itemId)}`,
            apiKey,
            siteId,
            {
                method: 'PUT',
                body: JSON.stringify({
                    dataCollectionId: FALLBACK_COLLECTION_ID,
                    dataItem: {
                        id: existing.itemId,
                        data: itemBody,
                    },
                }),
            }
        )
        return {
            itemId: updated?.dataItem?.id || existing.itemId,
            config: normalizeConfigPayload(configData),
            source: 'wix-cms-fallback',
        }
    }

    const inserted = await wixDataFetch('/wix-data/v2/items', apiKey, siteId, {
        method: 'POST',
        body: JSON.stringify({
            dataCollectionId: FALLBACK_COLLECTION_ID,
            dataItem: { data: itemBody },
        }),
    })
    return {
        itemId: inserted?.dataItem?.id || null,
        config: normalizeConfigPayload(configData),
        source: 'wix-cms-fallback',
    }
}

async function readStoredConfig(apiKey, siteId) {
    if (!apiKey) {
        return {
            itemId: null,
            config: { ...DEFAULT_CONFIG },
            source: 'default-no-key',
        }
    }

    try {
        const queryRes = await wixDataFetch('/wix-data/v2/items/query', apiKey, siteId, {
            method: 'POST',
            body: JSON.stringify({
                dataCollectionId: COLLECTION_ID,
                query: {
                    filter: { slug: CONFIG_SLUG },
                    paging: { limit: 1 },
                },
            }),
        })

        const existing = queryRes?.dataItems?.[0]
        if (existing) {
            return {
                itemId:
                    existing.id ||
                    (typeof existing.data?._id === 'string' ? existing.data._id : null),
                config: normalizeConfigPayload(existing.data || {}),
                source: 'wix-cms',
            }
        }
    } catch (err) {
        const fallback = await readFallbackConfig(apiKey, siteId)
        if (fallback) return fallback
        if (err?.status === 404) {
            return { itemId: null, config: { ...DEFAULT_CONFIG }, source: 'wix-cms-empty' }
        }
        throw err
    }

    const fallback = await readFallbackConfig(apiKey, siteId)
    if (fallback) return fallback

    return { itemId: null, config: { ...DEFAULT_CONFIG }, source: 'wix-cms-empty' }
}

async function upsertStoredConfig(apiKey, siteId, configData) {
    try {
        await ensureCollectionExists(apiKey, siteId)
        const { itemId, source } = await readStoredConfig(apiKey, siteId)

        if (itemId && source === 'wix-cms') {
            const updated = await wixDataFetch(
                `/wix-data/v2/items/${encodeURIComponent(itemId)}`,
                apiKey,
                siteId,
                {
                    method: 'PUT',
                    body: JSON.stringify({
                        dataCollectionId: COLLECTION_ID,
                        dataItem: {
                            id: itemId,
                            data: configData,
                        },
                    }),
                }
            )
            return {
                itemId: updated?.dataItem?.id || itemId,
                config: normalizeConfigPayload(updated?.dataItem?.data || configData),
                source: 'wix-cms',
            }
        }

        const inserted = await wixDataFetch('/wix-data/v2/items', apiKey, siteId, {
            method: 'POST',
            body: JSON.stringify({
                dataCollectionId: COLLECTION_ID,
                dataItem: { data: configData },
            }),
        })

        return {
            itemId: inserted?.dataItem?.id || null,
            config: normalizeConfigPayload(inserted?.dataItem?.data || configData),
            source: 'wix-cms',
        }
    } catch (primaryErr) {
        return upsertFallbackConfig(apiKey, siteId, configData).catch(() => {
            throw primaryErr
        })
    }
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Wix-Member-Token'
    )
    res.setHeader('Cache-Control', 'no-store, max-age=0')

    if (req.method === 'OPTIONS') {
        res.statusCode = 200
        res.end('')
        return
    }

    const apiKey = getEnv('VITE_WIX_API_KEY') || getEnv('WIX_API_KEY')
    const siteId =
        getEnv('VITE_WIX_SITE_ID') || getEnv('WIX_SITE_ID') || DEFAULT_WIX_SITE_ID

    if (req.method === 'GET') {
        const urlObj = new URL(req.url || '/api/tracking-config', 'http://localhost')
        const rawVerify = req.query?.verify
        const isVerify =
            (Array.isArray(rawVerify) ? rawVerify[0] : rawVerify) === '1' ||
            urlObj.searchParams.get('verify') === '1'

        if (isVerify) {
            const token = extractBearerToken(req)
            const auth = await verifyAdminRequestToken(token, apiKey)
            sendJson(res, auth.statusCode, {
                ok: auth.authorized,
                authorized: auth.authorized,
                reason: auth.reason || null,
                email: auth.member?.email || auth.email || '',
                member: auth.member || null,
                message: auth.message || '',
            })
            return
        }

        try {
            const { config, source } = await readStoredConfig(apiKey, siteId)
            sendJson(res, 200, { ok: true, source, config })
        } catch (err) {
            sendJson(res, 200, {
                ok: true,
                source: 'fallback-default',
                warning: err instanceof Error ? err.message : 'wix_cms_read_failed',
                config: { ...DEFAULT_CONFIG },
            })
        }
        return
    }

    if (req.method === 'POST') {
        const body = await parseJsonBody(req)

        if (body?.action === 'admin_login') {
            const cleanEmail = normalizeEmail(body.email)
            if (cleanEmail !== AUTHORIZED_META_ADMIN_EMAIL) {
                sendJson(res, 403, {
                    ok: false,
                    reason: 'unauthorized_role',
                    message: `Acceso denegado. Solo ${AUTHORIZED_META_ADMIN_EMAIL} puede iniciar sesión aquí.`,
                })
                return
            }

            const validPassword = await verifyConfiguredAdminPassword(body.password)
            if (!validPassword) {
                sendJson(res, 401, {
                    ok: false,
                    reason: 'incorrect_default_password',
                    message: 'Contraseña incorrecta.',
                })
                return
            }

            const signingKey = await getHmacKeyBytes(apiKey)
            const wixMember = await fetchAuthorizedWixMemberRecord(apiKey, siteId)
            const adminToken = await signAdminSessionToken(wixMember, signingKey)
            sendJson(res, 200, {
                ok: true,
                token: adminToken,
                member: wixMember,
            })
            return
        }

        const token = extractBearerToken(req)
        const auth = await verifyAdminRequestToken(token, apiKey)
        if (!auth.authorized || !auth.member) {
            sendJson(res, auth.statusCode, {
                ok: false,
                authorized: false,
                reason: auth.reason,
                message: auth.message,
            })
            return
        }

        if (!apiKey) {
            sendJson(res, 500, {
                ok: false,
                message:
                    'Falta VITE_WIX_API_KEY / WIX_API_KEY en el servidor para guardar la configuración.',
            })
            return
        }

        const nextConfig = normalizeConfigPayload({
            metaPixelId: body.metaPixelId,
            metaEnabled: body.metaEnabled,
            facebookDomainVerification: body.facebookDomainVerification,
            metaCustomCode: body.metaCustomCode,
            seoEnabled: body.seoEnabled,
            seoTitle: body.seoTitle,
            seoDescription: body.seoDescription,
            seoKeywords: body.seoKeywords,
            ogTitle: body.ogTitle,
            ogDescription: body.ogDescription,
            ogImage: body.ogImage,
            googleEnabled: body.googleEnabled,
            googleTagId: body.googleTagId,
            googleSiteVerification: body.googleSiteVerification,
            customHeadCode: body.customHeadCode,
            customBodyCode: body.customBodyCode,
            customEnabled: body.customEnabled,
            updatedBy: auth.member.email,
            updatedAt: new Date().toISOString(),
        })

        try {
            const saved = await upsertStoredConfig(apiKey, siteId, nextConfig)
            sendJson(res, 200, {
                ok: true,
                source: saved.source || 'wix-cms',
                itemId: saved.itemId,
                config: saved.config,
            })
        } catch (err) {
            sendJson(res, 500, {
                ok: false,
                message:
                    err instanceof Error
                        ? err.message
                        : 'Error al guardar en Wix CMS ConfiguracionMeta.',
            })
        }
        return
    }

    sendJson(res, 405, { ok: false, message: 'Método no permitido.' })
}
