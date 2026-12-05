import { useTripSearch } from '../../context/TripContext'
import './CurrencySwitcher.css'

const CURRENCY_OPTIONS = [
    { code: 'MXN', flagUrl: 'https://flagcdn.com/w40/mx.png', alt: 'MXN' },
    { code: 'USD', flagUrl: 'https://flagcdn.com/w40/us.png', alt: 'USD' },
]

/**
 * CurrencySwitcher — Interactive MXN <-> USD currency toggle displaying:
 * 1) Official TC Banxico direct rate (baseRate)
 * 2) Preferential TC RUTAXASIA (-$0.50 MXN, governing all converted prices)
 *
 * Variants:
 * - 'inline': Editorial light card positioned above pricing & travel sections
 * - 'hero-dark': Frosted dark-glass card for dark cinematic hero & Signature sections
 * - 'ticket': Compact card inside the Boarding Pass (FloatingTicket) widget
 */
export default function CurrencySwitcher({ variant = 'inline', className = '' }) {
    const {
        currency,
        setCurrency,
        banxicoRate,
        effectiveRate,
        hideCurrencySwitcher,
    } = useTripSearch()

    if (hideCurrencySwitcher) return null

    const banxicoLabel = Number(banxicoRate || 19.75).toFixed(2)
    const rxaLabel = Number(effectiveRate || 19.25).toFixed(2)
    const tooltipText = `TC Banxico: 1 USD = $${banxicoLabel} MXN · TC RUTAXASIA (-$0.50 MXN): 1 USD = $${rxaLabel} MXN`

    const isDark = variant === 'hero-dark'
    const isTicket = variant === 'ticket'
    const containerClass = isTicket
        ? 'rxa-fx-ticket'
        : isDark
            ? 'rxa-fx-hero-dark'
            : 'rxa-fx-inline'

    const renderPill = () => (
        <div className={`rxa-fx-pill ${isDark ? 'rxa-fx-pill--dark' : 'rxa-fx-pill--light'}`}>
            {CURRENCY_OPTIONS.map((opt) => (
                <button
                    key={opt.code}
                    type="button"
                    onClick={() => setCurrency(opt.code)}
                    aria-pressed={currency === opt.code}
                    className={`rxa-fx-btn${currency === opt.code ? ' is-active' : ''}`}
                >
                    <img
                        src={opt.flagUrl}
                        alt=""
                        aria-hidden="true"
                        className="rxa-fx-flag"
                        loading="lazy"
                    />
                    <span>{opt.code}</span>
                </button>
            ))}
        </div>
    )

    return (
        <div
            className={`${containerClass} ${className}`.trim()}
            role="group"
            aria-label={isTicket ? 'Cambiar moneda del pase' : 'Cambiar moneda y ver tipo de cambio'}
            title={tooltipText}
        >
            <div className="rxa-fx-rates-stack">
                <div className="rxa-fx-row-banxico">
                    <span>TC Banxico:</span>
                    <span className="rxa-fx-banxico-val">
                        {!isTicket && <span className="rxa-fx-eq">1 USD = </span>}
                        ${banxicoLabel} MXN
                    </span>
                </div>
                <div className="rxa-fx-row-rxa">
                    <span className="rxa-fx-live-dot" aria-hidden="true" />
                    <span className="rxa-fx-rxa-title">TC RUTAXASIA:</span>
                    <strong className="rxa-fx-rxa-val">
                        {!isTicket && <span className="rxa-fx-eq">1 USD = </span>}
                        ${rxaLabel} MXN
                    </strong>
                    <span className="rxa-fx-discount-badge">-$0.50</span>
                </div>
            </div>
            {renderPill()}
        </div>
    )
}
