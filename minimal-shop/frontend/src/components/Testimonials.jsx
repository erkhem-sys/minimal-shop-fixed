import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Quote } from 'lucide-react'
import api from '../utils/api'
import StarRating from './StarRating'
import { resolveImageUrl } from '../utils/image'

// Нүүр хуудсанд — худалдан авагчдын 4-5 одтой, сэтгэгдэл бичсэн сүүлийн
// үнэлгээнүүд. Сэтгэгдэл байхгүй бол хэсэг өөрөө харагдахгүй.
export default function Testimonials() {
  const [reviews, setReviews] = useState([])

  useEffect(() => {
    let active = true
    api
      .get('/reviews/latest', { params: { limit: 6 } })
      .then(({ data }) => {
        if (active) setReviews(data.reviews || [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  if (reviews.length === 0) return null

  return (
    <section className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-16">
      <p className="eyebrow mb-3"><span className="eyebrow-dot" />Сэтгэгдэл</p>
      <h2 className="font-display font-bold text-2xl md:text-3xl mb-8">Хэрэглэгчид юу гэж байна</h2>
      {/* Утсан дээр хажуу тийш гүйлгэдэг, том дэлгэцэнд торон байрлалтай. */}
      <div className="-mx-5 px-5 flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-5 pb-2 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-5 sm:overflow-visible sm:pb-0 [scrollbar-width:none]">
        {reviews.map((r) => (
          <figure key={r.id} className="bg-white border border-rule rounded-xl p-6 flex flex-col shrink-0 w-[82%] snap-start sm:w-auto">
            <Quote size={20} className="text-navy/25 mb-3" aria-hidden="true" />
            <StarRating value={r.rating} size={14} />
            <blockquote className="text-sm leading-relaxed mt-3 flex-1 line-clamp-5">{r.comment}</blockquote>
            {r.images?.length > 0 && (
              <Link to={`/products/${r.product_id}`} className="mt-4 flex gap-2" aria-label="Хэрэглэгчийн зураг">
                {r.images.slice(0, 3).map((src) => (
                  <img
                    key={src}
                    src={resolveImageUrl(src)}
                    alt=""
                    loading="lazy"
                    className="w-16 h-16 rounded-lg object-cover bg-sand border border-rule"
                  />
                ))}
              </Link>
            )}
            <figcaption className="mt-4 pt-4 border-t hairline border-solid text-xs">
              <span className="font-semibold text-ink">{r.customer_name}</span>
              <span className="text-clay"> · </span>
              <Link to={`/products/${r.product_id}`} className="text-clay hover:text-navy">
                {r.product_name}
              </Link>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
