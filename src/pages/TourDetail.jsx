import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import ItineraryMap from '../components/ItineraryMap'

const WHATSAPP_BASE = 'https://wa.me/525657929121?text='

import TOURS from '../data/tourData'

/* -- SVG icons -- */
function WhatsAppIcon() {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
            <path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.832-1.438A9.955 9.955 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a8 8 0 01-4.243-1.215l-.304-.182-2.87.852.852-2.87-.182-.304A8 8 0 1112 20z" />
        </svg>
    )
}

import { useTripSearch } from '../context/TripContext'
import CurrencySwitcher from '../components/CurrencySwitcher/CurrencySwitcher'
import FloatingTicket from '../components/JaponTripBuilder/FloatingTicket'
import CheckoutModal from '../components/JaponTripBuilder/CheckoutModal'
import DownloadItineraryModal from '../components/DownloadItineraryModal/DownloadItineraryModal'
import TourDateRestrictionModal from '../components/TourDateRestrictionModal'
import { checkTourDateRestrictions } from '../utils/seasonDates'

export default function TourDetail() {
    const { slug } = useParams()
    const cleanSlug = (slug || '').toLowerCase().trim().replace(/\/+$/, '')
    const tour = TOURS[cleanSlug] || TOURS[slug]
    const { tripSearch: selectorData, updateTripSearch: setSelectorData, formatPriceText } = useTripSearch()
    const [lightbox, setLightbox] = useState(null)
    const [openFaq, setOpenFaq] = useState(null)
    const [showBar, setShowBar] = useState(false)
    const [activeCity, setActiveCity] = useState(0)
    const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
    const [isPdfModalOpen, setIsPdfModalOpen] = useState(false)
    const [isTicketModalOpen, setIsTicketModalOpen] = useState(false)
    const [restrictionModalData, setRestrictionModalData] = useState(null)
    const [selectedDepartureIdx, setSelectedDepartureIdx] = useState(0)

    useEffect(() => {
        window.scrollTo(0, 0)
        setSelectedDepartureIdx(cleanSlug.includes('-2-') ? 1 : 0)
    }, [slug, cleanSlug])

    useEffect(() => {
        const onScroll = () => setShowBar(window.scrollY > 500)
        window.addEventListener('scroll', onScroll)
        return () => window.removeEventListener('scroll', onScroll)
    }, [])

    // Auto-open PDF Lead Capture Modal after 7 seconds (once per tour/session)
    const isPreview = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('preview')
    const isHidden = Boolean(tour?.hidden) && !isPreview

    useEffect(() => {
        if (!tour || isHidden) return
        const popupKey = `pdf_popup_auto_${slug}`
        const hasShown = sessionStorage.getItem(popupKey)
        if (!hasShown) {
            const timer = setTimeout(() => {
                setIsPdfModalOpen(true)
                sessionStorage.setItem(popupKey, 'true')
            }, 7000)
            return () => clearTimeout(timer)
        }
    }, [slug, tour, isHidden])

    if (!tour || isHidden) {
        return (
            <div className="td-notfound">
                <Helmet>
                    <meta name="robots" content="noindex" />
                </Helmet>
                <h1>Tour no disponible actualmente</h1>
                <p>El viaje que buscás no está activo en esta temporada. Explorá nuestras próximas salidas disponibles.</p>
                <Link to="/" className="btn btn-primary">Volver al inicio</Link>
            </div>
        )
    }

    const hasDepartures = Array.isArray(tour.departures) && tour.departures.length > 1
    const activeDep = hasDepartures ? (tour.departures[selectedDepartureIdx] || tour.departures[0]) : null
    const effectiveTour = activeDep
        ? {
            ...tour,
            date: activeDep.date,
            startDate: activeDep.startDate,
            price: activeDep.price,
            priceNum: activeDep.priceNum,
            priceMXN: null,
            priceSubtext: activeDep.priceSubtext,
            anticipoText: activeDep.anticipoText,
            anticipoDisplay: activeDep.anticipoDisplay,
            anticipoNum: activeDep.anticipoNum,
            pdfUrl: activeDep.pdfUrl,
            titleWithDate: `${tour.title} (${activeDep.shortDate})`,
        }
        : {
            ...tour,
            titleWithDate: tour.title,
        }

    const waMsg = `SW-Hola! Quiero info sobre el tour "${effectiveTour.titleWithDate}" (${effectiveTour.date})` + (effectiveTour.anticipoText ? ` [${formatPriceText(effectiveTour.anticipoText)}]` : '')
    const waLink = `${WHATSAPP_BASE}${encodeURIComponent(waMsg)}`
    const priceDisplay = effectiveTour.priceMXN ? `${effectiveTour.price} / ${effectiveTour.priceMXN}` : effectiveTour.price
    const isSoldOut = effectiveTour.soldOut || effectiveTour.spotsLeft === 0

    // Parse price to numeric for FloatingTicket safely (prefer numeric priceNum first)
    let basePriceNum = 0
    if (typeof effectiveTour.priceNum === 'number' && effectiveTour.priceNum > 0) {
        basePriceNum = effectiveTour.priceNum
    } else if (typeof effectiveTour.priceMXN === 'number') {
        basePriceNum = effectiveTour.priceMXN
    } else if (effectiveTour.priceMXN && typeof effectiveTour.priceMXN === 'string') {
        const cleaned = effectiveTour.priceMXN.replace(/[^0-9.]/g, '')
        basePriceNum = parseFloat(cleaned) || 0
    }
    if (!basePriceNum && typeof effectiveTour.price === 'number') {
        basePriceNum = effectiveTour.price
    } else if (!basePriceNum && effectiveTour.price && typeof effectiveTour.price === 'string') {
        const cleaned = effectiveTour.price.replace(/[^0-9.]/g, '')
        basePriceNum = parseFloat(cleaned) || 0
    }

    const adults = selectorData?.adults || 2
    const children = selectorData?.children || 0
    const passengersCount = adults + children
    const totalPrice = basePriceNum

    const handleReserveClick = () => {
        if (effectiveTour?.startDate) {
            const check = checkTourDateRestrictions(effectiveTour.startDate, effectiveTour.titleWithDate)
            if (check.isRestricted) {
                setRestrictionModalData(check)
                return
            }
        }
        setIsTicketModalOpen(true)
    }

    return (
        <>
            <Helmet>
                <title>{effectiveTour.seoTitle}</title>
                <meta name="description" content={effectiveTour.seoDescription} />
            </Helmet>


            {/* ===== 1. CINEMATIC HERO — Full screen ===== */}
            <section className="td-hero">
                <img src={effectiveTour.heroImage} alt={effectiveTour.title} className="td-hero-img" />
                <div className="td-hero-vignette" />
                <div className="td-hero-inner container">
                    <nav className="td-crumb">
                        <Link to="/">Inicio</Link><span>/</span><span>Tours</span><span>/</span><span>{effectiveTour.title}</span>
                    </nav>
                    {effectiveTour.badge && <span className="td-pill">{effectiveTour.badge}</span>}
                    <h1 className="td-hero-h1">{effectiveTour.title}</h1>
                    <p className="td-hero-sub">{effectiveTour.tagline}</p>
                    <div className="td-hero-chips">
                        {effectiveTour.flagIcons?.map((f, i) => <img key={i} src={`https://flagcdn.com/w40/${f.code}.png`} alt={f.name} className="td-chip-flag" />)}
                        <span className="td-chip">📅 {effectiveTour.date}</span>
                        <span className="td-chip">⏱ {effectiveTour.duration}</span>
                        <span className="td-chip">🏙️ {effectiveTour.cities}</span>
                    </div>

                    {hasDepartures && (
                        <div className="td-departure-selector" role="group" aria-label="Selecciona tu fecha de salida">
                            {tour.departures.map((dep, idx) => {
                                const isActive = idx === selectedDepartureIdx
                                return (
                                    <button
                                        key={dep.id}
                                        type="button"
                                        className={`td-dep-card${isActive ? ' td-dep-card--active' : ''}`}
                                        onClick={() => setSelectedDepartureIdx(idx)}
                                    >
                                        <span className="td-dep-label">{dep.label}</span>
                                        <span className="td-dep-date">📅 {dep.date}</span>
                                        <div className="td-dep-meta">
                                            <strong className="td-dep-price">{formatPriceText(dep.price)}</strong>
                                            <span className="td-dep-anticipo">Anticipo {formatPriceText(dep.anticipoDisplay)}</span>
                                        </div>
                                    </button>
                                )
                            })}
                        </div>
                    )}

                    <div className="td-hero-cta-row" style={{ flexWrap: 'wrap', gap: '12px' }}>
                        {!isSoldOut ? (
                            <button
                                type="button"
                                className="td-hero-btn"
                                onClick={handleReserveClick}
                                style={{ border: 'none', cursor: 'pointer' }}
                            >
                                Reservar
                            </button>
                        ) : (
                            <span className="td-hero-btn td-hero-btn--sold">SOLD OUT</span>
                        )}
                        <button
                            type="button"
                            className="td-hero-btn td-hero-btn--pdf"
                            style={{ background: 'rgba(255, 255, 255, 0.95)', color: '#111', border: '1px solid rgba(0,0,0,0.15)', fontWeight: '750', cursor: 'pointer' }}
                            onClick={() => setIsPdfModalOpen(true)}
                        >
                            📄 Descargar Itinerario PDF
                        </button>
                        {(effectiveTour.priceMXN || effectiveTour.price) && (
                            <span className="td-price-alt">{formatPriceText(effectiveTour.priceMXN || effectiveTour.price)}</span>
                        )}
                        <CurrencySwitcher variant="hero-dark" />
                        {!effectiveTour.groupLimit && effectiveTour.spotsLeft > 0 && effectiveTour.spotsLeft <= 6 && (
                            <span className="td-spots"><span className="td-spots-dot" />Solo {effectiveTour.spotsLeft} lugares</span>
                        )}
                    </div>
                    {(effectiveTour.priceSubtext || effectiveTour.anticipoText || effectiveTour.groupLimit) && !isSoldOut && (
                        <div className="td-hero-pricing-details">
                            {effectiveTour.priceSubtext && <span className="td-pricing-tag">{formatPriceText(effectiveTour.priceSubtext)}</span>}
                            {effectiveTour.anticipoText && <span className="td-pricing-tag">{formatPriceText(effectiveTour.anticipoText)}</span>}
                            {effectiveTour.groupLimit && <span className="td-pricing-tag td-pricing-tag--urgent">{effectiveTour.groupLimit}</span>}
                        </div>
                    )}
                </div>
            </section>

            {/* ===== 2. BENTO GALLERY ===== */}
            {(() => {
                const galleryItems = Array.isArray(tour.gallery) && tour.gallery.length > 0
                    ? [...tour.gallery]
                    : [{ img: tour.heroImage, caption: tour.title }]
                const defaultFallbacks = [
                    { img: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?w=900&h=600&fit=crop', caption: 'Japón & Asia' },
                    { img: '/images/tours/kinkakuji.jpg', caption: 'Kyoto' },
                    { img: 'https://images.unsplash.com/photo-1528164344705-47542687000d?w=900&h=600&fit=crop', caption: 'Monte Fuji' },
                    { img: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=900&h=600&fit=crop', caption: 'Tokyo' },
                    { img: 'https://images.unsplash.com/photo-1517154421773-0529f29ea451?w=900&h=600&fit=crop', caption: 'Seúl' },
                ]
                while (galleryItems.length < 5) {
                    galleryItems.push(defaultFallbacks[galleryItems.length % defaultFallbacks.length])
                }

                return (
                    <>
                        <section className="td-gallery container">
                            <div className="td-bento">
                                {galleryItems.slice(0, 5).map((g, i) => (
                                    <div key={i} className={`td-bento-cell ${i === 0 ? 'td-bento-big' : ''}`} onClick={() => setLightbox(i)}>
                                        <img src={g.img} alt={g.caption} />
                                        <span className="td-bento-cap">{g.caption}</span>
                                    </div>
                                ))}
                            </div>
                        </section>

                        {/* ===== LIGHTBOX ===== */}
                        {lightbox !== null && (
                            <div className="td-lb" onClick={() => setLightbox(null)}>
                                <button className="td-lb-close" onClick={() => setLightbox(null)}>✕</button>
                                <button className="td-lb-nav td-lb-prev" onClick={e => { e.stopPropagation(); setLightbox((lightbox - 1 + galleryItems.length) % galleryItems.length) }}>‹</button>
                                <div className="td-lb-wrap" onClick={e => e.stopPropagation()}>
                                    <img src={galleryItems[lightbox]?.img || tour.heroImage} alt="" />
                                    <p className="td-lb-cap">{galleryItems[lightbox]?.caption}</p>
                                </div>
                                <button className="td-lb-nav td-lb-next" onClick={e => { e.stopPropagation(); setLightbox((lightbox + 1) % galleryItems.length) }}>›</button>
                                <span className="td-lb-count">{lightbox + 1} / {galleryItems.length}</span>
                            </div>
                        )}
                    </>
                )
            })()}

            {/* ===== 3. MAIN CONTENT (CENTERED — NO FLOATING TICKET IN FLOW) ===== */}
            <div className="container td-centered-content" style={{ maxWidth: '920px', margin: '50px auto 60px' }}>
                {/* Sobre este viaje */}
                <section className="td-editorial" style={{ paddingTop: 0, paddingBottom: '30px' }}>
                    <h2 className="td-section-label">Sobre este viaje</h2>
                    <p className="td-editorial-text">{tour.overviewText || tour.tagline} Un viaje con guía hispanohablante, hospedaje, traslados y experiencias únicas incluidas. {tour.duration} que cambiarán tu perspectiva del mundo.</p>
                    {tour.hospedaje && (
                        <div className="td-hospedaje">
                            <span className="td-hospedaje-icon">🏨</span>
                            <span className="td-hospedaje-text"><strong>Hospedaje:</strong> {tour.hospedaje}</span>
                        </div>
                    )}
                    <div style={{ marginTop: '18px' }}>
                        <button
                            type="button"
                            className="btn btn-outline"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 22px', borderRadius: '100px', fontWeight: '750', fontSize: '0.88rem' }}
                            onClick={() => setIsPdfModalOpen(true)}
                        >
                            📄 Descargar Itinerario en PDF (Gratis)
                        </button>
                    </div>
                </section>

                {/* Itinerario día por día */}
                <section className="td-tabs-section" style={{ paddingLeft: 0, paddingRight: 0 }}>
                    <h2 className="td-section-label">Itinerario día por día</h2>
                    <p className="td-tabs-subtitle">
                        {tour.isTokyoBarrios ? 'Seleccioná un barrio en el mapa para ver el detalle' : 'Seleccioná una ciudad en el mapa para ver el detalle'}
                    </p>
                    <ItineraryMap
                        chapters={tour.chapters}
                        activeCity={activeCity}
                        onCityClick={setActiveCity}
                        isTokyoBarrios={Boolean(tour.isTokyoBarrios)}
                    />
                </section>

                {/* ¿Qué incluye? */}
                <section className="td-split-section" style={{ paddingLeft: 0, paddingRight: 0 }}>
                    <h2 className="td-section-label">¿Qué incluye?</h2>
                    <div className="td-split-card">
                        <div className="td-split-yes">
                            <h3 className="td-split-title">Incluye</h3>
                            <ul className="td-split-list">
                                {tour.includes?.map((item, i) => <li key={i}><span className="td-split-check">✓</span>{formatPriceText(item)}</li>)}
                            </ul>
                        </div>
                        <div className="td-split-no">
                            <h3 className="td-split-title">No incluye</h3>
                            <ul className="td-split-list">
                                {tour.notIncludes?.map((item, i) => <li key={i}><span className="td-split-x">✕</span>{formatPriceText(item)}</li>)}
                            </ul>
                        </div>
                    </div>
                </section>

                {/* Preguntas frecuentes */}
                <section className="td-faq-section" style={{ paddingLeft: 0, paddingRight: 0 }}>
                    <h2 className="td-section-label">Preguntas frecuentes</h2>
                    <div className="td-faqs">
                        {tour.faqs?.map((faq, i) => (
                            <div key={i} className={`td-faq ${openFaq === i ? 'td-faq--open' : ''}`}>
                                <button className="td-faq-q" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                                    <span>{faq.q}</span>
                                    <span className="td-faq-icon">{openFaq === i ? '−' : '+'}</span>
                                </button>
                                {openFaq === i && <div className="td-faq-a"><p>{formatPriceText(faq.a)}</p></div>}
                            </div>
                        ))}
                    </div>
                </section>
            </div>

            {/* ===== 7. BOTTOM CTA ===== */}
            <section className="td-bottom-cta">
                <img src={tour.heroImage} alt="" className="td-bottom-bg" />
                <div className="td-bottom-overlay" />
                <div className="td-bottom-inner container">
                    <h2 className="td-bottom-h2">¿Listo para vivir {tour.title}?</h2>
                    <p className="td-bottom-p">Reserva tu lugar antes de que se agoten los cupos disponibles.</p>
                    <div style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '20px' }}>
                        <button
                            type="button"
                            className="td-bottom-btn td-bottom-btn--reserve"
                            style={{ border: 'none', cursor: 'pointer' }}
                            onClick={handleReserveClick}
                        >
                            Reservar
                        </button>
                        <button
                            type="button"
                            className="td-bottom-btn"
                            style={{ background: '#ffffff', color: '#111111', cursor: 'pointer' }}
                            onClick={() => setIsPdfModalOpen(true)}
                        >
                            📄 Descargar Itinerario en PDF
                        </button>
                    </div>
                    {(effectiveTour.priceMXN || hasDepartures) && (
                        <p className="td-bottom-price-alt">
                            {formatPriceText(effectiveTour.priceMXN || `${effectiveTour.date} · ${effectiveTour.price}`)}
                        </p>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
                        <CurrencySwitcher variant="hero-dark" />
                    </div>
                </div>
            </section>

            {/* ===== FLOATING BAR ===== */}
            <div className={`td-float ${showBar ? 'td-float--show' : ''}`}>
                <div className="td-float-inner container">
                    <div className="td-float-left">
                        <strong>{effectiveTour.title}</strong>
                        <span>{effectiveTour.date} · {effectiveTour.duration} {effectiveTour.anticipoText ? `(${formatPriceText(effectiveTour.anticipoText)})` : ''}</span>
                    </div>
                    <div className="td-float-right" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <button
                            type="button"
                            className="btn btn-outline td-float-pdf-btn"
                            style={{ fontSize: '0.82rem', padding: '8px 16px', borderRadius: '100px', background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.3)', cursor: 'pointer' }}
                            onClick={() => setIsPdfModalOpen(true)}
                        >
                            📄 Itinerario PDF
                        </button>
                        <span className="td-float-price">{formatPriceText(effectiveTour.price)}</span>
                        <button
                            type="button"
                            className="td-float-btn"
                            style={{ border: 'none', cursor: 'pointer' }}
                            onClick={handleReserveClick}
                        >
                            Reservar
                        </button>
                    </div>
                </div>
            </div>

            {/* ===== TICKET POPUP MODAL (DESKTOP & MOBILE) ===== */}
            {isTicketModalOpen && (
                <div className="td-ticket-modal-backdrop" onClick={() => setIsTicketModalOpen(false)}>
                    <div className="td-ticket-modal-dialog" onClick={(e) => e.stopPropagation()}>
                        <button
                            className="td-ticket-modal-close"
                            onClick={() => setIsTicketModalOpen(false)}
                            aria-label="Cerrar"
                        >
                            ✕
                        </button>
                        <div className="td-ticket-modal-header">
                            <span className="td-ticket-modal-tag">🎟️ Desglose de Reserva</span>
                            <h3 className="td-ticket-modal-title">{effectiveTour.title}</h3>
                            <p className="td-ticket-modal-sub">{effectiveTour.date} · {effectiveTour.duration}</p>
                        </div>
                        <div className="td-ticket-modal-body">
                            {hasDepartures && (
                                <div className="td-modal-dep-tabs" role="group" aria-label="Cambiar fecha de salida">
                                    {tour.departures.map((dep, idx) => (
                                        <button
                                            key={dep.id}
                                            type="button"
                                            className={`td-modal-dep-tab${idx === selectedDepartureIdx ? ' td-modal-dep-tab--active' : ''}`}
                                            onClick={() => setSelectedDepartureIdx(idx)}
                                        >
                                            <span>{dep.shortDate}</span>
                                            <strong>{formatPriceText(dep.price)}</strong>
                                        </button>
                                    ))}
                                </div>
                            )}
                            <FloatingTicket
                                season={{ name: effectiveTour.titleWithDate, colors: { primary: '#dc2626' } }}
                                temporadaKey={effectiveTour.temporada || 'sakura'}
                                estilo="Reserva"
                                selectorData={selectorData}
                                tourDate={effectiveTour.date}
                                selectedPkg={{ days: effectiveTour.duration, priceNum: basePriceNum, name: effectiveTour.titleWithDate }}
                                includedExps={effectiveTour.includes || []}
                                addedItems={[]}
                                selectedComps={[]}
                                basePrice={basePriceNum}
                                extraTotal={0}
                                anticipoText={effectiveTour.anticipoText}
                                anticipoDisplay={effectiveTour.anticipoDisplay}
                                hideQuantity={true}
                                customReserveBtnText={effectiveTour.anticipoDisplay ? `Apartar Online (${effectiveTour.anticipoDisplay})` : 'Apartar con Pago Online'}
                                onOpenCheckout={() => {
                                    if (effectiveTour?.startDate) {
                                        const check = checkTourDateRestrictions(effectiveTour.startDate, effectiveTour.titleWithDate)
                                        if (check.isRestricted) {
                                            setIsTicketModalOpen(false)
                                            setRestrictionModalData(check)
                                            return
                                        }
                                    }
                                    setIsTicketModalOpen(false)
                                    setIsCheckoutOpen(true)
                                }}
                                onOpenDownloadPdf={() => {
                                    setIsTicketModalOpen(false)
                                    setIsPdfModalOpen(true)
                                }}
                            />
                            <div className="td-ticket-modal-wa-wrap">
                                <a
                                    href={waLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="td-ticket-wa-cta"
                                >
                                    <WhatsAppIcon /> Reservar o Consultar por WhatsApp
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Checkout Online Modal */}
            <CheckoutModal
                isOpen={isCheckoutOpen}
                onClose={() => setIsCheckoutOpen(false)}
                season={{ name: effectiveTour.titleWithDate, colors: { primary: '#dc2626' } }}
                estilo="Reserva"
                totalPrice={totalPrice}
                anticipoAmount={effectiveTour.anticipoNum || null}
                departureDate={effectiveTour.startDate || null}
                desglose={
                    `Tour: ${effectiveTour.titleWithDate}. ` +
                    `Fecha: ${effectiveTour.date}. ` +
                    `Duración: ${effectiveTour.duration}. ` +
                    (effectiveTour.anticipoText ? `Plan: ${effectiveTour.anticipoText}. ` : '')
                }
            />

            {/* Download Itinerary PDF Popup Modal */}
            <DownloadItineraryModal
                isOpen={isPdfModalOpen}
                onClose={() => setIsPdfModalOpen(false)}
                tour={{ ...effectiveTour, title: effectiveTour.titleWithDate }}
            />

            {/* 15 Days Cushion Lead-Time Restriction Modal */}
            <TourDateRestrictionModal
                restrictionData={restrictionModalData}
                onClose={() => setRestrictionModalData(null)}
            />
        </>
    )
}
