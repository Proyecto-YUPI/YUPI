// Páginas por rubro (solo español). Contenido propio de cada rubro; los casos de la grabación
// asociada son los reales del entorno de pruebas.
const industries = {
  ferreterias: {
    slug: 'ferreterias',
    name: 'Ferreterías',
    where: 'en tu ferretería.',
    meta: {
      title: 'YUPI para ferreterías — inventario, ventas y fiados por conversación',
      description: 'Pregunta cuánto queda de clavos, cemento o cinta sin ir al estante. YUPI ayuda a ferreterías de Bolivia a registrar ventas, mercadería y fiados por mensaje o nota de voz.',
    },
    eyebrow: 'Para ferreterías',
    title: ['Cientos de productos.', 'Una sola conversación.'],
    lede: 'En una ferretería casi todo tiene medidas, marcas y presentaciones. YUPI te deja preguntar y anotar como hablas en el mostrador.',
    caseId: 'voz',
    image: 'consola',
    imageAlt: 'Consola del dueño con productos de ferretería como cemento, cinta aislante y clavos',
    scenes: [
      ['«¿Cuántos clavos de dos pulgadas me quedan?»', 'Preguntas por mensaje o por voz y recibes la existencia, sin dejar al cliente que está esperando.'],
      ['Llegó mercadería del proveedor', 'Dictas lo que llegó, YUPI te lo muestra y, cuando confirmas, queda sumado al inventario. Puedes cargar varios productos de una vez.'],
      ['Un cliente de confianza se lleva material fiado', 'Registras el fiado en una frase y, cuando abona, eliges a cuál de sus deudas corresponde.'],
    ],
    points: ['Ventas al contado, mixtas o fiadas', 'Existencias por producto, siempre a mano', 'Aviso cuando no alcanza el stock', 'Reporte de inventario en PDF y de ventas en CSV'],
    faqTitle: 'Antes de empezar',
    note: 'En el piloto armamos juntos tu catálogo: tú nos dices cómo llamas a cada producto en tu ferretería.',
  },
  tiendas: {
    slug: 'tiendas',
    name: 'Tiendas',
    where: 'en tu tienda.',
    meta: {
      title: 'YUPI para tiendas y abarrotes — ventas, fiados y reposición por mensaje',
      description: 'Registra ventas al paso, fiados a tus vecinos y mercadería que llega, hablando o escribiendo. YUPI está pensado para tiendas de barrio y de abarrotes en Bolivia.',
    },
    eyebrow: 'Para tiendas',
    title: ['Vendes al paso.', 'Anotarlo no debería frenarte.'],
    lede: 'En una tienda de barrio todo pasa rápido: una venta, un fiado, un cliente que pregunta. YUPI lo anota mientras tú sigues atendiendo.',
    caseId: 'fiados',
    image: 'chat-fiados',
    imageAlt: 'Chat donde el dueño de una tienda registra un fiado y consulta existencias',
    scenes: [
      ['Una venta al paso', 'Escribes «vendí dos» o lo dictas. YUPI te muestra lo que va a anotar y espera tu confirmación.'],
      ['El fiado del vecino', 'Un fiado queda registrado a su nombre. Cuando abona, YUPI te pregunta a qué deuda corresponde y actualiza el saldo.'],
      ['Reponer a tiempo', 'Preguntas cuánto te queda de un producto antes de que el cliente lo pida y se acabe.'],
    ],
    points: ['Fiados y abonos sin cuaderno', 'Ventas y mercadería por voz o por texto', 'Cifras y reportes que descargas', 'Respuestas a tus clientes con tu catálogo'],
    faqTitle: 'Antes de empezar',
    note: 'Empezamos con tus productos más vendidos y vamos sumando el resto contigo.',
  },
  distribuidores: {
    slug: 'distribuidores',
    name: 'Distribuidores',
    where: 'en tu distribuidora.',
    meta: {
      title: 'YUPI para distribuidores y mayoristas — mercadería, pedidos y cuentas por cobrar',
      description: 'Ordena la mercadería que entra, los pedidos de tus clientes y las cuentas por cobrar con conversaciones. Programa piloto de YUPI para distribuidores en Bolivia.',
    },
    eyebrow: 'Para distribuidores',
    title: ['Mucha mercadería.', 'Muchos clientes. Un solo orden.'],
    lede: 'Quien distribuye mueve volumen: entradas, pedidos, saldos. YUPI ayuda a que cada movimiento quede registrado con una confirmación.',
    caseId: 'principal',
    image: 'chat-voz',
    imageAlt: 'Chat de inventario por voz con confirmaciones de YUPI',
    scenes: [
      ['Entra un camión de mercadería', 'Dictas lo recibido por voz. YUPI lo muestra y, cuando confirmas, suma a tu inventario; puedes cargar varios productos con una sola confirmación.'],
      ['Tus clientes piden por mensaje', 'Los pedidos llegan por conversación y quedan ordenados en lugar de perderse entre mensajes.'],
      ['Quién te debe y cuánto', 'Registras ventas fiadas y abonos, con el saldo actualizado después de cada cobro.'],
    ],
    points: ['Ingreso de mercadería por voz', 'Pedidos de compradores por conversación', 'Cuentas por cobrar con abonos', 'Toma de conversación por una persona cuando hace falta'],
    faqTitle: 'Antes de empezar',
    note: 'Este rubro está en exploración: en el piloto probamos contigo qué flujos necesitas primero.',
  },
  farmacias: {
    slug: 'farmacias',
    name: 'Farmacias',
    where: 'en tu farmacia.',
    meta: {
      title: 'YUPI para farmacias — catálogo, precios y existencias por conversación',
      description: 'Atiende consultas de precio y existencias de tus compradores y lleva el catálogo por presentación. YUPI no da consejos médicos: es para la gestión comercial de tu farmacia.',
    },
    eyebrow: 'Para farmacias',
    title: ['Catálogo claro.', 'Atención comercial ágil.'],
    lede: 'Una farmacia vende presentaciones exactas: la caja, el blíster, la concentración. YUPI te ayuda con el catálogo, los precios y las existencias.',
    caseId: 'farmacia',
    image: 'chat-farmacia',
    imageAlt: 'Chat de una farmacia donde la dueña registra una venta de blísteres con la concentración exacta',
    scenes: [
      ['Venta por presentación', 'Dictas «vendí dos blísteres de ibuprofeno de 400» y YUPI registra la presentación exacta.'],
      ['Cuando algo es ambiguo, pregunta', 'Si falta precisar la concentración, YUPI te lo pregunta en vez de adivinar.'],
      ['Consultas de precio y existencias', 'Tus compradores preguntan por mensaje y reciben el precio y la disponibilidad de tu catálogo.'],
    ],
    points: ['Catálogo y precios por presentación', 'Existencias siempre a mano', 'Atención comercial a compradores', 'Reportes que descargas'],
    faqTitle: 'Un límite claro',
    note: 'YUPI no da consejos médicos ni recomienda medicamentos, y no reemplaza el criterio del farmacéutico. Su uso es comercial: catálogo, precios, existencias y atención al comprador.',
  },
};

export const industryList = Object.values(industries);
export default industries;
