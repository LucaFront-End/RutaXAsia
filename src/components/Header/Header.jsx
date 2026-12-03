import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTripSearch } from '../../context/TripContext'
import CurrencySwitcher from '../CurrencySwitcher/CurrencySwitcher'
import './Header.css'

const WHATSAPP_URL = 'https://wa.me/525657929121?text=SW-Hola%20quiero%20cotizar%20un%20viaje'

const TOUR_LINKS = [
    // { slug: 'ano-nuevo-japon-2027', title: 'Año Nuevo en Japón 2027', flag: 'jp', sub: 'Japón · 27 Dic 2026 – 7 Ene 2027' }, // Oculto temporalmente para reutilizar el próximo año
    { slug: 'sakura-2027', title: 'Sakura 2027 (2 salidas)', flag: 'jp', sub: 'Japón · 22 Mar – 2 Abr · 29 Mar – 9 Abr' },
    { slug: 'japon-corea-primavera-2027', title: 'Japón y Corea Primavera', flag: 'jp', flags: ['jp', 'kr'], sub: 'Japón & Corea · 16 – 29 Mayo 2027' },
    { slug: 'corea-primavera-2027', title: 'Corea en Primavera 2027', flag: 'kr', sub: 'Corea del Sur · 31 May – 11 Jun 2027' },
    { slug: 'verano-japon-2027', title: 'Verano en Japón 2027 (2 salidas)', flag: 'jp', sub: 'Japón · 4 – 17 Jul · 18 – 31 Jul 2027' },
    { slug: 'octubre-japon-2027', title: 'Vive Japón Octubre 2027', flag: 'jp', sub: 'Japón · 4 – 15 Octubre 2027' },
    { slug: 'japon-corea-otono-2027', title: 'Japón y Corea Otoño 2027', flag: 'jp', flags: ['jp', 'kr'], sub: 'Japón & Corea · 18 – 31 Octubre 2027' },
    { slug: 'corea-otono-2027', title: 'Corea en Otoño 2027', flag: 'kr', sub: 'Corea del Sur · 3 – 14 Noviembre 2027' },
]

