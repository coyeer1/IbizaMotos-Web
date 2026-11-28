// La pagina de una categoria, en HTML puro y sin una linea de JavaScript.
//
// Reutiliza el CSS y los escapadores de paginas-ciudad a proposito: son el mismo
// sitio y deben verse igual. Si alguien cambia el look alli, cambia aqui tambien.
import {
  CSS, escaparAttr, escaparHtml, jsonLd,
} from '../paginas-ciudad/plantilla.mjs';
import { marcasDe, precioTexto, rutaCategoria } from './datos.mjs';

/** Google corta el title alrededor de los 65. Mas largo no se publica. */
export const MAX_TITULO = 65;

const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Honda, Suzuki y AKT" */
function listar(palabras) {
  if (palabras.length === 0) return '';
  if (palabras.length === 1) return palabras[0];
  return `${palabras.slice(0, -1).join(', ')} y ${palabras[palabras.length - 1]}`;
}

function urlWhatsApp(numero, mensaje) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * HTML completo de la pagina de una categoria.
 *
 * @param {object} o
 * @param {object} o.categoria  entrada de CATEGORIAS
 * @param {object[]} o.motos    motos YA filtradas de esa categoria
 * @param {string} o.site       'https://ibizamotos.co'
 * @param {string} o.waCrm      WhatsApp del CRM, con indicativo
 * @param {number} o.sedes      cuantas sucursales abiertas tiene la red
 * @returns {string} HTML con doctype
 */
