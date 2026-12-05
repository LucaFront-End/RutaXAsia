import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { fetchPreciosCategoriasDiasWithMeta } from '../lib/wixClient'
import { syncSeasonsWithCms, SEASONS_INFO } from '../utils/seasonDates'

const TripContext = createContext()

const CURRENCY_STORAGE_KEY = 'rutaxasia_currency_v1'
const FX_STORAGE_KEY = 'rutaxasia_fx_rate_v2'
const FALLBACK_BASE_RATE = 19.75
const FALLBACK_EFFECTIVE_RATE = 19.25

const DEFAULT_TRIP_SEARCH = {
    destino: 'japon',
    dateMode: 'exact',
    startDate: '2026-10-20',
    endDate: '2026-10-29',
    selectedMonth: 'Octubre 2026',
    adults: 2,
    children: 0,
}

function readStoredCurrency() {
    if (typeof window === 'undefined') return 'MXN'
    try {
        const val = window.localStorage.getItem(CURRENCY_STORAGE_KEY)
        if (val === 'USD' || val === 'MXN') return val
    } catch {
        // ignore storage errors
    }
    return 'MXN'
}

function readStoredFxRate() {
    if (typeof window === 'undefined') return null
    try {
        const raw = window.localStorage.getItem(FX_STORAGE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed.effectiveRate === 'number' && parsed.effectiveRate > 0) {
            return parsed
        }
    } catch {
        // ignore storage errors
    }
    return null
}

function formatPriceValue(amountMxn, currency, effectiveRate, opts = {}) {
    const decimals = typeof opts?.decimals === 'number' ? opts.decimals : 0
    const rawMxn = Number(amountMxn)
    const safeMxn = Number.isFinite(rawMxn) ? rawMxn : 0

    if (currency === 'USD') {
        const useExactUsd =
            typeof opts?.priceUsd === 'number' &&
            Number.isFinite(opts.priceUsd) &&
            opts.priceUsd > 0
        const rawUsd = useExactUsd ? opts.priceUsd : safeMxn / effectiveRate
        const roundedUsd =
            decimals === 0 ? Math.round(rawUsd) : Number(rawUsd.toFixed(decimals))
        const formatted = roundedUsd.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
        })
        return opts?.showCode ? `$${formatted} USD` : `$${formatted}`
    }

    const roundedMxn =
        decimals === 0 ? Math.round(safeMxn) : Number(safeMxn.toFixed(decimals))
    const formatted = roundedMxn.toLocaleString('es-MX', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    })
    return opts?.showCode ? `$${formatted} MXN` : `$${formatted}`
}

