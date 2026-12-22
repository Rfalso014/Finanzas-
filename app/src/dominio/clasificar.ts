// Palabras que suelen aparecer en los productos. Es una sugerencia: siempre se puede cambiar.
const PISTAS: [string, RegExp][] = [
  ['Alimentación', /arroz|pollo|carne|res\b|leche|pan\b|huevo|queso|aceite|azucar|cafe|agua|jugo|refresco|habichuela|platano|yuca|fruta|verdura|vegetal|pasta|harina|sal\b|salami|jamon|galleta|cereal|yogur|mantequilla|cerveza|pescado|atun/],
  ['Salud', /acetaminofen|ibuprofeno|tableta|capsula|jarabe|vitamina|medic|farmac|alcohol isop|mascarilla|consulta/],
  ['Tecnología', /usb|cable|cargador|audifono|mouse|teclado|bateria|memoria|adaptador|laptop|celular|telefono/],
  ['Transporte', /gasolina|combustible|gasoil|diesel|pasaje|peaje|parqueo|lubricante/],
  ['Servicios', /electricidad|internet|recarga|factura de|mensualidad/],
  ['Vivienda', /detergente|cloro|escoba|jabon de fregar|suavizante|bombillo|desinfectante|papel toalla|alquiler/],
  ['Compras personales', /champu|shampoo|jabon|desodorante|crema|camisa|pantalon|zapato|perfume|pasta dental|afeitar/],
]

export function sugerirCategoria(descripcion: string): string {
  const limpio = descripcion.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  // "pasta dental" debe ganar a "pasta", por eso se revisa primero.
  if (/pasta dental|crema dental/.test(limpio)) return 'Compras personales'
  return PISTAS.find(([, p]) => p.test(limpio))?.[0] ?? 'Otros'
}
