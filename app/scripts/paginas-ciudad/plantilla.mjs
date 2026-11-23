// Arma el HTML de una pagina de ciudad. Sin React, sin Tailwind y sin una sola
// linea de JavaScript: la pagina se lee completa de entrada, que es justo lo que
// no pasa con el SPA (su <body> es un <div> vacio hasta que corre el bundle).
//
// Nada de Tailwind: `content` en tailwind.config.js solo cubre index.html y src/**,
// asi que sus clases se purgarian. Nada del CSS de la app (145.051 B) tampoco: aqui
// va un CSS critico propio, embebido en el <head>.
import {
  agruparPorDireccion, nombreDealer, nodosDealer, regionISO, rutaCiudad, slug, urlMaps,
} from './datos.mjs';

// ---------------------------------------------------------------------------
// Escapado
// ---------------------------------------------------------------------------

/** Para texto entre etiquetas. No toca las comillas: ahi no significan nada. */
export const escaparHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Para valores de atributo entre comillas dobles. */
export const escaparAttr = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * JSON-LD listo para meter en un <script>. El `<` escapado impide que un dato con
 * una etiqueta de cierre dentro corte el bloque y se convierta en HTML.
 */
export const jsonLd = (obj) => JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');

// ---------------------------------------------------------------------------
// Ayudas de texto
// ---------------------------------------------------------------------------

