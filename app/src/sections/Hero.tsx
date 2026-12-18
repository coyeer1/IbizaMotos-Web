import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getBrandQuoteWhatsApp } from '@/lib/config';
import { motorcycles } from '@/data/motorcycles';
import { SUCURSALES_ABIERTAS } from '@/data/sucursales';
import { BONOS_MES } from '@/data/precios.generado';
import { bonosVigentes, bonosHasta } from '@/lib/bonos';
import { elegirSlidesHero, type HeroPick } from '@/data/heroSlides';
import { cuotaEstimada, CUOTA_NOTA } from '@/lib/cuota';

// ─── Tokens del hero (no afectan al resto del sitio) ───────────────────────
const T = {
  text: '#000000',
  muted: '#999999',
  border: '#e8e8e8',
  pill: '#f5f5f5',
  red: '#CC4A12',
  display: "'Bebas Neue', sans-serif",
  body: "'DM Sans', sans-serif",
};

/*
 * Las motos del encabezado ya no van escritas aqui: salen de src/data/heroSlides.ts,
 * que cada mes escoge las de mayor bono de marca de una lista curada. Se calculan
 * una sola vez: el catalogo y los bonos son estaticos (vienen del build).
 */
const SLIDES = elegirSlidesHero(motorcycles);
const HASTA = bonosHasta();
const pesos = (v: number) => '$' + new Intl.NumberFormat('es-CO').format(v);
/** En los botones de abajo va la marca; si dos motos son de la misma marca, el modelo. */
const etiqueta = (p: HeroPick) =>
  SLIDES.filter((x) => x.moto.brand === p.moto.brand).length > 1 ? p.moto.model : p.moto.brand;

const fmtCOP = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

