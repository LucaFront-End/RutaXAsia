import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import {
    TEMPORADAS,
    EXPERIENCIAS,
    HIGHLIGHTS_STRIP,
} from '../data/japonData'
import { TripCurrencyScope, useTripSearch } from '../context/TripContext'
import StepLibre from '../components/JaponTripBuilder/StepLibre'
import '../components/JaponTripBuilder/JaponTripBuilder.css'
import './pages.css'

/**
 * SakuraLibreUsdPage — Duplicated Sakura Libre experience page in pure USD.
 * Displays native USD CMS prices (`precioEnUsd`) without MXN conversion or currency switcher,
 * and without overwriting the user's global currency preference on other pages.
 *
 * Routes:
 * - /viajes/japon/sakura/libre-usd
 * - /sakura-libre-usd
 * - /viajes/sakura-libre-usd
 */
export default function SakuraLibreUsdPage() {
    const { tripSearch, updateTripSearch } = useTripSearch()
    const season = TEMPORADAS.sakura
    const exp = EXPERIENCIAS.libre

    useEffect(() => {
        window.scrollTo(0, 0)
        if (!tripSearch?.startDate || tripSearch.startDate < '2027-03-18' || tripSearch.startDate > '2027-04-15') {
            updateTripSearch({
                startDate: '2027-03-22',
                endDate: '2027-03-29',
                selectedMonth: 'Marzo 2027',
                temporada: 'sakura',
            })
        }
    }, [])

    return (
        <TripCurrencyScope forcedCurrency="USD" hideSwitcher={true}>
            <Helmet>
                <title>Sakura Libre (USD) — Japón a la Carta | RutaXAsia</title>
                <meta
                    name="description"
                    content={`${season.name} ${exp.name}: ${exp.tagline} Tarifas en dólares americanos (USD) con RutaXAsia.`}
                />
                <meta name="robots" content="noindex, nofollow" />
            </Helmet>

            {/* ===== STICKY SELECTION PATH ===== */}
            <div className="jac-selection-path">
                <div className="container jac-path-container">
                    <Link to="/viajes/japon" className="jac-path-step">
                        🇯🇵 Japón a la Carta
                    </Link>
                    <span className="jac-path-divider">/</span>
                    <Link to="/viajes/japon/sakura" className="jac-path-step">
                        {season.emoji} {season.name}
                    </Link>
                    <span className="jac-path-divider">/</span>
                    <span className="jac-path-step jac-path-step--active">
                        {exp.icon} {exp.name} · USD
                    </span>
                </div>
            </div>

            {/* ===== INTERACTIVE EXPERIENCE WRAPPER (PURE USD) ===== */}
            <div
                className="jtb-wrapper"
                style={{
                    '--jtb-primary': season.colors.primary,
                    '--jtb-bg': season.colors.bg,
                }}
            >
                <StepLibre season={season} temporadaKey="sakura" />
            </div>

            {/* ===== HIGHLIGHTS STRIP ===== */}
            <section className="jac-highlights-strip" style={{ background: season.colors.primary }}>
                <div className="container">
                    <div className="jac-highlights-row">
                        {HIGHLIGHTS_STRIP.map((h, i) => (
                            <div className="jac-highlight-item" key={i}>
                                <span className="jac-highlight-icon">{h.icon}</span>
                                <span className="jac-highlight-text">{h.text}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </TripCurrencyScope>
    )
}