/** "Honda, Vento y Bajaj" — en espanol la ultima va con "y". */
function listar(palabras) {
  const xs = palabras.filter(Boolean);
  if (xs.length <= 1) return xs[0] ?? '';
  return `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

/** Las entidades con las que se financia. Sin cuotas y sin tasas: las da un asesor. */
const FINANCIERAS = [
  'Progreser', 'Banco de Bogotá', 'SUFI', 'Brilla',
  'ADDI', 'Venfi', 'Sistecredito', 'Galgo (CrediOrbe)',
];

/** "3052884548" -> "305 288 4548": legible, y el mismo numero que el enlace. */
export function formatoTelefono(telefono) {
  const d = String(telefono ?? '').replace(/\D/g, '');
  if (d.length !== 10) return String(telefono ?? '');
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
}

/** Mensaje preformateado del CTA, con marca de origen para el CRM. */
function urlWhatsApp(numero, mensaje) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

// ---------------------------------------------------------------------------
// CSS critico
// ---------------------------------------------------------------------------

/** Se exporta para que las pruebas puedan medirle el contraste. */
export const CSS = `
:root{--marca:#CC4A12;--llama:#F58634;--oro:#f9c846;--negro:#000;--carta:#0e0e0e;
--borde:#242424;--texto:#fff;--suave:#b4b4b4;--apagado:#8a8a8a}
*{box-sizing:border-box;margin:0}
html{-webkit-text-size-adjust:100%}
body{background:var(--negro);color:var(--texto);font-family:'DM Sans',system-ui,
-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:1.6;
font-size:17px;overflow-wrap:break-word}
a{color:var(--llama);text-decoration:none}
a:hover{text-decoration:underline}
p a:not(.btn){text-decoration:underline;text-underline-offset:2px}
img{max-width:100%;display:block}
.env{width:100%;max-width:1080px;margin:0 auto;padding:0 16px}
header{border-bottom:1px solid var(--borde);background:#060606;position:sticky;top:0;z-index:2}
.barra{display:flex;align-items:center;gap:16px;min-height:64px;flex-wrap:wrap}
.barra img{height:36px;width:auto}
.barra nav{display:flex;gap:18px;font-size:15px;margin-left:auto;flex-wrap:wrap}
.barra nav a{color:var(--suave)}
h1{font-family:'Bebas Neue',Impact,system-ui,sans-serif;font-weight:400;
font-size:clamp(30px,6vw,52px);line-height:1.07;letter-spacing:.5px;margin:0 0 14px}
h2{font-family:'Bebas Neue',Impact,system-ui,sans-serif;font-weight:400;
font-size:clamp(23px,4vw,33px);line-height:1.15;letter-spacing:.4px;margin:0 0 16px}
h3{font-size:18px;margin:0 0 6px}
p{margin:0 0 14px}
.hero{padding:40px 0 34px;border-bottom:1px solid var(--borde)}
.hero .guia{color:var(--oro);font-size:13px;letter-spacing:1.6px;text-transform:uppercase;
margin-bottom:12px}
.hero p{color:var(--suave);max-width:68ch}
.hero strong{color:var(--texto)}
section{padding:34px 0;border-bottom:1px solid var(--borde)}
.chips{display:flex;gap:10px;flex-wrap:wrap;list-style:none;padding:0}
.chips a{display:inline-block;border:1px solid var(--borde);background:var(--carta);
border-radius:999px;padding:9px 18px;color:var(--texto);font-weight:600}
.chips a:hover{border-color:var(--llama);text-decoration:none}
.rejilla{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));
list-style:none;padding:0}
.sede{background:var(--carta);border:1px solid var(--borde);border-radius:12px;overflow:hidden;
display:flex;flex-direction:column}
.sede img{width:100%;height:170px;object-fit:cover}
.sinfoto{height:170px;display:flex;align-items:center;justify-content:center;
font-family:'Bebas Neue',Impact,sans-serif;font-size:30px;letter-spacing:2px;
color:var(--apagado);background:#141414;border-bottom:1px solid var(--borde)}
.sede .cuerpo{padding:15px 16px 17px;display:flex;flex-direction:column;gap:3px;flex:1}
.sede .marca{color:var(--oro);font-size:12px;letter-spacing:1.4px;text-transform:uppercase}
.sede .dir{color:var(--texto)}
.sede .dato{color:var(--suave);font-size:15px}
.sede .tel{color:var(--texto);font-weight:600}
.barra .tel{color:var(--texto);font-weight:600;white-space:nowrap}
.sede .acciones{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap}
.btn{display:inline-block;border-radius:9px;padding:9px 15px;font-weight:700;font-size:15px}
.btn-wa{background:linear-gradient(135deg,#B5400F,var(--marca));color:#fff}
.btn-wa:hover{text-decoration:none;filter:brightness(1.08)}
.btn-borde{border:1px solid var(--borde);color:var(--texto)}
.btn-borde:hover{border-color:var(--llama);text-decoration:none}
.moto{background:var(--carta);border:1px solid var(--borde);border-radius:12px;
padding:12px;display:block;color:var(--texto)}
.moto:hover{border-color:var(--llama);text-decoration:none}
.moto img{width:100%;height:132px;object-fit:contain}
.moto .n{font-weight:600;font-size:15px;margin-top:8px}
.moto .a{color:var(--suave);font-size:13px}
.rejilla-motos{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));
list-style:none;padding:0}
.fin{display:flex;gap:9px;flex-wrap:wrap;list-style:none;padding:0;color:var(--suave)}
.fin li{border:1px solid var(--borde);border-radius:8px;padding:7px 13px;font-size:15px}
.faq{max-width:76ch}
.faq h3{color:var(--oro);margin-top:22px}
.faq p{color:var(--suave)}
.cierre{text-align:center;padding:44px 16px;
background:radial-gradient(circle at 50% 0,rgba(204,74,18,.22),transparent 70%)}
.cierre .btn-wa{font-size:18px;padding:14px 30px}
footer{padding:26px 0 40px;color:#777;font-size:14px}
footer a{color:#999}
footer .enlaces{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:10px}
@media (max-width:520px){
  body{font-size:16px}
  .barra nav{margin-left:0;width:100%;gap:14px;padding-bottom:10px}
  .sede img,.sinfoto{height:150px}
}
`.trim();

// ---------------------------------------------------------------------------
// La pagina
// ---------------------------------------------------------------------------

/**
 * HTML completo de la pagina de una ciudad.
 *
 * @param {object} o
 * @param {string} o.ciudad          'Neiva'
 * @param {string} o.departamento    'Huila'
 * @param {object[]} o.sedes         sedes ABIERTAS de la ciudad
 * @param {string[]} o.marcas        marcas reales de la ciudad, sin 'Multimarca'
 * @param {object[]} o.motos         catalogo completo (motorcycles.ts)
 * @param {string} o.site            'https://ibizamotos.co'
 * @param {string} o.waCrm           WhatsApp del CRM, con indicativo
 * @returns {string} HTML con doctype
 */
export function construirPagina({ ciudad, departamento, sedes, marcas, motos, site, waCrm }) {
  // Review Focus 4: una ciudad sin sedes abiertas no produce una pagina vacia.
  if (!sedes?.length) {
    throw new Error(`construirPagina: ${ciudad} sin sedes abiertas, no hay pagina que armar`);
  }

  const ruta = rutaCiudad(ciudad);
  const url = `${site}${ruta}`;
  const grupos = agruparPorDireccion(sedes);

  // --- Textos derivados de los datos, nunca escritos a mano ---
  const marcasTexto = listar(marcas);
  const titulo = `Motos en ${ciudad}: ${marcasTexto} | Ibiza Motos`;
  const h1 = `Motos nuevas en ${ciudad} — ${grupos.length} sedes de Ibiza Motos`;
  const descripcion =
    `${grupos.length} sedes de Ibiza Motos en ${ciudad}, ${departamento}: ${marcasTexto}. ` +
    `Dirección, teléfono y WhatsApp de cada punto. ` +
    `Financiación con ${FINANCIERAS.length} entidades.`;

  // Las marcas de la red que NO estan en esta ciudad salen del propio catalogo,
  // para no escribir a mano una lista que puede cambiar.
  const marcasRed = [...new Set(motos.map((m) => m.brand))];
  const otrasMarcas = marcasRed.filter((b) => !marcas.includes(b));

  // La marca con mas sedes en la ciudad: el diferenciador real de este sitio
  // frente a cualquier otra ciudad. Sale de contar, no de una consulta vencida.
  const porMarca = new Map();
  for (const s of sedes) {
    if (!s.marca || s.marca === 'Multimarca') continue;
    porMarca.set(s.marca, (porMarca.get(s.marca) ?? 0) + 1);
  }
  const [marcaFuerte, sedesFuertes] = [...porMarca.entries()]
    .sort((a, b) => b[1] - a[1])[0] ?? [];

  // Centro aproximado de la ciudad segun nuestras propias sedes.
  const latCentro = sedes.reduce((a, s) => a + s.lat, 0) / sedes.length;
  const lngCentro = sedes.reduce((a, s) => a + s.lng, 0) / sedes.length;

  // El telefono que va en el header: el de la primera sede de la ciudad. Es el mismo
  // dato que ya viaja en el enlace de WhatsApp de esa tarjeta, solo que visible.
  const telefonoPrincipal = String(sedes[0].telefono).replace(/\D/g, '');
  const telefonoLegible = formatoTelefono(telefonoPrincipal);

  const waPrincipal = urlWhatsApp(
    waCrm,
    `Hola Ibiza Motos, los vi en la página de motos en ${ciudad}. ` +
    `Quiero información de una moto. [web/${slug(ciudad)}]`,
  );

  // --- Preguntas frecuentes. El texto visible y el JSON-LD salen de aqui, una
  //     sola vez, para que el marcado no pueda prometer algo que la pagina no dice.
  const faq = [
    {
      q: `¿Qué marcas de motos hay en ${ciudad}?`,
      a: `En ${ciudad} manejamos ${marcasTexto}, repartidas en ${grupos.length} sedes de ` +
         `Ibiza Motos. Puedes escribirle por WhatsApp al asesor de la sede que te quede más cerca.`,
    },
    {
      q: `¿En ${ciudad} tienen ${listar(otrasMarcas)}?`,
      a: `En nuestras sedes de ${ciudad} manejamos ${marcasTexto}. ` +
         `${listar(otrasMarcas)} los tenemos en las sedes del Eje Cafetero. ` +
         `Escríbenos por WhatsApp y te decimos cómo seguir con la moto que te interesa.`,
    },
    {
      q: `¿Dónde quedan las sedes de Ibiza Motos en ${ciudad}?`,
      // Marca + direccion. El nombre de la formula ya lleva la via dentro, asi que
      // usarlo aqui saldria como "Carrera 5: Carrera 5 #12-44".
      a: `${grupos.map((g) => `${g.marcas.length ? g.marcas.join('/') : 'Multimarca'} en ${g.direccion}`).join('. ')}. ` +
         `Todas en ${ciudad}, ${departamento}.`,
    },
    {
      q: `¿Financian motos en ${ciudad}?`,
      a: `Sí. Trabajamos con ${listar(FINANCIERAS)}. La cuota depende de tu perfil y de la ` +
         `entidad que apruebe, así que te la calcula un asesor por WhatsApp: no publicamos ` +
         `cifras que después no se cumplan.`,
    },
  ];

  // --- Motos destacadas de las marcas que si estan en la ciudad ---
  const destacadas = motos.filter((m) => m.featured && marcas.includes(m.brand));

  // --- JSON-LD ---
  const grafo = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: titulo,
      description: descripcion,
      inLanguage: 'es-CO',
      isPartOf: { '@type': 'WebSite', '@id': `${site}/#website`, url: site, name: 'Ibiza Motos' },
      publisher: { '@id': `${site}/#organization` },
      breadcrumb: { '@id': `${url}#breadcrumb` },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: 'Sucursales', item: `${site}/sucursales` },
        { '@type': 'ListItem', position: 3, name: ciudad, item: url },
      ],
    },
    {
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      mainEntity: faq.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
    // Los 6 MotorcycleDealer de la ciudad. NUNCA #dealer-main, que es el de Pereira:
    // el prerender lo clona en todas las paginas y aqui seria una senal contradictoria.
    ...nodosDealer(grupos, ciudad, departamento, site),
  ];

  // --- Tarjetas de sede ---
  const tarjetas = grupos.map((g, i) => {
    const nombre = nombreDealer(g, ciudad);
    const foto = g.sedes.find((s) => s.fotos?.length)?.fotos[0];
    const marcasSede = g.marcas.length ? g.marcas.join(' · ') : 'Multimarca';
    const asesores = [...new Set(g.sedes.map((s) => s.asesor).filter(Boolean))];
    const telefono = g.sedes[0].telefono;
    // Review Focus 1: sin foto NO se emite <img>. Un src vacio seria una imagen rota.
    const visual = foto
      ? `<img src="${escaparAttr(encodeURI(foto))}" width="640" height="400" loading="lazy"` +
        ` decoding="async" alt="Fachada de ${escaparAttr(nombre)} en ${escaparAttr(ciudad)}" />`
      : `<div class="sinfoto">${escaparHtml(marcasSede)}</div>`;
    return `
      <li class="sede">
        ${visual}
        <div class="cuerpo">
          ${foto ? `<span class="marca">${escaparHtml(marcasSede)}</span>` : ''}
          <h3 class="dir">${escaparHtml(g.direccion)}</h3>
          <span class="dato">${escaparHtml(ciudad)}, ${escaparHtml(departamento)}</span>
          <span class="dato">Te atiende ${escaparHtml(listar(asesores))}</span>
          <span class="dato tel">${escaparHtml(formatoTelefono(telefono))}</span>
          <div class="acciones">
            <a class="btn btn-wa" href="${escaparAttr(urlWhatsApp(
              `57${telefono}`,
              `Hola, los vi en la página de motos en ${ciudad}. ` +
              `Quiero información de una moto en ${g.direccion}. [web/${slug(ciudad)}]`,
            ))}" rel="nofollow">WhatsApp</a>
            <a class="btn btn-borde" href="${escaparAttr(urlMaps(g))}"
               target="_blank" rel="noopener nofollow">Cómo llegar</a>
          </div>
        </div>
      </li>`;
  }).join('');

  // ¿Cuantas sedes de la marca fuerte? Solo se afirma si de verdad domina.
  const fraseFuerte = marcaFuerte && sedesFuertes > 1
    ? ` En ${ciudad} somos fuertes en <strong>${escaparHtml(marcaFuerte)}</strong>: ` +
      `${sedesFuertes} de nuestras ${grupos.length} sedes de la ciudad son ${escaparHtml(marcaFuerte)}.`
    : '';

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escaparHtml(titulo)}</title>
<meta name="description" content="${escaparAttr(descripcion)}" />
<link rel="canonical" href="${escaparAttr(url)}" />
<meta name="robots" content="index, follow" />
<meta name="author" content="Ibiza Motos S.A.S." />

