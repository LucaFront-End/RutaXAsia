import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    AUTHORIZED_META_ADMIN_EMAIL,
    DEFAULT_TRACKING_CONFIG,
    TRACKING_CONFIG_EVENT,
    fetchPublicTrackingConfig,
    loginStrictMetaAdmin,
    logoutMetaAdmin,
    normalizeTrackingConfig,
    saveTrackingConfig,
    startWixAdminOAuthLogin,
    verifyMetaAdminSession,
} from '../lib/trackingService'
import './MetaAdminPage.css'

function hasUnbalancedScriptTags(code) {
    const text = String(code || '')
    if (!text.trim()) return false
    const openCount = (text.match(/<script\b/gi) || []).length
    const closeCount = (text.match(/<\/script>/gi) || []).length
    return openCount !== closeCount
}

function extractPixelIdFromSnippet(snippet) {
    const text = String(snippet || '')
    const initMatch = text.match(/fbq\(\s*['"]init['"]\s*,\s*['"](\d{8,24})['"]/i)
    if (initMatch?.[1]) return initMatch[1]
    const imgMatch = text.match(/facebook\.com\/tr\?id=(\d{8,24})/i)
    if (imgMatch?.[1]) return imgMatch[1]
    return ''
}

function ToggleSwitch({ checked, onChange, label, description, id }) {
    return (
        <label
            htmlFor={id}
            className={`rxa-admin-toggle ${checked ? 'is-checked' : ''}`}
        >
            <div>
                <div className="rxa-admin-toggle-title">{label}</div>
                {description && (
                    <div className="rxa-admin-toggle-desc">{description}</div>
                )}
            </div>
            <div className="rxa-admin-switch-wrap">
                <input
                    id={id}
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => onChange(e.target.checked)}
                />
                <span aria-hidden="true" className="rxa-admin-switch-track">
                    <span className="rxa-admin-switch-knob" />
                </span>
            </div>
        </label>
    )
}

export default function MetaAdminPage() {
    const navigate = useNavigate()
    const [checkingSession, setCheckingSession] = useState(true)
    const [session, setSession] = useState({
        authorized: false,
        status: 'unauthenticated',
        email: '',
        member: null,
        message: '',
    })

    const [emailInput, setEmailInput] = useState(AUTHORIZED_META_ADMIN_EMAIL)
    const [passwordInput, setPasswordInput] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [authLoading, setAuthLoading] = useState(false)
    const [oauthLoading, setOauthLoading] = useState(false)
    const [authFeedback, setAuthFeedback] = useState(null)

    const [config, setConfig] = useState({ ...DEFAULT_TRACKING_CONFIG })
    const [configSource, setConfigSource] = useState('cargando')
    const [loadingConfig, setLoadingConfig] = useState(false)
    const [saving, setSaving] = useState(false)
    const [saveFeedback, setSaveFeedback] = useState(null)
    const [copiedLinkKey, setCopiedLinkKey] = useState('')
    const [fbqLive, setFbqLive] = useState(
        () => typeof window !== 'undefined' && typeof window.fbq === 'function'
    )

    useEffect(() => {
        const syncFbqState = () => {
            setFbqLive(
                typeof window !== 'undefined' && typeof window.fbq === 'function'
            )
        }
        const timer = window.setTimeout(syncFbqState, 250)
        const onConfigUpdated = () => window.setTimeout(syncFbqState, 150)
        window.addEventListener(TRACKING_CONFIG_EVENT, onConfigUpdated)
        return () => {
            window.clearTimeout(timer)
            window.removeEventListener(TRACKING_CONFIG_EVENT, onConfigUpdated)
        }
    }, [config.metaEnabled, config.metaPixelId])

    const handleCopyLink = async (key, url) => {
        try {
            await navigator.clipboard.writeText(url)
            setCopiedLinkKey(key)
            window.setTimeout(
                () => setCopiedLinkKey((prev) => (prev === key ? '' : prev)),
                2200
            )
        } catch {
            // ignore clipboard errors
        }
    }

    const loadConfig = useCallback(async () => {
        setLoadingConfig(true)
        try {
            const res = await fetchPublicTrackingConfig()
            if (res?.config) {
                setConfig(normalizeTrackingConfig(res.config))
                setConfigSource(res.source || 'wix-cms')
            }
        } finally {
            setLoadingConfig(false)
        }
    }, [])

    const refreshAuthAndConfig = useCallback(async () => {
        setCheckingSession(true)
        try {
            const verified = await verifyMetaAdminSession()
            setSession(verified)
            if (verified.authorized) {
                await loadConfig()
            }
        } finally {
            setCheckingSession(false)
        }
    }, [loadConfig])

    useEffect(() => {
        void refreshAuthAndConfig()
    }, [refreshAuthAndConfig])

    const handleLoginSubmit = async (e) => {
        e.preventDefault()
        setAuthFeedback(null)
        setAuthLoading(true)
        try {
            const result = await loginStrictMetaAdmin({
                email: emailInput,
                password: passwordInput,
            })

            if (!result.success) {
                setAuthFeedback({
                    type: 'error',
                    text: result.message || 'No fue posible iniciar sesión.',
                })
                return
            }

            setPasswordInput('')
            await refreshAuthAndConfig()
        } finally {
            setAuthLoading(false)
        }
    }

    const handleOAuthLogin = async () => {
        setAuthFeedback(null)
        setOauthLoading(true)
        try {
            const res = await startWixAdminOAuthLogin('/admin-meta')
            if (!res?.success) {
                setOauthLoading(false)
                setAuthFeedback({
                    type: 'info',
                    text: 'No se pudo iniciar la redirección hacia Wix Login. Usa tu contraseña de acceso.',
                })
            }
        } catch {
            setOauthLoading(false)
            setAuthFeedback({
                type: 'error',
                text: 'Error al iniciar la redirección de Wix OAuth.',
            })
        }
    }

    const handleLogout = async () => {
        await logoutMetaAdmin()
        setSession({
            authorized: false,
            status: 'unauthenticated',
            email: '',
            member: null,
            message: `Sesión cerrada. Ingresa con ${AUTHORIZED_META_ADMIN_EMAIL}.`,
        })
        setAuthFeedback(null)
        setSaveFeedback(null)
    }

    const handleSave = async (e) => {
        e.preventDefault()
        setSaveFeedback(null)
        setSaving(true)
        try {
            const result = await saveTrackingConfig(config)
            if (!result.success) {
                setSaveFeedback({
                    type: 'error',
                    text: result.message || 'No se pudo guardar la configuración.',
                })
                if (result.status === 401 || result.status === 403) {
                    await refreshAuthAndConfig()
                }
                return
            }

            if (result.config) {
                setConfig(normalizeTrackingConfig(result.config))
                setConfigSource(result.source || 'wix-cms')
            }
            setSaveFeedback({
                type: 'success',
                text: 'Configuración publicada en Wix (ConfiguracionMeta) y aplicada globalmente en todo RutaXAsia.',
            })
        } finally {
            setSaving(false)
        }
    }

    const handleAutoExtractPixelId = () => {
        const found =
            extractPixelIdFromSnippet(config.metaCustomCode) ||
            extractPixelIdFromSnippet(config.customHeadCode)
        if (!found) {
            setSaveFeedback({
                type: 'info',
                text: "No se detectó un ID numérico de Pixel (fbq('init', '...')) en los snippets actuales.",
            })
            return
        }
        setConfig((prev) => ({
            ...prev,
            metaPixelId: found,
            metaEnabled: true,
        }))
        setSaveFeedback({
            type: 'success',
            text: `Pixel ID detectado y cargado: ${found}. Presiona "Guardar y Publicar Globalmente" para aplicarlo.`,
        })
    }

    const handleTestPageView = () => {
        if (typeof window === 'undefined' || typeof window.fbq !== 'function') {
            setSaveFeedback({
                type: 'info',
                text: 'window.fbq aún no está activo. Activa Meta Pixel con tu Pixel ID y guarda primero.',
            })
            return
        }
        window.fbq('track', 'PageView')
        setSaveFeedback({
            type: 'success',
            text: `Evento de prueba fbq('track', 'PageView') enviado correctamente (Pixel ${config.metaPixelId || 'activo'}).`,
        })
    }

    const scriptWarnings = useMemo(() => {
        const warnings = []
        if (hasUnbalancedScriptTags(config.metaCustomCode)) {
            warnings.push(
                'El bloque de código adicional de Meta tiene etiquetas <script> sin cerrar.'
            )
        }
        if (hasUnbalancedScriptTags(config.customHeadCode)) {
            warnings.push(
                'El bloque de código para <head> tiene etiquetas <script> sin cerrar.'
            )
        }
        if (hasUnbalancedScriptTags(config.customBodyCode)) {
            warnings.push(
                'El bloque de código para <body> tiene etiquetas <script> sin cerrar.'
            )
        }
        return warnings
    }, [config.metaCustomCode, config.customHeadCode, config.customBodyCode])

    const siteOrigin =
        typeof window !== 'undefined' && !window.location.origin.includes('localhost')
            ? window.location.origin
            : 'https://www.rutaxasia.com'

    const sitemapLinks = [
        {
            key: 'sitemap-index',
            label: 'Sitemap Principal (Índice XML)',
            url: `${siteOrigin}/sitemap.xml`,
        },
        {
            key: 'sitemap-main',
            label: 'Sitemap General (Páginas, Viajes, Tours y Blog)',
            url: `${siteOrigin}/sitemap.xml?type=main`,
        },
        {
            key: 'sitemap-landings',
            label: 'Sitemap Landings por Ciudad / Zonas',
            url: `${siteOrigin}/sitemap-landings.xml`,
        },
    ]

    return (
        <div className="rxa-admin-page">
            <div className="rxa-admin-container">
                {/* Top Bar */}
                <div className="rxa-admin-topbar">
                    <button
                        type="button"
                        onClick={() => navigate('/')}
                        className="rxa-admin-back"
                    >
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M19 12H5M12 19l-7-7 7-7" />
                        </svg>
                        Volver a RutaXAsia
                    </button>

                    <div className="rxa-admin-lock-badge">
                        <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#60A5FA"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                        Acceso exclusivo: {AUTHORIZED_META_ADMIN_EMAIL}
                    </div>
                </div>

                {/* Hero Card */}
                <div className="rxa-admin-hero">
                    <div className="rxa-admin-hero-inner">
                        <div>
                            <span className="rxa-admin-eyebrow">
                                ✦ Consola Privada · Meta Pixel, Meta Tags &amp; Tracking Global
                            </span>
                            <h1>Administrador de Meta Pixel y Meta Tags</h1>
                            <p>
                                Administra tu Pixel de Meta (Facebook / Instagram Ads), Meta Tags
                                SEO y Open Graph, códigos de Google Tag Manager / GA4 / Search Console
                                en <code>&lt;head&gt;</code> y <code>&lt;body&gt;</code> para todo RutaXAsia.
                            </p>
                        </div>

                        {session.authorized && session.member && (
                            <div className="rxa-admin-session-box">
                                <div className="rxa-admin-session-label">SESIÓN AUTORIZADA</div>
                                <div className="rxa-admin-session-name">
                                    {session.member.name}
                                </div>
                                <div className="rxa-admin-session-email">
                                    {session.member.email}
                                </div>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="rxa-admin-logout-btn"
                                >
                                    Cerrar sesión
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Loading State */}
                {checkingSession && (
                    <div className="rxa-admin-loading">
                        Verificando rol autorizado...
                    </div>
                )}

                {/* Auth Gate */}
                {!checkingSession && !session.authorized && (
                    <div className="rxa-admin-auth-card">
                        {session.status === 'forbidden' ? (
                            <div className="rxa-admin-forbidden">
                                <div className="rxa-admin-forbidden-title">
                                    ⚠ Acceso Denegado · Rol No Autorizado
                                </div>
                                <p>
                                    La sesión actual ({session.email || 'otra cuenta'}) no
                                    corresponde al rol autorizado. Solo{' '}
                                    <strong>{AUTHORIZED_META_ADMIN_EMAIL}</strong> puede modificar
                                    el seguimiento y meta etiquetas globales.
                                </p>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="rxa-admin-submit-btn"
                                >
                                    Cerrar sesión actual e ingresar con Wix Partner
                                </button>
                            </div>
                        ) : (
                            <div>
                                <div className="rxa-admin-auth-badge">
                                    ✦ Autenticación Requerida
                                </div>
                                <h2 className="rxa-admin-auth-title">
                                    Inicia sesión con tu cuenta administrativa
                                </h2>
                                <p className="rxa-admin-auth-desc">
                                    Ingresa las credenciales autorizadas asociadas a{' '}
                                    <strong>{AUTHORIZED_META_ADMIN_EMAIL}</strong>.
                                </p>
                            </div>
                        )}

                        {authFeedback && (
                            <div
                                className={`rxa-admin-alert rxa-admin-alert--${authFeedback.type}`}
                            >
                                <span>{authFeedback.text}</span>
                            </div>
                        )}

                        <form onSubmit={handleLoginSubmit} className="rxa-admin-form">
                            <div>
                                <label htmlFor="rxa-admin-email" className="rxa-admin-label">
                                    Usuario / Correo autorizado
                                </label>
                                <input
                                    id="rxa-admin-email"
                                    type="email"
                                    required
                                    value={emailInput}
                                    onChange={(e) => setEmailInput(e.target.value)}
                                    placeholder={AUTHORIZED_META_ADMIN_EMAIL}
                                    className="rxa-admin-input"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="rxa-admin-password"
                                    className="rxa-admin-label"
                                >
                                    Contraseña de acceso
                                </label>
                                <div className="rxa-admin-password-wrap">
                                    <input
                                        id="rxa-admin-password"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        value={passwordInput}
                                        onChange={(e) => setPasswordInput(e.target.value)}
                                        placeholder="Ingresa tu contraseña"
                                        className="rxa-admin-input"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={
                                            showPassword ? 'Ocultar contraseña' : 'Ver contraseña'
                                        }
                                        className="rxa-admin-eye-btn"
                                    >
                                        {showPassword ? (
                                            <svg
                                                width="17"
                                                height="17"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                                                <line x1="1" y1="1" x2="23" y2="23" />
                                            </svg>
                                        ) : (
                                            <svg
                                                width="17"
                                                height="17"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                                <circle cx="12" cy="12" r="3" />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={authLoading}
                                className="rxa-admin-submit-btn"
                            >
                                {authLoading ? 'Verificando acceso...' : 'Entrar al Administrador'}
                            </button>
                        </form>

                        <div className="rxa-admin-divider">
                            <span />o acceso con Wix OAuth<span />
                        </div>

                        <button
                            type="button"
                            onClick={handleOAuthLogin}
                            disabled={oauthLoading}
                            className="rxa-admin-oauth-btn"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                                <path
                                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                    fill="#4285F4"
                                />
                                <path
                                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                    fill="#34A853"
                                />
                                <path
                                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                    fill="#FBBC05"
                                />
                                <path
                                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                    fill="#EA4335"
                                />
                            </svg>
                            {oauthLoading
                                ? 'Redirigiendo a Wix...'
                                : 'Continuar con Google (Wix)'}
                        </button>
                    </div>
                )}

                {/* Authorized Editor Console */}
                {!checkingSession && session.authorized && (
                    <form onSubmit={handleSave} className="rxa-admin-console">
                        {/* Status Cards */}
                        <div className="rxa-admin-status-grid">
                            <div className="rxa-admin-stat-card">
                                <div className="rxa-admin-stat-label">Estado Meta Pixel</div>
                                <div
                                    className={`rxa-admin-stat-val ${
                                        config.metaEnabled && config.metaPixelId
                                            ? 'is-active'
                                            : 'is-muted'
                                    }`}
                                >
                                    ●{' '}
                                    {config.metaEnabled && config.metaPixelId
                                        ? `Activo (${config.metaPixelId})`
                                        : 'Desactivado'}
                                </div>
                            </div>

                            <div className="rxa-admin-stat-card">
                                <div className="rxa-admin-stat-label">
                                    SDK Meta en Navegador (fbq)
                                </div>
                                <div
                                    className={`rxa-admin-stat-val ${
                                        fbqLive ? 'is-active' : 'is-muted'
                                    }`}
                                >
                                    {fbqLive
                                        ? '✓ Cargado y escuchando rutas'
                                        : 'En espera de activación'}
                                </div>
                            </div>

                            <div className="rxa-admin-stat-card">
                                <div className="rxa-admin-stat-label">Sincronización</div>
                                <div className="rxa-admin-stat-val">
                                    {config.updatedAt
                                        ? `Actualizado: ${new Date(
                                              config.updatedAt
                                          ).toLocaleString('es-MX')}`
                                        : `ConfiguracionMeta (${configSource})`}
                                </div>
                            </div>
                        </div>

                        {saveFeedback && (
                            <div
                                className={`rxa-admin-alert rxa-admin-alert--${saveFeedback.type}`}
                            >
                                <span>{saveFeedback.text}</span>
                            </div>
                        )}

                        {scriptWarnings.length > 0 && (
                            <div className="rxa-admin-warning-box">
                                <strong>Revisión de sintaxis:</strong>{' '}
                                {scriptWarnings.join(' ')}
                            </div>
                        )}

                        {/* Section 1: Meta Pixel */}
                        <section className="rxa-admin-card">
                            <div className="rxa-admin-card-header">
                                <div>
                                    <h2 className="rxa-admin-card-title">
                                        1. Meta Pixel y Verificación de Dominio (Facebook Ads)
                                    </h2>
                                    <p className="rxa-admin-card-sub">
                                        Activa tu Pixel ID oficial con seguimiento automático de{' '}
                                        <code>PageView</code> en cada navegación y verificación de
                                        dominio de Business Suite.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleAutoExtractPixelId}
                                    className="rxa-admin-secondary-btn"
                                >
                                    ✦ Extraer ID de snippet pegado
                                </button>
                            </div>

                            <ToggleSwitch
                                id="rxa-toggle-meta-enabled"
                                checked={config.metaEnabled}
                                onChange={(val) =>
                                    setConfig((prev) => ({ ...prev, metaEnabled: val }))
                                }
                                label="Activar Meta Pixel en todo el sitio"
                                description="Inyecta fbevents.js, inicializa tu Pixel ID y registra PageView + eventos de reserva."
                            />

                            <div className="rxa-admin-two-col">
                                <div>
                                    <label
                                        htmlFor="rxa-meta-pixel-id"
                                        className="rxa-admin-label"
                                    >
                                        Meta Pixel ID (solo dígitos)
                                    </label>
                                    <input
                                        id="rxa-meta-pixel-id"
                                        type="text"
                                        inputMode="numeric"
                                        value={config.metaPixelId}
                                        onChange={(e) =>
                                            setConfig((prev) => ({
                                                ...prev,
                                                metaPixelId: e.target.value
                                                    .replace(/\D/g, '')
                                                    .slice(0, 24),
                                            }))
                                        }
                                        placeholder="Ej. 1395401592515685"
                                        className="rxa-admin-input rxa-admin-input--mono"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="rxa-fb-domain-verification"
                                        className="rxa-admin-label"
                                    >
                                        Meta Tag facebook-domain-verification
                                    </label>
                                    <input
                                        id="rxa-fb-domain-verification"
                                        type="text"
                                        value={config.facebookDomainVerification}
                                        onChange={(e) =>
                                            setConfig((prev) => ({
                                                ...prev,
                                                facebookDomainVerification: e.target.value,
                                            }))
                                        }
                                        placeholder="Ej. zeefw7q4z4fxrbrf0buejs0dxeimwk"
                                        className="rxa-admin-input rxa-admin-input--mono"
                                    />
                                </div>
                            </div>

                            {config.metaPixelId && (
                                <div className="rxa-admin-preview-box">
                                    <div className="rxa-admin-preview-comment">
                                        // Vista previa automática al activar:
                                    </div>
                                    <div>{`fbq('init', '${config.metaPixelId}');`}</div>
                                    <div>{`fbq('track', 'PageView');`}</div>
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="rxa-meta-custom-code"
                                    className="rxa-admin-label"
                                >
                                    Código adicional de Meta (Conversion API, eventos o snippet
                                    completo)
                                </label>
                                <textarea
                                    id="rxa-meta-custom-code"
                                    rows={4}
                                    value={config.metaCustomCode}
                                    onChange={(e) =>
                                        setConfig((prev) => ({
                                            ...prev,
                                            metaCustomCode: e.target.value,
                                        }))
                                    }
                                    placeholder={
                                        '<!-- Ejemplo: <meta name="facebook-domain-verification" content="..." /> o eventos personalizados fbq(...) -->'
                                    }
                                    className="rxa-admin-textarea rxa-admin-textarea--mono"
                                />
                            </div>
                        </section>

                        {/* Section 2: Meta Tags SEO, Open Graph & Google Tag */}
                        <section className="rxa-admin-card">
                            <div>
                                <h2 className="rxa-admin-card-title">
                                    2. Meta Tags SEO, Open Graph y Google Tag (GA4 / Search Console)
                                </h2>
                                <p className="rxa-admin-card-sub">
                                    Edita los Meta Tags globales de título, descripción, palabras
                                    clave, Open Graph para redes sociales y Google Analytics /
                                    Search Console.
                                </p>
                            </div>

                            <ToggleSwitch
                                id="rxa-toggle-seo-enabled"
                                checked={config.seoEnabled}
                                onChange={(val) =>
                                    setConfig((prev) => ({ ...prev, seoEnabled: val }))
                                }
                                label="Aplicar Meta Tags SEO / Open Graph dinámicos"
                                description="Actualiza título, descripción, keywords y Open Graph desde esta consola."
                            />

                            <div>
                                <label htmlFor="rxa-seo-title" className="rxa-admin-label">
                                    Meta Title Principal (&lt;title&gt;)
                                </label>
                                <input
                                    id="rxa-seo-title"
                                    type="text"
                                    value={config.seoTitle}
                                    onChange={(e) =>
                                        setConfig((prev) => ({ ...prev, seoTitle: e.target.value }))
                                    }
                                    placeholder="RutaXAsia | Agencia #1 de Viajes a Japón desde México"
                                    className="rxa-admin-input"
                                />
                            </div>

                            <div>
                                <label htmlFor="rxa-seo-description" className="rxa-admin-label">
                                    Meta Description (&lt;meta name=&quot;description&quot;&gt;)
                                </label>
                                <textarea
                                    id="rxa-seo-description"
                                    rows={3}
                                    value={config.seoDescription}
                                    onChange={(e) =>
                                        setConfig((prev) => ({
                                            ...prev,
                                            seoDescription: e.target.value,
                                        }))
                                    }
                                    placeholder="Descripción principal para buscadores (Google)..."
                                    className="rxa-admin-textarea"
                                />
                            </div>

                            <div>
                                <label htmlFor="rxa-seo-keywords" className="rxa-admin-label">
                                    Meta Keywords Globales (&lt;meta name=&quot;keywords&quot;&gt;)
                                </label>
                                <textarea
                                    id="rxa-seo-keywords"
                                    rows={2}
                                    value={config.seoKeywords}
                                    onChange={(e) =>
                                        setConfig((prev) => ({
                                            ...prev,
                                            seoKeywords: e.target.value,
                                        }))
                                    }
                                    placeholder="agencia de viajes México, viajes a Japón, tours a Japón..."
                                    className="rxa-admin-textarea"
                                />
                            </div>

                            <div className="rxa-admin-two-col">
                                <div>
                                    <label htmlFor="rxa-og-title" className="rxa-admin-label">
                                        Open Graph Title (og:title)
                                    </label>
                                    <input
                                        id="rxa-og-title"
                                        type="text"
                                        value={config.ogTitle}
                                        onChange={(e) =>
                                            setConfig((prev) => ({
                                                ...prev,
                                                ogTitle: e.target.value,
                                            }))
                                        }
                                        placeholder="Título al compartir en WhatsApp / Facebook"
                                        className="rxa-admin-input"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="rxa-og-image" className="rxa-admin-label">
                                        Open Graph Image URL (og:image)
                                    </label>
                                    <input
                                        id="rxa-og-image"
                                        type="text"
                                        value={config.ogImage}
                                        onChange={(e) =>
                                            setConfig((prev) => ({
                                                ...prev,
                                                ogImage: e.target.value,
                                            }))
                                        }
                                        placeholder="https://www.rutaxasia.com/logo.png"
                                        className="rxa-admin-input rxa-admin-input--mono"
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="rxa-og-description" className="rxa-admin-label">
                                    Open Graph Description (og:description)
                                </label>
                                <textarea
                                    id="rxa-og-description"
                                    rows={2}
                                    value={config.ogDescription}
                                    onChange={(e) =>
                                        setConfig((prev) => ({
                                            ...prev,
                                            ogDescription: e.target.value,
                                        }))
                                    }
                                    placeholder="Descripción al compartir en WhatsApp / Facebook..."
                                    className="rxa-admin-textarea"
                                />
                            </div>

                            <div className="rxa-admin-subblock">
                                <ToggleSwitch
                                    id="rxa-toggle-google-enabled"
                                    checked={config.googleEnabled}
                                    onChange={(val) =>
                                        setConfig((prev) => ({ ...prev, googleEnabled: val }))
                                    }
                                    label="Activar Google Tag (gtag.js · GA4 / Google Ads)"
                                    description="Inyecta Google Analytics / Google Ads automáticamente en cada ruta."
                                />

                                <div className="rxa-admin-two-col">
                                    <div>
                                        <label htmlFor="rxa-google-tag-id" className="rxa-admin-label">
                                            Google Tag ID (G-XXXX / AW-XXXX)
                                        </label>
                                        <input
                                            id="rxa-google-tag-id"
                                            type="text"
                                            value={config.googleTagId}
                                            onChange={(e) =>
                                                setConfig((prev) => ({
                                                    ...prev,
                                                    googleTagId: e.target.value.trim(),
                                                }))
                                            }
                                            placeholder="Ej. G-QVQ0W5YF1B"
                                            className="rxa-admin-input rxa-admin-input--mono"
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="rxa-google-site-verification"
                                            className="rxa-admin-label"
                                        >
                                            Meta Tag google-site-verification
                                        </label>
                                        <input
                                            id="rxa-google-site-verification"
                                            type="text"
                                            value={config.googleSiteVerification}
                                            onChange={(e) =>
                                                setConfig((prev) => ({
                                                    ...prev,
                                                    googleSiteVerification: e.target.value,
                                                }))
                                            }
                                            placeholder="Token de Google Search Console"
                                            className="rxa-admin-input rxa-admin-input--mono"
                                        />
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Section 3: Custom Head & Body Scripts */}
                        <section className="rxa-admin-card">
                            <div>
                                <h2 className="rxa-admin-card-title">
                                    3. Código Personalizado Global (&lt;head&gt; y &lt;body&gt;)
                                </h2>
                                <p className="rxa-admin-card-sub">
                                    Agrega etiquetas de Google Tag Manager, TikTok Pixel, Hotjar,
                                    verificaciones extra o scripts adicionales en todo el sitio.
                                </p>
                            </div>

                            <ToggleSwitch
                                id="rxa-toggle-custom-enabled"
                                checked={config.customEnabled}
                                onChange={(val) =>
                                    setConfig((prev) => ({ ...prev, customEnabled: val }))
                                }
                                label="Activar código personalizado en todo el sitio"
                                description="Ejecuta los bloques de <head> y <body> para todos los visitantes."
                            />

                            <div>
                                <label
                                    htmlFor="rxa-custom-head-code"
                                    className="rxa-admin-label"
                                >
                                    Scripts / Etiquetas en &lt;head&gt;
                                </label>
                                <textarea
                                    id="rxa-custom-head-code"
                                    rows={5}
                                    value={config.customHeadCode}
                                    onChange={(e) =>
                                        setConfig((prev) => ({
                                            ...prev,
                                            customHeadCode: e.target.value,
                                        }))
                                    }
                                    placeholder={
                                        '<!-- Pega aquí tu código <script>...</script> o <meta ...> para el <head> -->'
                                    }
                                    className="rxa-admin-textarea rxa-admin-textarea--mono"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="rxa-custom-body-code"
                                    className="rxa-admin-label"
                                >
                                    Scripts / Noscript en &lt;body&gt;
                                </label>
                                <textarea
                                    id="rxa-custom-body-code"
                                    rows={4}
                                    value={config.customBodyCode}
                                    onChange={(e) =>
                                        setConfig((prev) => ({
                                            ...prev,
                                            customBodyCode: e.target.value,
                                        }))
                                    }
                                    placeholder={
                                        '<!-- Pega aquí tu <noscript>...</noscript> o <script>...</script> para el <body> -->'
                                    }
                                    className="rxa-admin-textarea rxa-admin-textarea--mono"
                                />
                            </div>
                        </section>

                        {/* Section 4: Connected Pixel + DataLayer Events */}
                        <section className="rxa-admin-card">
                            <div>
                                <h2 className="rxa-admin-card-title">
                                    4. Eventos Conectados (Meta Pixel + DataLayer)
                                </h2>
                                <p className="rxa-admin-card-sub">
                                    Eventos automáticos disparados durante el recorrido de reserva
                                    y cotización en RutaXAsia.
                                </p>
                            </div>

                            <div className="rxa-admin-events-grid">
                                <div className="rxa-admin-event-pill">
                                    <div className="rxa-admin-event-name">PageView</div>
                                    <div className="rxa-admin-event-desc">
                                        Disparo automático en cada cambio de ruta y recarga del
                                        sitio.
                                    </div>
                                </div>
                                <div className="rxa-admin-event-pill">
                                    <div className="rxa-admin-event-name">ViewContent</div>
                                    <div className="rxa-admin-event-desc">
                                        Seguimiento preparado para fichas de viajes y experiencias.
                                    </div>
                                </div>
                                <div className="rxa-admin-event-pill">
                                    <div className="rxa-admin-event-name">InitiateCheckout</div>
                                    <div className="rxa-admin-event-desc">
                                        Al abrir el modal de reserva con el total real en MXN.
                                    </div>
                                </div>
                                <div className="rxa-admin-event-pill">
                                    <div className="rxa-admin-event-name">Lead</div>
                                    <div className="rxa-admin-event-desc">
                                        Al enviar una solicitud de apartado, pago o cotización.
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Section 5: Sitemaps */}
                        <section className="rxa-admin-card">
                            <div>
                                <h2 className="rxa-admin-card-title">
                                    5. Enlaces de Sitemaps SEO Oficiales
                                </h2>
                                <p className="rxa-admin-card-sub">
                                    Copia cualquier enlace directamente para Google Search Console o
                                    validación de indexación.
                                </p>
                            </div>

                            {sitemapLinks.map((item) => (
                                <div key={item.key} className="rxa-admin-feed-item">
                                    <div className="rxa-admin-feed-label">{item.label}</div>
                                    <div className="rxa-admin-feed-row">
                                        <input
                                            type="text"
                                            readOnly
                                            value={item.url}
                                            onFocus={(e) => e.target.select()}
                                            className="rxa-admin-feed-input"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleCopyLink(item.key, item.url)}
                                            className={`rxa-admin-feed-btn ${
                                                copiedLinkKey === item.key ? 'is-copied' : ''
                                            }`}
                                        >
                                            {copiedLinkKey === item.key ? '✓ Copiado' : 'Copiar URL'}
                                        </button>
                                        <a
                                            href={item.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="rxa-admin-feed-btn"
                                        >
                                            Abrir ↗
                                        </a>
                                    </div>
                                </div>
                            ))}
                        </section>

                        {/* Footer Action Bar */}
                        <div className="rxa-admin-actions-bar">
                            <div className="rxa-admin-actions-left">
                                <button
                                    type="button"
                                    onClick={loadConfig}
                                    disabled={loadingConfig || saving}
                                    className="rxa-admin-secondary-btn"
                                >
                                    {loadingConfig
                                        ? 'Recargando...'
                                        : '↻ Recargar configuración'}
                                </button>

                                <button
                                    type="button"
                                    onClick={handleTestPageView}
                                    className="rxa-admin-secondary-btn"
                                >
                                    ● Probar evento PageView
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={saving}
                                className="rxa-admin-publish-btn"
                            >
                                {saving ? 'Publicando...' : 'Guardar y Publicar Globalmente'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    )
}
