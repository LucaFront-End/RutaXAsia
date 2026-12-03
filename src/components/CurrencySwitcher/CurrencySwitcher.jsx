import { useTripSearch } from '../../context/TripContext'
import './CurrencySwitcher.css'

/**
 * CurrencySwitcher — Interactive MXN <-> USD currency toggle displaying
 * the live Banxico + 0.80 MXN exchange rate across travel pages.
 *
 * Variants:
 * - 'inline': Editorial light capsule positioned right above pricing & travel sections
 * - 'hero-dark': Frosted dark-glass capsule for dark cinematic hero & Signature sections
 * - 'ticket': Compact strip inside the Boarding Pass (FloatingTicket) widget
 */
export default function CurrencySwitcher({ variant = 'inline', className = '' }) {
    const { currency, setCurrency, effectiveRate, exchangeRate, hideCurrencySwitcher } = useTripSearch()
    if (hideCurrencySwitcher) return null
    const rateLabel = Number(effectiveRate || 20.55).toFixed(2)
    const sourceLabel = exchangeRate?.source === 'banxico-sie' || exchangeRate?.source === 'banxico-dof'
        ? 'Banxico'
        : 'TC'
    const tooltipText = `Tipo de cambio ${sourceLabel} activo: 1 USD = $${rateLabel} MXN`

    if (variant === 'hero-dark') {
        return (
            <div
                className={`rxa-fx-hero-dark ${className}`.trim()}
                role="group"
                aria-label="Cambiar moneda y ver tipo de cambio"
                title={tooltipText}
            >
                <div className="rxa-fx-hero-rate">
                    <span className="rxa-fx-live-dot" aria-hidden="true" />
                    <span className="rxa-fx-hero-label">
                        TC {sourceLabel}: <strong>1 USD = ${rateLabel} MXN</strong>
                    </span>
                </div>
                <div className="rxa-fx-pill rxa-fx-pill--dark">
                    {['MXN', 'USD'].map((curr) => (
                        <button
                            key={curr}
                            type="button"
                            onClick={() => setCurrency(curr)}
                            aria-pressed={currency === curr}
                            className={`rxa-fx-btn${currency === curr ? ' is-active' : ''}`}
                        >
                            {curr === 'MXN' ? '🇲🇽 MXN' : '🇺🇸 USD'}
                        </button>
                    ))}
                </div>
            </div>
        )
    }

    if (variant === 'ticket') {
        return (
            <div
                className={`rxa-fx-ticket ${className}`.trim()}
                role="group"
                aria-label="Cambiar moneda del pase"
                title={tooltipText}
            >
                <div className="rxa-fx-ticket-rate">
                    <span className="rxa-fx-live-dot" aria-hidden="true" />
                    <span>
                        TC {sourceLabel}: <strong>${rateLabel}</strong>
                    </span>
                </div>
                <div className="rxa-fx-pill rxa-fx-pill--light">
                    {['MXN', 'USD'].map((curr) => (
                        <button
                            key={curr}
                            type="button"
                            onClick={() => setCurrency(curr)}
                            aria-pressed={currency === curr}
                            className={`rxa-fx-btn${currency === curr ? ' is-active' : ''}`}
                        >
                            {curr === 'MXN' ? '🇲🇽 MXN' : '🇺🇸 USD'}
                        </button>
                    ))}
                </div>
            </div>
        )
    }

    return (
        <div
            className={`rxa-fx-inline ${className}`.trim()}
            role="group"
            aria-label="Cambiar moneda y ver tipo de cambio"
            title={tooltipText}
        >
            <div className="rxa-fx-inline-rate">
                <span className="rxa-fx-live-dot" aria-hidden="true" />
                <span className="rxa-fx-inline-label">
                    TC {sourceLabel}: <strong>1 USD = ${rateLabel} MXN</strong>
                </span>
            </div>
            <div className="rxa-fx-pill rxa-fx-pill--light">
                {['MXN', 'USD'].map((curr) => (
                    <button
                        key={curr}
                        type="button"
                        onClick={() => setCurrency(curr)}
                        aria-pressed={currency === curr}
                        className={`rxa-fx-btn${currency === curr ? ' is-active' : ''}`}
                    >
                        {curr === 'MXN' ? '🇲🇽 MXN' : '🇺🇸 USD'}
                    </button>
                ))}
            </div>
        </div>
    )
}