<meta property="og:type" content="website" />
<meta property="og:title" content="${escaparAttr(titulo)}" />
<meta property="og:description" content="${escaparAttr(descripcion)}" />
<meta property="og:url" content="${escaparAttr(url)}" />
<meta property="og:image" content="${escaparAttr(site)}/Logo-Ibiza-motos.png" />
<meta property="og:locale" content="es_CO" />
<meta property="og:site_name" content="Ibiza Motos" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escaparAttr(titulo)}" />
<meta name="twitter:description" content="${escaparAttr(descripcion)}" />
<meta name="twitter:image" content="${escaparAttr(site)}/Logo-Ibiza-motos.png" />

<meta name="geo.region" content="${escaparAttr(regionISO(departamento))}" />
<meta name="geo.placename" content="${escaparAttr(`${ciudad}, ${departamento}`)}" />
<meta name="geo.position" content="${latCentro.toFixed(6)};${lngCentro.toFixed(6)}" />
<meta name="ICBM" content="${latCentro.toFixed(6)}, ${lngCentro.toFixed(6)}" />

<link rel="icon" type="image/png" href="/Logo-Ibiza-motos.png" />
<meta name="theme-color" content="#000000" />

<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&amp;family=DM+Sans:wght@400;600;700&amp;display=swap" />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&amp;family=DM+Sans:wght@400;600;700&amp;display=swap" media="print" onload="this.media='all'" />