function Header() {
    const { seasonsInfo } = useTripSearch()
    const [scrolled, setScrolled] = useState(false)
    const [hidden, setHidden] = useState(false)
    const [menuOpen, setMenuOpen] = useState(false)
    const [toursOpen, setToursOpen] = useState(false)
    const [japonOpen, setJaponOpen] = useState(false)
    const [nosotrosOpen, setNosotrosOpen] = useState(false)
    const [comunidadOpen, setComunidadOpen] = useState(false)

    const location = useLocation()
    const lastScrollY = { current: 0 }

    useEffect(() => {
        const onScroll = () => {
            const y = window.scrollY
            setScrolled(y > 60)
            if (!menuOpen) {
                setHidden(y > 100 && y > lastScrollY.current)
            }
            lastScrollY.current = y
        }
        window.addEventListener('scroll', onScroll, { passive: true })
        return () => window.removeEventListener('scroll', onScroll)
    }, [menuOpen])

    useEffect(() => {
        document.body.style.overflow = menuOpen ? 'hidden' : ''
        return () => { document.body.style.overflow = '' }
    }, [menuOpen])

    const closeMenu = () => {
        setMenuOpen(false)
        setToursOpen(false)
        setJaponOpen(false)
        setNosotrosOpen(false)
        setComunidadOpen(false)
        window.scrollTo({ top: 0, behavior: 'instant' })
    }

    const isSolidNav = scrolled || 
        location.pathname.includes('/tour-individual') || 
        location.pathname.includes('/tours-individual') || 
        location.pathname.startsWith('/portal-viajero') || 
        location.pathname.startsWith('/aviso-privacidad') || 
        location.pathname.startsWith('/terminos-condiciones')

    return (
        <nav className={`navbar${isSolidNav ? ' navbar--scrolled' : ''}${menuOpen ? ' navbar--open' : ''}${hidden ? ' navbar--hidden' : ''}`}>
            <div className="navbar-container">
                <Link to="/" className="navbar-brand" onClick={closeMenu}>
                    <img src="/logo.png" alt="RutaXAsia" className="navbar-logo" />
                </Link>

                <ul className={`navbar-menu${menuOpen ? ' navbar-menu--open' : ''}`}>
                    {/* Próximos Viajes dropdown */}
                    <li className={`nav-dropdown${toursOpen ? ' nav-dropdown--open' : ''}`}
                        onMouseEnter={() => setToursOpen(true)}
                        onMouseLeave={() => setToursOpen(false)}
                    >
                        <button
                            className="nav-dropdown-trigger"
                            onClick={() => setToursOpen(!toursOpen)}
                        >
                            Próximos Viajes
                            <svg className="nav-dropdown-arrow" width="10" height="6" viewBox="0 0 10 6" fill="none">
                                <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                        <div className="nav-dropdown-panel">
                            {TOUR_LINKS.map((t) => (
                                <Link
                                    key={t.slug}
                                    to={`/tours/${t.slug}`}
                                    className="nav-dropdown-item"
                                    onClick={closeMenu}
                                >
                                    <div style={{ display: 'flex', gap: '3px', flexShrink: 0 }}>
                                        {(t.flags || [t.flag]).map((f) => (
                                            <img key={f} src={`https://flagcdn.com/w40/${f}.png`} alt="" className="nav-dropdown-flag" />
                                        ))}
                                    </div>
                                    <div>
                                        <span className="nav-dropdown-title">{t.title}</span>
                                        <span className="nav-dropdown-sub">{t.sub}</span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </li>

                    {/* Japón a la Carta dropdown */}
                    <li className={`nav-dropdown${japonOpen ? ' nav-dropdown--open' : ''}`}
                        onMouseEnter={() => setJaponOpen(true)}
                        onMouseLeave={() => setJaponOpen(false)}
                    >
                        <button
                            className="nav-dropdown-trigger"
                            onClick={() => setJaponOpen(!japonOpen)}
                        >
                            Japón a la Carta ⛩️
                            <svg className="nav-dropdown-arrow" width="10" height="6" viewBox="0 0 10 6" fill="none">
                                <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                        <div className="nav-dropdown-panel nav-jac-panel">
                            <Link
                                to="/viajes/japon"
                                className="nav-dropdown-item nav-jac-main"
                                onClick={closeMenu}
                            >
                                <span className="nav-jac-main-icon">⛩️</span>
                                <div>
                                    <span className="nav-dropdown-title">Diseña tu viaje (Fechas Personalizadas)</span>
                                    <span className="nav-dropdown-sub">Paso a paso con el Trip Builder</span>
                                </div>
                            </Link>

                            <div className="nav-jac-divider" />

                            {/* Sakura */}
                            <div className="nav-jac-season-group">
                                <Link to="/viajes/japon/sakura" className="nav-jac-season-header" onClick={closeMenu}>
                                    <span className="nav-jac-season-emoji">🌸</span>
                                    <span className="nav-jac-season-name">Sakura</span>
                                    <span className="nav-jac-season-dates">{seasonsInfo?.sakura?.label || '18 Mar — 15 Abr'}</span>
                                </Link>
                                <div className="nav-jac-exp-row">
                                    <Link to="/viajes/japon/sakura/libre" onClick={closeMenu}>🌿 Libre</Link>
                                    <Link to="/viajes/japon/sakura/esencial" onClick={closeMenu}>⛩️ Esencial</Link>
                                    <Link to="/viajes/japon/sakura/completo" onClick={closeMenu}>🏯 Completo</Link>
                                    <Link to="/viajes/japon/sakura/signature" onClick={closeMenu}>👑 Signature</Link>
                                </div>
                            </div>

                            {/* Akari */}
                            <div className="nav-jac-season-group">
                                <Link to="/viajes/japon/akari" className="nav-jac-season-header" onClick={closeMenu}>
                                    <span className="nav-jac-season-emoji">☀️</span>
                                    <span className="nav-jac-season-name">Akari</span>
                                    <span className="nav-jac-season-dates">{seasonsInfo?.akari?.label || '16 Abr — 30 Sep'}</span>
                                </Link>
                                <div className="nav-jac-exp-row">
                                    <Link to="/viajes/japon/akari/libre" onClick={closeMenu}>🌿 Libre</Link>
                                    <Link to="/viajes/japon/akari/esencial" onClick={closeMenu}>⛩️ Esencial</Link>
                                    <Link to="/viajes/japon/akari/completo" onClick={closeMenu}>🏯 Completo</Link>
                                    <Link to="/viajes/japon/akari/signature" onClick={closeMenu}>👑 Signature</Link>
                                </div>
                            </div>

                            {/* Kamakura */}
                            <div className="nav-jac-season-group">
                                <Link to="/viajes/japon/kamakura" className="nav-jac-season-header" onClick={closeMenu}>
                                    <span className="nav-jac-season-emoji">🍁❄️</span>
                                    <span className="nav-jac-season-name">Kamakura</span>
                                    <span className="nav-jac-season-dates">{seasonsInfo?.kamakura?.label || '16 Oct — 15 Mar'}</span>
                                </Link>
                                <div className="nav-jac-exp-row">
                                    <Link to="/viajes/japon/kamakura/libre" onClick={closeMenu}>🌿 Libre</Link>
                                    <Link to="/viajes/japon/kamakura/esencial" onClick={closeMenu}>⛩️ Esencial</Link>
                                    <Link to="/viajes/japon/kamakura/completo" onClick={closeMenu}>🏯 Completo</Link>
                                    <Link to="/viajes/japon/kamakura/signature" onClick={closeMenu}>👑 Signature</Link>
                                </div>
                            </div>
                        </div>
                    </li>

                    {/* Tours Individuales link */}
                    <li><Link to="/tours-individuales" onClick={closeMenu}>Tours individuales</Link></li>

                    {/* Nosotros dropdown (Sobre Nosotros + Portafolio + Registro Nacional de Turismo) */}
                    <li className={`nav-dropdown${nosotrosOpen ? ' nav-dropdown--open' : ''}`}
                        onMouseEnter={() => setNosotrosOpen(true)}
                        onMouseLeave={() => setNosotrosOpen(false)}
                    >
                        <button
                            className="nav-dropdown-trigger"
                            onClick={() => setNosotrosOpen(!nosotrosOpen)}
                        >
                            Nosotros
                            <svg className="nav-dropdown-arrow" width="10" height="6" viewBox="0 0 10 6" fill="none">
                                <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                        <div className="nav-dropdown-panel nav-nosotros-panel">
                            <Link to="/nosotros" className="nav-dropdown-item" onClick={closeMenu}>
                                <span className="nav-dropdown-item-icon">👥</span>
                                <div>
                                    <span className="nav-dropdown-title">Sobre Nosotros</span>
                                    <span className="nav-dropdown-sub">Conoce a Juan y Ale y nuestra historia</span>
                                </div>
                            </Link>
                            <Link to="/portafolio" className="nav-dropdown-item" onClick={closeMenu}>
                                <span className="nav-dropdown-item-icon">📸</span>
                                <div>
                                    <span className="nav-dropdown-title">Portafolio & Galería</span>
                                    <span className="nav-dropdown-sub">Fotos reales y tours realizados</span>
                                </div>
                            </Link>
                            <Link to="/registro-nacional-turismo" className="nav-dropdown-item" onClick={closeMenu}>
                                <span className="nav-dropdown-item-icon">🏛️</span>
                                <div>
                                    <span className="nav-dropdown-title">Registro Nacional de Turismo</span>
                                    <span className="nav-dropdown-sub">SECTUR, legalidad y garantías</span>
                                </div>
                            </Link>
                        </div>
                    </li>

                    {/* Comunidad dropdown (Reseñas + Blog + FAQ) */}
                    <li className={`nav-dropdown${comunidadOpen ? ' nav-dropdown--open' : ''}`}
                        onMouseEnter={() => setComunidadOpen(true)}
                        onMouseLeave={() => setComunidadOpen(false)}
                    >
                        <button
                            className="nav-dropdown-trigger"
                            onClick={() => setComunidadOpen(!comunidadOpen)}
                        >
                            Comunidad
                            <svg className="nav-dropdown-arrow" width="10" height="6" viewBox="0 0 10 6" fill="none">
                                <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                        <div className="nav-dropdown-panel nav-comunidad-panel">
                            <Link to="/comunidad/comentarios" className="nav-dropdown-item" onClick={closeMenu}>
                                <span className="nav-dropdown-item-icon">💬</span>
                                <div>
                                    <span className="nav-dropdown-title">Opiniones y Reseñas</span>
                                    <span className="nav-dropdown-sub">Lee comentarios y comparte tu experiencia</span>
                                </div>
                            </Link>
                            <Link to="/blog" className="nav-dropdown-item" onClick={closeMenu}>
                                <span className="nav-dropdown-item-icon">📝</span>
                                <div>
                                    <span className="nav-dropdown-title">Blog</span>
                                    <span className="nav-dropdown-sub">Consejos, guías e historias de viaje</span>
                                </div>
                            </Link>
                            <Link to="/faq" className="nav-dropdown-item" onClick={closeMenu}>
                                <span className="nav-dropdown-item-icon">❓</span>
                                <div>
                                    <span className="nav-dropdown-title">Preguntas Frecuentes</span>
                                    <span className="nav-dropdown-sub">Resuelve tus dudas antes de viajar</span>
                                </div>
                            </Link>
                        </div>
                    </li>

                    <li><Link to="/contacto" onClick={closeMenu}>Contacto</Link></li>

                    <li className="navbar-mobile-currency-item">
                        <CurrencySwitcher variant="mobile-drawer" />
                    </li>
                </ul>

                <div className="navbar-actions">
                    <CurrencySwitcher variant="navbar" />

                    <Link
                        to="/mi-cuenta"
                        className="navbar-account-btn"
                        title="Mi Cuenta de Viajero"
                    >
                        <svg className="navbar-account-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                        </svg>
                        <span>Mi Cuenta</span>
                    </Link>

                    <a href={WHATSAPP_URL} className="btn btn-primary navbar-cta" target="_blank" rel="noopener noreferrer">
                        Cotiza tu Viaje
                    </a>
                </div>

                <button
                    className={`navbar-toggle${menuOpen ? ' navbar-toggle--active' : ''}`}
                    onClick={() => setMenuOpen(!menuOpen)}
                    aria-label="Menú"
                >
                    <span /><span /><span />
                </button>
            </div>
        </nav>
    )
}

export default Header
