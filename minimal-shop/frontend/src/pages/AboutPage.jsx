import { useShop } from '../hooks/useShop'

export default function AboutPage() {
  const { shopName, shopDescription } = useShop()
  return (
    <div className="max-w-2xl mx-auto px-5 py-16">
      <p className="eyebrow mb-4"><span className="eyebrow-dot" />Бидний тухай</p>
      <h1 className="font-display font-bold text-2xl md:text-3xl mb-6">{shopName}</h1>
      <p className="text-sm md:text-base text-clay leading-relaxed mb-4">{shopDescription}</p>
      <p className="text-sm md:text-base text-clay leading-relaxed">
        Бид Улаанбаатар хотод үндэслэн ажилладаг бөгөөд хэрэглэгчдийн өдөр тутмын амьдралыг
        хялбарчлах ухаалаг, чанартай бүтээгдэхүүнүүдийг сонгон санал болгодог.
      </p>
    </div>
  )
}