export function construirPagina({ categoria, motos, site, waCrm, sedes }) {
  // Una categoria sin motos no produce una pagina vacia: se rompe el build.
  if (!motos?.length) {
    throw new Error(
      `construirPagina: la categoria ${categoria.clave} no tiene motos, no hay pagina que armar`,
    );
  }

  const ruta = rutaCategoria(categoria.slug);
  const url = `${site}${ruta}`;
  const marcas = marcasDe(motos);
  const marcasTexto = listar(marcas);

  const titulo = `${mayus(categoria.nombre)} en Pereira | Ibiza Motos`;
  if (titulo.length > MAX_TITULO) {
    throw new Error(
      `construirPagina: el title de ${ruta} mide ${titulo.length} caracteres y el tope ` +
      `son ${MAX_TITULO}. Acorta el "nombre" de la categoria en datos.mjs.`,
    );
  }

  const h1 = `${mayus(categoria.nombre)} en Pereira y el Eje Cafetero`;
  const descripcion =
    `${motos.length} ${categoria.nombre} ${marcas.length > 1 ? `de ${marcasTexto}` : `${marcasTexto}`} ` +
    `en Ibiza Motos. ${categoria.queEs} Precios del mes y financiación en ${sedes} sucursales.`;

  // Cuantas motos de cada marca: un dato real de esta pagina, no de todas.
  const porMarca = new Map();
  for (const m of motos) porMarca.set(m.brand, (porMarca.get(m.brand) ?? 0) + 1);

  const conPrecio = motos.filter((m) => precioTexto(m) !== null);

  // --- JSON-LD ---------------------------------------------------------------
  // La Organization va DENTRO de este grafo. Google resuelve los @id dentro del
  // marcado de UNA pagina, no entre paginas: si solo se referenciara
  // https://ibizamotos.co/#organization, aqui quedaria una referencia huerfana.
  const grafo = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${url}#organizacion`,
        name: 'Ibiza Motos S.A.S.',
        url: site,
        logo: `${site}/Logo-Ibiza-motos.png`,
      },
      {
        '@type': 'WebPage',
        '@id': url,
        url,
        name: titulo,
        description: descripcion,
        inLanguage: 'es-CO',
        isPartOf: { '@id': `${url}#organizacion` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inicio', item: site },
          { '@type': 'ListItem', position: 2, name: mayus(categoria.nombre), item: url },
        ],
      },
      {
        '@type': 'ItemList',
        name: `${mayus(categoria.nombre)} disponibles en Ibiza Motos`,
        numberOfItems: motos.length,
        itemListElement: motos.map((m, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: `${m.brand} ${m.model}`,
          url: `${site}/moto/${m.id}`,
        })),
      },
    ],
  };

  // --- Cuerpo ----------------------------------------------------------------
  const tarjetas = motos.map((m) => {
    const precio = precioTexto(m);
    return `<li><a class="moto" href="/moto/${escaparAttr(m.id)}">
        <img src="${escaparAttr(encodeURI(m.images?.[0] ?? '/Logo-Ibiza-motos.png'))}"
          width="400" height="300" loading="lazy" decoding="async"
          alt="${escaparAttr(`${m.brand} ${m.model}`)}">
        <span class="n">${escaparHtml(`${m.brand} ${m.model}`)}</span>
        <span class="a">${precio ? escaparHtml(precio) : 'Precio: consultar'}</span>
      </a></li>`;
  }).join('\n      ');

  const chipsMarcas = marcas.map((b) =>
    `<li><a href="/marca/${escaparAttr(b.toLowerCase())}">${escaparHtml(b)} (${porMarca.get(b)})</a></li>`,
  ).join('\n        ');

  const waGeneral = urlWhatsApp(waCrm, `Quiero información sobre ${categoria.nombre}. [web/categoria/${categoria.slug}]`);

  return `<!doctype html>
<html lang="es-CO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escaparHtml(titulo)}</title>
<meta name="description" content="${escaparAttr(descripcion)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${escaparAttr(url)}">
<meta name="geo.region" content="CO-RIS">
<meta name="geo.placename" content="Pereira">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_CO">
<meta property="og:site_name" content="Ibiza Motos">
<meta property="og:title" content="${escaparAttr(titulo)}">
<meta property="og:description" content="${escaparAttr(descripcion)}">
<meta property="og:url" content="${escaparAttr(url)}">
<meta property="og:image" content="${escaparAttr(site)}/Logo-Ibiza-motos.png">
<link rel="icon" href="/favicon.ico">
<style>${CSS}</style>
<script type="application/ld+json">${jsonLd(grafo)}</script>
</head>
<body>

<header>
  <div class="env barra">
    <a href="/"><img src="/Logo-Ibiza-motos.png" width="140" height="36" alt="Ibiza Motos"></a>
    <nav>
      <a href="/">Inicio</a>
      <a href="/sucursales">Sucursales</a>
      <a href="/financiamiento">Financiación</a>
      <a href="/motos-neiva">Neiva</a>
    </nav>
  </div>
</header>

<main>

  <div class="hero">
    <div class="env">
      <p class="guia">Catálogo · ${escaparHtml(mayus(categoria.nombre))}</p>
      <h1>${escaparHtml(h1)}</h1>
      <p><strong>${escaparHtml(categoria.queEs)}</strong> ${escaparHtml(categoria.paraQuien)}</p>
      <p>Tenemos <strong>${motos.length} ${escaparHtml(categoria.nombre)}</strong>${
        marcas.length > 1 ? ` de ${escaparHtml(marcasTexto)}` : ` ${escaparHtml(marcasTexto)}`
      }, con entrega en cualquiera de nuestras <a href="/sucursales">${sedes} sucursales</a> del Eje Cafetero y Neiva.</p>
    </div>
  </div>

  <section>
    <div class="env">
      <h2>Por marca</h2>
      <ul class="chips">
        ${chipsMarcas}
      </ul>
    </div>
  </section>

  <section>
    <div class="env">
      <h2>${escaparHtml(mayus(categoria.nombre))} disponibles</h2>
      <p>Precios de la lista oficial del mes${
        conPrecio.length < motos.length
          ? `. ${motos.length - conPrecio.length} ${motos.length - conPrecio.length === 1 ? 'referencia' : 'referencias'} sin precio publicado: las consultas por WhatsApp`
          : ''
      }.</p>
      <ul class="rejilla-motos">
      ${tarjetas}
      </ul>
    </div>
  </section>

  <section>
    <div class="env faq">
      <h2>Preguntas frecuentes</h2>

      <h3>¿Se pueden financiar?</h3>
      <p>Sí. Trabajamos con varias entidades y el estudio es gratis. Las condiciones
      dependen de tu perfil, así que el número exacto te lo da un asesor, no una
      página: escríbenos y te lo calculamos con tu caso.
      <a href="/financiamiento">Ver cómo funciona la financiación</a>.</p>

      <h3>¿Puedo verlas antes de comprar?</h3>
      <p>Sí. Dinos cuál te interesa y te decimos en qué sucursal está disponible para
      que la veas y la pruebes. Tenemos ${sedes} puntos entre Pereira, Dosquebradas,
      Santa Rosa de Cabal, Quimbaya, Montenegro, Viterbo, Chinchiná y
      <a href="/motos-neiva">Neiva</a>.</p>

      <h3>¿Los precios incluyen matrícula y SOAT?</h3>
      <p>Los precios que ves son de la lista oficial del mes. Lo que incluye cada uno
      cambia según la marca y la promoción vigente, así que te lo confirmamos antes de
      cerrar: preferimos decírtelo claro y no que te enteres al final.</p>
    </div>
  </section>

  <div class="cierre">
    <h2>¿Cuál te sirve?</h2>
    <p>Dinos para qué la quieres y te decimos cuál de estas ${motos.length} te conviene.</p>
    <a class="btn btn-wa" href="${escaparAttr(waGeneral)}" rel="nofollow noopener" target="_blank">Escríbenos por WhatsApp</a>
  </div>

</main>

<footer>
  <div class="env">
    <div class="enlaces">
      <a href="/">Inicio</a>
      <a href="/sucursales">Sucursales</a>
      <a href="/financiamiento">Financiación</a>
      <a href="/motos-neiva">Motos en Neiva</a>
      <a href="/terminos">Términos</a>
    </div>
    <p>Ibiza Motos S.A.S. — ${sedes} sucursales en el Eje Cafetero y Neiva.</p>
  </div>
</footer>

</body>
</html>
`;
}