<style>${CSS}</style>
<script type="application/ld+json">
${jsonLd({ '@context': 'https://schema.org', '@graph': grafo })}
</script>
</head>
<body>

<header>
  <div class="env barra">
    <a href="/" aria-label="Ibiza Motos, inicio"><img src="/Logo-Ibiza-motos.png" width="716" height="349" alt="Ibiza Motos" /></a>
    <nav>
      <a href="/">Inicio</a>
      <a href="/marca/todas">Catálogo</a>
      <a href="/sucursales">Sucursales</a>
      <a href="/financiamiento">Financiación</a>
    </nav>
    <a class="tel" href="tel:+57${escaparAttr(telefonoPrincipal)}">${escaparHtml(telefonoLegible)}</a>
  </div>
</header>

<main>
  <div class="hero env">
    <p class="guia">${escaparHtml(`${ciudad}, ${departamento}`)}</p>
    <h1>${escaparHtml(h1)}</h1>
    <p>En nuestras ${grupos.length} sedes de ${escaparHtml(ciudad)} manejamos
      <strong>${escaparHtml(marcasTexto)}</strong>.${fraseFuerte}
      ${otrasMarcas.length ? `${escaparHtml(listar(otrasMarcas))} los tenemos en las sedes del Eje Cafetero.` : ''}</p>
    <p>Abajo están las ${grupos.length} direcciones con el WhatsApp del asesor de cada una,
      para que escribas directo a la sede que te quede más cerca.</p>
    <p><a class="btn btn-wa" href="${escaparAttr(waPrincipal)}" rel="nofollow">Escribir por WhatsApp</a></p>
  </div>

  <section class="env">
    <h2>Marcas que encuentras en ${escaparHtml(ciudad)}</h2>
    <ul class="chips">
      ${marcas.map((m) => `<li><a href="/marca/${escaparAttr(slug(m))}">Motos ${escaparHtml(m)}</a></li>`).join('\n      ')}
    </ul>
  </section>

  <section class="env">
    <h2>Nuestras ${grupos.length} sedes en ${escaparHtml(ciudad)}</h2>
    <ul class="rejilla">${tarjetas}
    </ul>
  </section>

  <section class="env">
    <h2>Financiación</h2>
    <p>Tramitamos el crédito contigo en la sede, con ${FINANCIERAS.length} entidades:</p>
    <ul class="fin">
      ${FINANCIERAS.map((x) => `<li>${escaparHtml(x)}</li>`).join('\n      ')}
    </ul>
    <p style="margin-top:14px">La cuota depende de tu perfil y de la entidad que apruebe, así que
      te la calcula un asesor. <a href="/financiamiento">Cómo funciona la financiación</a>.</p>
  </section>
