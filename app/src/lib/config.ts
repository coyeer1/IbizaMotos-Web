// ─── Business Configuration ───
// Centralized config so you can change phone numbers, etc. in one place

export const BUSINESS = {
  name: 'Ibiza Motos del Eje Cafetero',
  slogan: 'El placer en dos ruedas',
  phone: '+573052884546',
  whatsappNumber: '573052884546',
  email: 'ibizamotossas@gmail.com',
  website: 'https://ibizamotos.co',
  address: 'Av. 30 de Agosto #48-60, Pereira',
  city: 'Pereira',
  region: 'Risaralda',
  country: 'Colombia',
} as const;

// ─── Feature flags ───
// Agendamiento de taller en línea: apagado hasta tener el equipo (asesores)
// listo para atender las citas. Con `false` se ocultan precios y el formulario
// de /citas, y se muestra "Próximamente". Cambiar a `true` reactiva todo el
// flujo (precios, botones "Agendar Cita" y el asistente completo) sin más cambios.
export const WORKSHOP_BOOKING_ENABLED: boolean = false;

// ─── WhatsApp del CRM ─────────────────────────────────────────────────────────
// La línea que REPARTE. Por aquí entran los contactos **generales** —el botón
// flotante, el botón del encabezado y el "Escríbenos" del footer—, que son los de
// "todavía no sé qué quiero": el CRM los distribuye entre los asesores.
//
// Los CTA por marca y por moto NO pasan por aquí: van al asesor de la marca
// (`BRAND_CONTACTS`), que atiende mejor a quien ya sabe qué moto busca. Decisión
// del dueño, 2026-11-26.
//
// `BUSINESS.whatsappNumber` sigue siendo la línea anterior y gobierna el resto
// (financiación, blog, buscador, repuestos, citas) y el `tel:`.
//
// También lo lee `scripts/generar-paginas-ciudad.mjs` para el CTA de /motos-neiva,
// así que el número vive **solo aquí**; hay un test que lo comprueba.
export const CRM_WHATSAPP = '573207520113';

// El mismo numero, para llamar y para leer. Se DERIVAN de CRM_WHATSAPP a proposito:
// asi el numero sigue escrito una sola vez y cambiarlo arriba los arrastra a los dos.
export const CRM_TEL = `+${CRM_WHATSAPP}`;
export const CRM_TEL_VISIBLE =
  `(+57) ${CRM_WHATSAPP.slice(2, 5)} ${CRM_WHATSAPP.slice(5, 8)} ${CRM_WHATSAPP.slice(8)}`;

// Generate WhatsApp URL with pre-filled message
export function getWhatsAppUrl(message: string): string {
  return `https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

// Common WhatsApp messages
export function getQuoteWhatsApp(brand: string, model: string): string {
  return getWhatsAppUrl(`Hola, quiero cotizar la ${brand} ${model}. ¿Me pueden dar más información?`);
}

export function getBuyWhatsApp(brand: string, model: string, color?: string): string {
  const colorText = color ? ` color ${color}` : '';
  return getWhatsAppUrl(`Hola, estoy interesado en comprar la ${brand} ${model}${colorText}. ¿Cuál es el proceso?`);
}

export function getServiceWhatsApp(serviceName: string): string {
  return getWhatsAppUrl(`Hola, quiero agendar una cita para el servicio de ${serviceName}.`);
}

export function getPartWhatsApp(partName: string): string {
  return getWhatsAppUrl(`Hola, quiero consultar por el repuesto: ${partName}. ¿Está disponible?`);
}

/**
 * Contacto general: botón flotante, botón del encabezado y footer. Sale por el
 * CRM, no por `BUSINESS.whatsappNumber`. La marca `[web]` le dice al CRM de dónde
 * viene el lead.
 */
export function getGeneralWhatsApp(): string {
  const mensaje = 'Hola, quiero más información sobre sus motos y servicios. [web]';
  return `https://wa.me/${CRM_WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
}

// ─── Contactos por marca ───────────────────────────────────────────────────────
// Reemplaza cada número con el WhatsApp real del encargado de esa marca.
// Formato: código de país + número sin espacios ni guiones (ej: 573001234567)
export const BRAND_CONTACTS: Record<string, { sales: string; parts: string }> = {
  Suzuki:      { sales: '573052884546', parts: '573052884546' }, // Kevin Hinestroza - Pereira
  Honda:       { sales: '573013722506', parts: '573013722506' }, // Kelly Ramirez - Pereira (base oficial 2026-09-23)
  AKT:         { sales: '573052010678', parts: '573052010678' }, // Stefania Villa - Pereira (base oficial 2026-09-23)
  Hero:        { sales: '573013722506', parts: '573013722506' }, // Karen Galves - Pereira (base oficial 2026-09-23)
  Vento:       { sales: '573052884548', parts: '573052884548' }, // Maria Molano - Neiva
  Bajaj:       { sales: '573014323989', parts: '573014323989' }, // John Ferney Gomez - Neiva
};

/** WhatsApp del asesor de la marca con un mensaje ya escrito (encabezado de la portada). */
export function getBrandQuoteWhatsApp(brandName: string, mensaje: string): string {
  const number = BRAND_CONTACTS[brandName]?.sales ?? BUSINESS.whatsappNumber;
  return `https://wa.me/${number}?text=${encodeURIComponent(mensaje)}`;
}

export function getBrandBuyWhatsApp(brandName: string, model: string, color?: string): string {
  const number = BRAND_CONTACTS[brandName]?.sales ?? BUSINESS.whatsappNumber;
  const colorText = color ? ` color ${color}` : '';
  return `https://wa.me/${number}?text=${encodeURIComponent(`Hola, estoy interesado en comprar la ${brandName} ${model}${colorText}. ¿Cuál es el proceso?`)}`;
}

export function getBrandSalesWhatsApp(brandName: string): string {
  const number = BRAND_CONTACTS[brandName]?.sales ?? BUSINESS.whatsappNumber;
  return `https://wa.me/${number}?text=${encodeURIComponent(`Hola, quiero información sobre motos ${brandName}. ¿Me pueden ayudar?`)}`;
}

export function getBrandPartsWhatsApp(brandName: string): string {
  const number = BRAND_CONTACTS[brandName]?.parts ?? BUSINESS.whatsappNumber;
  return `https://wa.me/${number}?text=${encodeURIComponent(`Hola, necesito repuestos originales de ${brandName}. ¿Tienen disponibilidad?`)}`;
}