function formatPriceString(text, currency, effectiveRate) {
    if (!text || typeof text !== 'string') {
        return text || ''
    }
    if (currency === 'USD') {
        let out = text.replace(
            /\$([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.\d+)?\s*MXN\b/gi,
            (match, numStr) => {
                const n = parseFloat(numStr.replace(/,/g, ''))
                if (!Number.isFinite(n)) return match
                const usd = Math.round(n / effectiveRate)
                return `$${usd.toLocaleString('en-US')} USD`
            }
        )
        out = out.replace(
            /\$([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{4,})(?:\.\d+)?(?!\s*(?:USD|MXN))/gi,
            (match, numStr) => {
                const n = parseFloat(numStr.replace(/,/g, ''))
                if (!Number.isFinite(n)) return match
                const usd = Math.round(n / effectiveRate)
                return `$${usd.toLocaleString('en-US')} USD`
            }
        )
        return out
    }
    return text.replace(
        /\$([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.\d+)?\s*USD\b/gi,
        (match, numStr) => {
            const n = parseFloat(numStr.replace(/,/g, ''))
            if (!Number.isFinite(n)) return match
            const mxn = Math.round(n * effectiveRate)
            return `$${mxn.toLocaleString('es-MX')} MXN`
        }
    )
}

export function TripProvider({ children }) {
    const [tripSearch, setTripSearch] = useState(() => {
        try {
            const saved = sessionStorage.getItem('rutaxasia_trip_search')
            if (saved) {
                const parsed = JSON.parse(saved)
                // If saved date is prior to Oct 16 2026 or in Sep 2027, clamp to 2026-10-20
                if (parsed.startDate && (parsed.startDate < '2026-10-16' || parsed.startDate > '2027-08-31')) {
                    parsed.startDate = '2026-10-20'
                    parsed.endDate = '2026-10-29'
                }
                return parsed
            }
            return DEFAULT_TRIP_SEARCH
        } catch {
            return DEFAULT_TRIP_SEARCH
        }
    })

    const [cmsPrices, setCmsPrices] = useState([])
    const [currency, setCurrencyState] = useState(() => readStoredCurrency())
    const [exchangeRate, setExchangeRate] = useState(() => readStoredFxRate())
    const [seasonsInfo, setSeasonsInfo] = useState(SEASONS_INFO)

    // Synchronize seasons and pricing dynamically with Wix CMS PreciosporCategoriasydias
    useEffect(() => {
        let isMounted = true
        fetchPreciosCategoriasDiasWithMeta()
            .then(({ prices, exchangeRate: fx }) => {
                if (!isMounted) return
                if (fx && typeof fx.effectiveRate === 'number' && fx.effectiveRate > 0) {
                    setExchangeRate(fx)
                    try {
                        window.localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(fx))
                    } catch {
                        // ignore storage quota errors
                    }
                }
                if (Array.isArray(prices) && prices.length > 0) {
                    setCmsPrices(prices)
                    const updated = syncSeasonsWithCms(prices)
                    setSeasonsInfo({ ...updated })
                }
            })
            .catch(() => {})

        return () => {
            isMounted = false
        }
    }, [])

    useEffect(() => {
        if (typeof window === 'undefined') return undefined
        const handleStorage = (e) => {
            if (e.key === CURRENCY_STORAGE_KEY && (e.newValue === 'USD' || e.newValue === 'MXN')) {
                setCurrencyState(e.newValue)
            }
        }
        window.addEventListener('storage', handleStorage)
        return () => window.removeEventListener('storage', handleStorage)
    }, [])

    useEffect(() => {
        try {
            sessionStorage.setItem('rutaxasia_trip_search', JSON.stringify(tripSearch))
        } catch (e) {
            console.error('Failed to save trip search to sessionStorage', e)
        }
    }, [tripSearch])

    const updateTripSearch = (fields) => {
        setTripSearch(prev => ({ ...prev, ...fields }))
    }

    const setCurrency = useCallback((nextCurrency) => {
        const normalized = nextCurrency === 'USD' ? 'USD' : 'MXN'
        setCurrencyState(normalized)
        if (typeof window !== 'undefined') {
            try {
                window.localStorage.setItem(CURRENCY_STORAGE_KEY, normalized)
            } catch {
                // ignore storage errors
            }
        }
    }, [])

    const toggleCurrency = useCallback(() => {
        setCurrencyState((prev) => {
            const next = prev === 'MXN' ? 'USD' : 'MXN'
            if (typeof window !== 'undefined') {
                try {
                    window.localStorage.setItem(CURRENCY_STORAGE_KEY, next)
                } catch {
                    // ignore storage errors
                }
            }
            return next
        })
    }, [])

    const banxicoRate =
        exchangeRate?.baseRate && exchangeRate.baseRate > 0
            ? exchangeRate.baseRate
            : FALLBACK_BASE_RATE

    const effectiveRate =
        exchangeRate?.effectiveRate && exchangeRate.effectiveRate > 0
            ? exchangeRate.effectiveRate
            : FALLBACK_EFFECTIVE_RATE

    const formatPrice = useCallback(
        (amountMxn, opts = {}) => formatPriceValue(amountMxn, currency, effectiveRate, opts),
        [currency, effectiveRate]
    )

    const formatPriceText = useCallback(
        (text) => formatPriceString(text, currency, effectiveRate),
        [currency, effectiveRate]
    )

    return (
        <TripContext.Provider
            value={{
                tripSearch,
                updateTripSearch,
                cmsPrices,
                seasonsInfo,
                currency,
                setCurrency,
                toggleCurrency,
                exchangeRate,
                banxicoRate,
                effectiveRate,
                formatPrice,
                formatPriceText,
                hideCurrencySwitcher: false,
            }}
        >
            {children}
        </TripContext.Provider>
    )
}

/**
 * Scopes descendant components to a fixed display currency (e.g. pure USD)
 * without mutating localStorage preferences for the rest of the site.
 */
export function TripCurrencyScope({ forcedCurrency = 'USD', hideSwitcher = true, children }) {
    const parent = useTripSearch()
    const normalizedCurrency = forcedCurrency === 'MXN' ? 'MXN' : 'USD'
    const rate = parent.effectiveRate

    const formatPrice = useCallback(
        (amountMxn, opts = {}) => formatPriceValue(amountMxn, normalizedCurrency, rate, opts),
        [normalizedCurrency, rate]
    )

    const formatPriceText = useCallback(
        (text) => formatPriceString(text, normalizedCurrency, rate),
        [normalizedCurrency, rate]
    )

    const scopedValue = useMemo(
        () => ({
            ...parent,
            currency: normalizedCurrency,
            hideCurrencySwitcher: Boolean(hideSwitcher),
            formatPrice,
            formatPriceText,
        }),
        [parent, normalizedCurrency, hideSwitcher, formatPrice, formatPriceText]
    )

    return (
        <TripContext.Provider value={scopedValue}>
            {children}
        </TripContext.Provider>
    )
}

export function useTripSearch() {
    const context = useContext(TripContext)
    if (!context) {
        throw new Error('useTripSearch must be used within a TripProvider')
    }
    return context
}
