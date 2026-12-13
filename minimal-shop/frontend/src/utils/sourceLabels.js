// Зочин/захиалгын эх сурвалжийн түлхүүрийг (facebook, google, direct ...) монгол нэр болгоно.
// "Хаанаас ирсэн" тайлан, захиалгын жагсаалт, Excel экспорт хуваалцан ашиглана.
export const SOURCE_LABELS = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  messenger: 'Messenger',
  google: 'Google',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  twitter: 'X (Twitter)',
  bing: 'Bing',
  direct: 'Шууд орсон',
  unknown: 'Тодорхойгүй',
}

export function sourceLabel(source) {
  if (!source) return ''
  return SOURCE_LABELS[source] || source
}
