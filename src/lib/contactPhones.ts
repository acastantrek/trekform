// Trekform's phone line per city, shared by the footer and the end of every course article.
export const contactPhones = [
  { city: 'Barcelona', phone: '93 264 05 32' },
  { city: 'Madrid', phone: '91 737 61 66' },
  { city: 'Sevilla', phone: '95 544 15 23' },
  { city: 'Valencia', phone: '96 066 15 25' },
  { city: 'Zaragoza', phone: '87 666 00 75' },
  { city: 'Bilbao', phone: '94 477 06 15', province: 'Vizcaya' },
  { city: 'Vigo', phone: '88 606 00 78', province: 'Pontevedra' },
  { city: 'Gran Canaria', phone: '82 815 00 08', short: 'G.Canaria', province: 'Las Palmas' },
] as const

/** Used when an article's city has no line of its own. */
export const mainPhone = contactPhones[0].phone

export function telHref(phone: string) {
  return `tel:${phone.replace(/\s+/g, '')}`
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
}

/** The line for a province or city ("Zaragoza" → 87 666 00 75, "Vizcaya" → Bilbao's), or the
 *  main Barcelona line when it has none of its own. */
export function phoneForPlace(place: string) {
  const wanted = normalize(place)
  return (
    contactPhones.find(
      (entry) =>
        normalize(entry.city) === wanted ||
        ('province' in entry && normalize(entry.province) === wanted),
    )?.phone ?? mainPhone
  )
}