${destacadas.length ? `
  <section class="env">
    <h2>Motos de ${escaparHtml(marcasTexto)}</h2>
    <ul class="rejilla-motos">
      ${destacadas.map((m) => `<li><a class="moto" href="/moto/${escaparAttr(m.id)}">
        <img src="${escaparAttr(encodeURI(m.images?.[0] ?? '/Logo-Ibiza-motos.png'))}" width="400" height="300"
             loading="lazy" decoding="async" alt="${escaparAttr(`${m.brand} ${m.model} ${m.year} nueva en ${ciudad}`)}" />
        <span class="n">${escaparHtml(`${m.brand} ${m.model}`)}</span>
        <span class="a">Modelo ${escaparHtml(m.year)}</span>
      </a></li>`).join('\n      ')}
    </ul>
  </section>` : ''}

  <section class="env faq">
    <h2>Preguntas frecuentes</h2>
    ${faq.map(({ q, a }) => `<h3>${escaparHtml(q)}</h3>\n    <p>${escaparHtml(a)}</p>`).join('\n    ')}
  </section>

  <div class="cierre">
    <h2>¿Buscas moto nueva en ${escaparHtml(ciudad)}?</h2>
    <p>Escríbenos y te atiende un asesor de ${escaparHtml(ciudad)}.</p>
    <p><a class="btn btn-wa" href="${escaparAttr(waPrincipal)}" rel="nofollow">Escribir por WhatsApp</a></p>
  </div>
</main>

<footer class="env">
  <div class="enlaces">
    <a href="/">Inicio</a>
    <a href="/sucursales">Todas nuestras sucursales</a>
    <a href="/marca/todas">Catálogo completo</a>
    <a href="/terminos">Términos y condiciones</a>
    <a href="/privacidad">Privacidad</a>
  </div>
  <p>Ibiza Motos S.A.S. — venta de motos nuevas y financiación en el Eje Cafetero
    y en ${escaparHtml(`${ciudad}, ${departamento}`)}.</p>
</footer>

</body>
</html>
`;
}
