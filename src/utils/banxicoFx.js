/**
 * banxicoFx.js — Shared dynamic USD -> MXN exchange rate resolution
 * (Banxico FIX direct rate + RutaXAsia -$0.50 MXN preferential adjustment)
 * and Wix CMS PreciosporCategoriasydias item mapper.
 *
 * Compatible with both Node.js (API endpoints) and browser (Vite fallback).
 */

export const DEFAULT_FX_MARGIN_MXN = -0.50

const FX_CACHE_TTL_MS = 15 * 60 * 1000
const fxCache = new Map()

/**
 * Parses a USD number or currency string (e.g. "$1,645.00") into a positive finite number, or 0.
 */
export function parseUsdValue(raw) {
    if (typeof raw === 'number') {
        return Number.isFinite(raw) && raw > 0 ? raw : 0
    }
    if (typeof raw === 'string') {
        const cleaned = raw.replace(/[^0-9.]/g, '')
        const parsed = parseFloat(cleaned)
        return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
    }
    return 0
}

async function fetchJsonWithTimeout(url, init = {}, timeoutMs = 4500) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
        const res = await fetch(url, {
            ...init,
            signal: controller.signal,
        })
        if (!res.ok) return null
        return await res.json()
    } catch {
        return null
    } finally {
        clearTimeout(timer)
    }
}

function formatMexicoDateDdMmYyyy(date) {
    const parts = new Intl.DateTimeFormat('es-MX', {
        timeZone: 'America/Mexico_City',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).formatToParts(date)
    const day = parts.find(p => p.type === 'day')?.value ?? '01'
    const month = parts.find(p => p.type === 'month')?.value ?? '01'
    const year = parts.find(p => p.type === 'year')?.value ?? '2026'
    return `${day}-${month}-${year}`
}

function parseDdMmYyyySortable(ddMmYyyy) {
    const match = String(ddMmYyyy || '').match(/^(\d{2})-(\d{2})-(\d{4})$/)
    if (!match) return 0
    return Number(`${match[3]}${match[2]}${match[1]}`)
}

function isValidMxnRate(rate) {
    return Number.isFinite(rate) && rate > 10 && rate < 40
}

/**
 * Fetches live USD -> MXN exchange rate from Banxico / DOF (with public FX fallbacks)
 * and applies the RutaXAsia preferential adjustment (-$0.50 MXN by default).
 */
export async function fetchBanxicoExchangeRate(options = {}) {
    const marginMxn =
        typeof options?.marginMxn === 'number' &&
        Number.isFinite(options.marginMxn) &&
        options.marginMxn > -5 &&
        options.marginMxn < 10
            ? options.marginMxn
            : DEFAULT_FX_MARGIN_MXN

    const cached = fxCache.get(marginMxn)
    if (cached && Date.now() < cached.expiresAt) {
        return cached.info
    }

    const fetchedAt = new Date().toISOString()
    const buildInfo = (baseRate, source, date) => {
        const cleanBase = Number(baseRate.toFixed(4))
        const effectiveRate = Number(Math.max(10, cleanBase + marginMxn).toFixed(4))
        const info = {
            baseRate: cleanBase,
            marginMxn,
            effectiveRate,
            source,
            date,
            fetchedAt,
        }
        fxCache.set(marginMxn, { info, expiresAt: Date.now() + FX_CACHE_TTL_MS })
        return info
    }

    // 1. Official Banxico SIE API (when BANXICO_TOKEN is configured)
    const bmxToken = options?.banxicoToken?.trim()
    if (bmxToken) {
        const sieData = await fetchJsonWithTimeout(
            'https://www.banxico.org.mx/SieAPIRest/service/v1/series/SF43718/datos/oportuno',
            {
                headers: {
                    'Bmx-Token': bmxToken,
                    Accept: 'application/json',
                },
            }
        )
        const datoEntry = sieData?.bmx?.series?.[0]?.datos?.[0]
        const parsedSie = Number(datoEntry?.dato)
        if (isValidMxnRate(parsedSie)) {
            return buildInfo(
                parsedSie,
                'banxico-sie',
                datoEntry?.fecha ?? formatMexicoDateDdMmYyyy(new Date())
            )
        }
    }

    // 2. Official Banxico FIX published in Diario Oficial de la Federación (SIDOF)
    const now = new Date()
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86400_000)
    const startStr = formatMexicoDateDdMmYyyy(sevenDaysAgo)
    const endStr = formatMexicoDateDdMmYyyy(now)

    const pickDofUsd = (resp) => {
        const list = (resp?.ListaIndicadores ?? []).filter(
            item => Number(item.codTipoIndicador) === 158 && isValidMxnRate(Number(item.valor))
        )
        if (list.length === 0) return null
        list.sort(
            (a, b) =>
                parseDdMmYyyySortable(b.fecha ?? '') -
                parseDdMmYyyySortable(a.fecha ?? '')
        )
        return list[0]
    }

    const dofRange = await fetchJsonWithTimeout(
        `https://sidof.segob.gob.mx/dof/sidof/indicadores/158/${startStr}/${endStr}`,
        { headers: { Accept: 'application/json' } }
    )
    const rangeHit = pickDofUsd(dofRange)
    if (rangeHit) {
        return buildInfo(
            Number(rangeHit.valor),
            'banxico-dof',
            rangeHit.fecha ?? endStr
        )
    }

    const dofToday = await fetchJsonWithTimeout(
        'https://sidof.segob.gob.mx/dof/sidof/indicadores/',
        { headers: { Accept: 'application/json' } }
    )
    const todayHit = pickDofUsd(dofToday)
    if (todayHit) {
        return buildInfo(
            Number(todayHit.valor),
            'banxico-dof',
            todayHit.fecha ?? endStr
        )
    }

    // 3. Public FX fallback: open.er-api.com
    const erData = await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD')
    const erRate = Number(erData?.rates?.MXN)
    if (isValidMxnRate(erRate)) {
        return buildInfo(
            erRate,
            'open-er-api',
            erData?.time_last_update_utc ?? endStr
        )
    }

    // 4. Public FX fallback: Frankfurter (ECB)
    const frankData = await fetchJsonWithTimeout('https://api.frankfurter.dev/v1/latest?base=USD&symbols=MXN')
    const frankRate = Number(frankData?.rates?.MXN)
    if (isValidMxnRate(frankRate)) {
        return buildInfo(frankRate, 'frankfurter', frankData?.date ?? endStr)
    }

    // 5. Hard fallback
    return buildInfo(19.75, 'fallback', endStr)
}

