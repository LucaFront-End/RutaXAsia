import { useTripSearch } from '../../context/TripContext'
import './CurrencySwitcher.css'

/**
 * CurrencySwitcher — Interactive MXN <-> USD currency toggle displaying
 * the live Banxico + 0.80 MXN exchange rate.
 *
 * Variants:
 * - 'navbar': Dark translucent capsule tailored for the top navbar
 * - 'mobile-drawer': Full-width card inside the mobile slide-out drawer
 * - 'inline': Editorial light capsule positioned right above pricing sections
 */
export default function CurrencySwitcher({ variant = 'inline', className = '' }) {
    const { currency, setCurrency, effectiveRate, exchangeRate } = useTripSearch()
    const rateLabel = Number(effectiveRate || 20.55).toFixed(2)
    const sourceLabel = exchangeRate?.source === 'banxico-sie' || exchangeRate?.source === 'banxico-dof'
        ? 'Banxico'
        : 'TC'
    const tooltipText = `Tipo de cambio ${sourceLabel} activo: 1 USD = $${rateLabel} MXN`

    if (variant === 'mobile-drawer') {
        return (
            <div
                className={`rxa-fx-drawer-card ${className}`.trim()}
                role="group"
                aria-label="Cambiar moneda"
            >
                <div className="rxa-fx-drawer-info">
                    <span className="rxa-fx-drawer-eyebrow">MONEDA DE VISUALIZACIÓN</span>
                    <span className="rxa-fx-drawer-rate">
                        <span className="rxa-fx-live-dot" aria-hidden="true" />
                        <span>TC {sourceLabel}: 1 USD = <strong>${rateLabel} MXN</strong></span>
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

    if (variant === 'navbar') {
        return (
            <div
                className={`rxa-fx-navbar ${className}`.trim()}
                role="group"
                aria-label="Cambiar moneda y ver tipo de cambio"
                title={tooltipText}
            >
                <div className="rxa-fx-navbar-rate">
                    <span className="rxa-fx-live-dot" aria-hidden="true" />
                    <span className="rxa-fx-rate-prefix">TC</span>
                    <strong className="rxa-fx-rate-num">${rateLabel}</strong>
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
                            {curr}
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
