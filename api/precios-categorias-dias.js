import { createClient, ApiKeyStrategy } from '@wix/sdk'
import { items } from '@wix/data'
import {
    DEFAULT_FX_MARGIN_MXN,
    fetchBanxicoExchangeRate,
    mapCmsPrecioItem,
} from '../src/utils/banxicoFx.js'

/**
 * GET /api/precios-categorias-dias — Fetch all package pricing by season, duration, and category from Wix CMS
 * and dynamically convert USD (`precioEnUsd`) prices to MXN using TC RUTAXASIA (Banxico - $0.50 MXN by default).
 */
export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    if (req.method === 'OPTIONS') return res.status(200).end()

    try {
        const wixClient = createClient({
            modules: { items },
            auth: ApiKeyStrategy({
                siteId: process.env.VITE_WIX_SITE_ID || 'eb570f22-c7fd-4816-9a7a-68911d31ff7b',
                apiKey: process.env.VITE_WIX_API_KEY,
            }),
        })

        const banxicoToken = (process.env.BANXICO_TOKEN || '').trim() || undefined
        const rawMarginEnv = (process.env.FX_MARGIN_MXN || '').trim()
        const parsedMargin = rawMarginEnv !== '' ? Number(rawMarginEnv) : NaN
        const marginMxn =
            Number.isFinite(parsedMargin) && parsedMargin > -5 && parsedMargin < 10
                ? parsedMargin
                : DEFAULT_FX_MARGIN_MXN

        const fetchAllCmsItems = async () => {
            const collected = []
            let result = await wixClient.items
                .query('PreciosporCategoriasydias')
                .limit(100)
                .find()

            collected.push(...(result.items || []))

            while (result.hasNext && result.hasNext()) {
                result = await result.next()
                collected.push(...(result.items || []))
            }
            return collected
        }

        const [allItems, exchangeRate] = await Promise.all([
            fetchAllCmsItems(),
            fetchBanxicoExchangeRate({ banxicoToken, marginMxn }),
        ])

        const publishedItems = allItems.filter(it => it?._publishStatus !== 'DRAFT')
        const formattedPrices = publishedItems.map(it => mapCmsPrecioItem(it, exchangeRate))
        const cmsUsdItemsCount = formattedPrices.filter(p => p.precioUsd > 0).length

        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0, must-revalidate')
        res.setHeader('X-FX-Base-Rate', String(exchangeRate.baseRate))
        res.setHeader('X-FX-Margin-MXN', String(exchangeRate.marginMxn))
        res.setHeader('X-FX-Effective-Rate', String(exchangeRate.effectiveRate))
        res.setHeader('X-FX-Source', exchangeRate.source)
        res.setHeader('X-Wix-CMS-USD-Items', String(cmsUsdItemsCount))

        if (req.method === 'HEAD') {
            return res.status(200).end()
        }

        res.status(200).json({
            prices: formattedPrices,
            exchangeRate,
            cmsUsdItemsCount,
        })
    } catch (error) {
        console.error('[Precios API] Error:', error.message)
        res.status(500).json({ prices: [], error: error.message })
    }
}
