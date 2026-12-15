// Solo los comercios autorizados explícitamente pueden incluirse en la exportación.
export const businesses = [{
  slug: 'wrestling-all-toys',
  approvedForPublication: true,
  name: 'Wrestling All Toys',
  description: 'Contacta a Wrestling All Toys por WhatsApp.',
  country: 'Bolivia',
  whatsapp: '59157058452',
  // Categoría propuesta pendiente de confirmación: figuras de acción, juguetes y coleccionables.
  category: null,
  logo: null, images: [], address: null, hours: null, catalog: null, socialLinks: [],
}];

export const publishedBusinesses = process.env.ENABLE_BUSINESS_PAGES === '1'
  ? businesses.filter((business) => business.approvedForPublication === true)
  : [];