export default function Hero() {
  const navigate = useNavigate();
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const [isPaused, setIsPaused] = useState(false);
  // Si el visitante toca o hace clic en el encabezado, deja de rotar: en celular no
  // hay "pasar el mouse", y la moto cambiaba mientras leia.
  const [interactuo, setInteractuo] = useState(false);
  const swapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { slide, moto } = SLIDES[idx];
  // Pasado el mes de la lista, los bonos se esconden solos (ver lib/bonos.ts).
  const vigentes = bonosVigentes();
  const bono = vigentes ? SLIDES[idx].bono : null;
  const algunaConBono = vigentes && SLIDES.some((p) => p.bono);
  const price = moto.price > 0 ? fmtCOP(moto.price) : '';
  // Lo que compra la gente es la cuota, no el precio de contado.
  const cuota = moto.price > 0 ? fmtCOP(cuotaEstimada(moto.price)) : '';
  const tipoBono = bono?.tipo === 'contado' ? 'de contado' : 'de marca';

  // Cambio de slide: sale el actual (out), luego entra el nuevo (in)
  const goTo = useCallback((next: number) => {
    setPhase('out');
    if (swapTimer.current) clearTimeout(swapTimer.current);
    swapTimer.current = setTimeout(() => {
      setIdx(next);
      setPhase('in');
    }, 250);
  }, []);

  // Auto-advance cada 6s (pausa al pasar el mouse por la moto; se detiene si el visitante interactua)
  useEffect(() => {
    if (isPaused || interactuo) return;
    const t = setTimeout(() => goTo((idx + 1) % SLIDES.length), 6000);
    return () => clearTimeout(t);
  }, [idx, isPaused, interactuo, goTo]);

  useEffect(() => () => { if (swapTimer.current) clearTimeout(swapTimer.current); }, []);

  // delay helper para el stagger de entrada
  const anim = (delayMs: number, dur = 0.4, name = 'fadeUp') =>
    ({ animation: `${name} ${dur}s both`, animationDelay: `${delayMs}ms` } as React.CSSProperties);

  return (
    <section
      id="inicio"
      className="relative w-full overflow-hidden bg-white"
      style={{ fontFamily: T.body, minHeight: '100svh', color: T.text }}
      onPointerDown={() => setInteractuo(true)}
    >
      <div className="relative h-full min-h-[100svh] grid grid-cols-1 lg:grid-cols-2">

        {/* ── COLUMNA IZQUIERDA — contenido ──
            En escritorio lleva aire arriba (el menu es fijo y se le montaba encima a
            la marca) y abajo (la franja de confianza es absoluta y tapaba la letra
            pequeña en pantallas de 768 px de alto). Si no cabe, la seccion crece. */}
        <div className="order-2 lg:order-1 flex flex-col justify-center px-6 sm:px-10 lg:pl-20 lg:pr-10 pb-10 lg:pb-16 pt-2 lg:pt-[76px]">
          {/* keyed por idx → re-ejecuta el stagger en cada cambio */}
          <div key={idx} className={phase === 'out' ? 'hero-text-out' : ''} style={{ maxWidth: 520 }}>

            {/* Brand chip (solo escritorio: en celular repite la pestaña que queda justo encima) */}
            <span
              className="hidden lg:inline-block uppercase"
              style={{
                ...anim(0),
                fontSize: 11,
                letterSpacing: '0.15em',
                border: `1px solid ${T.border}`,
                borderRadius: 20,
                padding: '4px 14px',
                color: '#888',
              }}
            >
              {moto.brand}
            </span>

            {/* Nombre del modelo */}
            <p className="lg:mt-3.5" style={{ ...anim(80), fontSize: 18, color: '#222', fontWeight: 600 }}>
              {moto.model}
            </p>

            {/* Headline 3 líneas */}
            <h1 style={{ marginTop: 8 }}>
              {slide.headline.map((line, i) => (
                <span
                  key={i}
                  className="block"
                  style={{
                    ...anim(140 + i * 60, 0.5),
                    fontFamily: T.display,
                    fontSize: 'clamp(40px, min(8vw, 9.5svh), 90px)', // en portatiles bajos tambien manda la altura
                    lineHeight: 0.92,
                    letterSpacing: '-1px',
                    color: T.text,
                  }}
                >
                  {line}
                </span>
              ))}
            </h1>

            {/* Tagline (oculta en celular y en portatiles bajos: empujaba la cuota y el boton fuera de la primera pantalla) */}
            <p
              className="hidden sm:block hero-tagline"
              style={{
                ...anim(330),
                fontSize: 15,
                color: '#666',
                fontWeight: 300,
                maxWidth: 320,
                lineHeight: 1.65,
                marginTop: 20,
              }}
            >
              {slide.tagline}
            </p>

            {/* Specs pills (en celular no: estan en la ficha, y empujaban el boton de WhatsApp fuera de la pantalla) */}
            <div className="hidden sm:flex flex-wrap" style={{ ...anim(390), gap: 8, marginTop: 18 }}>
              {slide.specs.map((s) => (
                <span
                  key={s}
                  style={{
                    background: T.pill,
                    borderRadius: 6,
                    padding: '5px 13px',
                    fontSize: 12,
                    color: '#555',
                    fontWeight: 500,
                  }}
                >
                  {s}
                </span>
              ))}
            </div>

            {/* Bono del mes (lista oficial). Si esta moto no tiene pero otra diapositiva
                si, se guarda el espacio: asi el encabezado no cambia de alto al rotar. */}
            {(bono || algunaConBono) && (
              <p style={{ ...anim(420), marginTop: 20, visibility: bono ? 'visible' : 'hidden' }} aria-hidden={!bono}>
                <span
                  className="inline-block"
                  style={{ background: T.red, color: '#fff', borderRadius: 999, padding: '5px 14px', fontSize: 13, fontWeight: 700 }}
                >
                  Bono {tipoBono} {pesos(bono?.monto ?? 0)}
                </span>
                {/* En celular no cabe al lado de la pildora; el modelo y la fecha van igual en la letra pequeña. */}
                <span className="hidden sm:inline" style={{ fontSize: 13, color: '#666', marginLeft: 10 }}>
                  {bono?.tipo === 'contado' ? 'solo de contado' : `modelo ${bono?.anio ?? moto.year}`}{HASTA ? ` · hasta el ${HASTA}` : ''}
                </span>
              </p>
            )}

            {/* Precio */}
            <div style={{ ...anim(440), marginTop: algunaConBono ? 16 : 28 }}>
              {cuota ? (
                <>
                  <p style={{ fontSize: 11, letterSpacing: '0.25em', color: '#767676' }}>ESTRÉNALA DESDE</p>
                  <p style={{ fontSize: 34, fontWeight: 700, color: T.text, lineHeight: 1.05 }}>
                    {cuota}<span style={{ fontSize: 16, fontWeight: 600, color: T.red }}> al mes*</span>
                  </p>
                  {/* Que nadie crea que el bono ya esta restado: el precio es el de lista. */}
                  <p style={{ fontSize: 13, color: '#666', marginTop: 4 }}>o {price} de contado{bono ? ', precio de lista sin el bono' : ''}</p>
                </>
              ) : (
                <p style={{ fontSize: 34, fontWeight: 700, color: T.text, lineHeight: 1.05 }}>{price}</p>
              )}
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap" style={{ ...anim(490), gap: 12, marginTop: 22 }}>
              <a
                href={getBrandQuoteWhatsApp(moto.brand,
                  `Hola, vi en la web la ${moto.brand} ${moto.model} modelo ${moto.year}`
                  + (bono ? ` con bono ${tipoBono} de ${pesos(bono.monto)}${BONOS_MES ? ` (lista de ${BONOS_MES})` : ''}` : '')
                  + '. ¿La tienen disponible y en qué sede?')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block transition-transform duration-200 hover:scale-[1.02] active:scale-95"
                style={{
                  background: '#000',
                  color: '#fff',
                  borderRadius: 8,
                  padding: '13px 26px',
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                Cotizar por WhatsApp
              </a>
              <button
                onClick={() => navigate('/financiamiento')}
                className="transition-colors duration-200 hover:bg-black hover:text-white"
                style={{
                  background: 'transparent',
                  color: '#000',
                  border: '1px solid #d0d0d0',
                  borderRadius: 8,
                  padding: '13px 26px',
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                Simular mi cuota →
              </button>
            </div>
            {(cuota || bono) && (
              <p style={{ ...anim(540), fontSize: 12, color: '#6b6b6b', marginTop: 12, maxWidth: 520, lineHeight: 1.45 }}>
                {bono && <>Bono {tipoBono} de la lista oficial{BONOS_MES ? ` de ${BONOS_MES}` : ''}, modelo {bono.anio}{HASTA ? `, hasta el ${HASTA}` : ''} o hasta agotar unidades{bono.tipo === 'contado' ? '; no aplica financiando' : ''}. Precios sin matrícula ni SOAT. Imagen de referencia. </>}
                {cuota && <>*{CUOTA_NOTA}</>}
              </p>
            )}
          </div>
        </div>

        {/* ── COLUMNA DERECHA — moto ── */}
        <div
          className="order-1 lg:order-2 relative flex flex-col items-center justify-center pt-[72px] lg:pt-0 px-4"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <img
            key={idx}
            src={slide.image}
            alt={`${moto.brand} ${moto.model}`}
            width={580}
            height={435}
            fetchPriority="high"
            decoding="async"
            className={phase === 'out' ? 'hero-img-out' : 'hero-img-in'}
            style={{
              width: '90%',
              height: 'auto',
              aspectRatio: '580 / 435',
              maxWidth: 580,
              // svh = alto con las barras del navegador visibles. En celular el ancho manda
              // (44vw ~ 170 px en un telefono de 390) para que el boton de WhatsApp entre
              // en la primera pantalla aun con las barras del navegador (390x664).
              maxHeight: 'min(58svh, 44vw)',
              objectFit: 'contain',
              objectPosition: 'center',
              display: 'block',
              margin: '0 auto',
            }}
          />

          {/* Selector de modelos */}
          <div className="flex justify-center" style={{ marginTop: 16, gap: 28, animation: 'fadeIn 0.4s both', animationDelay: '600ms' }}>
            {SLIDES.map((p, i) => (
              <button
                key={p.moto.id}
                onClick={() => i !== idx && goTo(i)}
                style={{
                  fontFamily: T.body,
                  fontSize: 13,
                  cursor: 'pointer',
                  paddingBottom: 4,
                  color: i === idx ? '#000' : '#767676',
                  fontWeight: i === idx ? 600 : 400,
                  borderBottom: i === idx ? '2px solid #000' : '2px solid transparent',
                  transition: 'color 0.2s',
                }}
              >
                {etiqueta(p)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── FRANJA INFERIOR — señales de confianza ── */}
      <div
        className="relative lg:absolute lg:bottom-0 left-0 right-0 flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 px-6 py-4 lg:px-20"
        style={{ borderTop: `1px solid #f0f0f0` }}
      >
        {[`${SUCURSALES_ABIERTAS} sucursales`, '6 marcas oficiales', '8 financieras aliadas'].map((item) => (
          <span key={item} className="flex items-center gap-2">
            <span style={{ width: 6, height: 6, borderRadius: 999, background: T.red }} />
            <span style={{ fontSize: 12, color: '#777', fontWeight: 500 }}>{item}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