/**
 * Maps a raw Wix CMS `PreciosporCategoriasydias` item to normalized MXN pricing,
 * dynamically converting `precioEnUsd` via `exchangeRate.effectiveRate` when available
 * and falling back cleanly to `precioConNmero` / `precioConDatos`.
 */
export function mapCmsPrecioItem(it, exchangeRate) {
    const usdPrice = parseUsdValue(it?.precioEnUsd ?? it?.precioUsd ?? it?.priceUsd)
    const effectiveRate =
        typeof exchangeRate?.effectiveRate === 'number' && exchangeRate.effectiveRate > 0
            ? exchangeRate.effectiveRate
            : 19.75 + DEFAULT_FX_MARGIN_MXN

    let precioNum = 0
    let precioText = 'Consultar'
    let precioMxnExact = null

    if (usdPrice > 0) {
        precioMxnExact = Number((usdPrice * effectiveRate).toFixed(2))
        precioNum = Math.round(usdPrice * effectiveRate)
        precioText = `$${precioNum.toLocaleString('es-MX')}`
    } else {
        let rawNum = typeof it?.precioConNmero === 'number' ? it.precioConNmero : 0
        if (!rawNum && it?.precioConDatos) {
            const cleaned = String(it.precioConDatos).replace(/[^0-9.]/g, '')
            const parsed = parseFloat(cleaned)
            if (!isNaN(parsed)) rawNum = parsed
        }
        precioNum = rawNum > 0 ? Math.round(rawNum) : 0
        precioMxnExact = precioNum || null
        precioText = precioNum > 0
            ? `$${precioNum.toLocaleString('es-MX')}`
            : (it?.precioConDatos || 'Consultar')
    }

    const dias = it?.das || it?.dias || ''
    const noches = it?.noches || ''

    return {
        id: it._id,
        title: it.title || '',
        tituloComercial: it.tituloComercial || 'PASE',
        categoria: it.categora || it.categoria || '',
        temporada: it.temporada || '',
        dias,
        noches,
        diasYNochesCompletos: it.dasYNochesCompletos || `${dias} ${noches}`.trim(),
        precioNum,
        precioText,
        precioUsd: usdPrice > 0 ? usdPrice : null,
        precioMxnExact,
        fxRateApplied: usdPrice > 0 ? effectiveRate : null,
        tourGratisQueIncluira: typeof it.tourGratisQueIncluira === 'number'
            ? it.tourGratisQueIncluira
            : (parseInt(String(it.tourGratisQueIncluira || '').replace(/\D/g, ''), 10) || 0),
        limiteDeTours: typeof it.lmiteDeTours === 'number'
            ? it.lmiteDeTours
            : (parseInt(String(it.lmiteDeTours || it.limiteDeTours || '').replace(/\D/g, ''), 10) || 0),
        fechasDeInicio: it.fechasDeInicio || '',
        fechaEntre: it.fechaEntre || '',
        flotanteDescriptivo: it.flotanteDescriptivo || 'Precio por persona en cupo doble',
    }
}
