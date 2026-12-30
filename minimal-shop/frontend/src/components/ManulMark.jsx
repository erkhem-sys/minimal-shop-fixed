import catHead from '../assets/manuul-cat-head.png'

// Manuul Gear-ийн лого тэмдэг (толботой манул муурны толгой) — админ лого
// оруулаагүй үед болон 404 хуудсанд харагдана. Жинхэнэ логоноос тайрсан,
// ар тал нь тунгалаг PNG.
export default function ManulMark({ className = 'w-9 h-9' }) {
  return <img src={catHead} alt="" aria-hidden="true" className={`${className} object-contain`} />
}
