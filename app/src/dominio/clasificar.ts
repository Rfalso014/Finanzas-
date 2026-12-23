// Palabras que suelen aparecer en los productos. Es una sugerencia: siempre se puede cambiar.
// El orden importa: "desinfectante limón" es de la casa y "champú de coco" es personal, no comida.
const PISTAS: [string, RegExp][] = [
  ['Vivienda', /detergente|cloro\b|escoba|jabon de (fregar|lavar)|suavizante|bombillo|desinfectante|papel (toalla|higien)|servilleta|lavaplatos|ambientador|esponja|insecticida|limpiador|suape|alquiler/],
  ['Compras personales', /champu|shampoo|acondicionador|jabon|desodorante|perfume|(pasta|crema|cepillo) dental|afeitar|toallas? sanitaria/],
  ['Alimentación', /arroz|pollo|carne|\bres\b|leche|pan\b|huevo|queso|aceite|azucar|cafe|agua|jugo|refresco|habichuela|platano|yuca|fruta|verdura|vegetal|pasta|harina|sal\b|salami|jamon|galleta|cereal|yogur|mantequilla|cerveza|pescado|atun|salsa|sopa|maiz|avena|cebolla|tomate|\bpapas?\b|\bajo\b|limon|naranja|manzana|guineo|aguacate|lechuga|zanahoria|chocolate|helado|pizza|hamburguesa|sandwich|longaniza|chuleta|tocino|\bpavo\b|sazon|margarina|mayonesa|ketchup|\bmalta\b|\bvino\b|espagueti|macarron/],
  ['Salud', /acetaminofen|ibuprofeno|tableta|capsula|jarabe|vitamina|medic|farmac|alcohol isop|mascarilla|consulta/],
  ['Tecnología', /usb|cable|cargador|audifono|mouse|teclado|bateria|memoria|adaptador|laptop|celular|telefono/],
  ['Transporte', /gasolina|combustible|gasoil|diesel|pasaje|peaje|parqueo|lubricante/],
  ['Servicios', /electricidad|internet|recarga|factura de|mensualidad/],
  ['Compras personales', /crema|camisa|pantalon|zapato/],
]

export function sugerirCategoria(descripcion: string): string {
  const limpio = descripcion.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return PISTAS.find(([, p]) => p.test(limpio))?.[0] ?? 'Otros'
}
