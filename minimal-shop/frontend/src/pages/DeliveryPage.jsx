import { Link } from 'react-router-dom'
import { MapPin, PackageCheck, Phone, RotateCcw, Truck, Wallet } from 'lucide-react'
import { useShop } from '../hooks/useShop'
import { deliveryRules } from '../utils/delivery'
import { formatPrice } from '../utils/format'
import { formatPhone, telHref } from '../config/shop'

// Хүргэлт, төлбөр, буцаалтын нөхцөл нэг дор. Агуулга нь ProductFaq болон захиалгын
// хуудсан дээрх нөхцөлтэй таарах ёстой; үнэ, босгыг админы тохиргооноос авна.
export default function DeliveryPage() {
  const shop = useShop()
  const rules = deliveryRules(shop)
  const phone = (
    <a href={telHref(shop.shopPhone)} className="font-semibold text-ink underline underline-offset-4 whitespace-nowrap">
      {formatPhone(shop.shopPhone)}
    </a>
  )

  const sections = [
    {
      icon: Truck,
      title: 'Улаанбаатарт хүргэлт',
      body: (
        <>
          <p>1–2 хоногт хүргэнэ. Хүргэлтийн ажилтан очихоосоо өмнө утсаар холбогдоно.</p>
          <ul className="mt-4 rounded-2xl bg-stone divide-y divide-black/5 px-4 text-ink">
            {rules.fee > 0 && (
              <li className="flex justify-between gap-4 py-3">
                <span>Гэр ахуйн бараа{rules.threshold > 0 && `, ${formatPrice(rules.threshold)}-өөс доош`}</span>
                <b className="price-tag">{formatPrice(rules.fee)}</b>
              </li>
            )}
            {rules.fee > 0 && rules.threshold > 0 && (
              <li className="flex justify-between gap-4 py-3">
                <span>Гэр ахуйн бараа, {formatPrice(rules.threshold)} ба түүнээс дээш</span>
                <b>Үнэгүй</b>
              </li>
            )}
            <li className="flex justify-between gap-4 py-3">
              <span>{rules.fee > 0 ? 'Бусад бүх бараа' : 'Бүх бараа'}</span>
              <b>Үнэгүй</b>
            </li>
          </ul>
        </>
      ),
    },
    {
      icon: MapPin,
      title: 'Орон нутаг ба өөрөө очиж авах',
      body: (
        <p>
          Захиалгын хуудаснаас «Орон нутаг (аймаг)» эсвэл «Өөрөө очиж авах»-ыг сонгоно. Орон нутагт хүргэх нөхцөлийг
          хүргэлтийн ажилтан утсаар тохирно.
        </p>
      ),
    },
    {
      icon: Wallet,
      title: 'Төлбөр',
      body: <p>Урьдчилж төлөх шаардлагагүй. Бараагаа хүлээж аваад, шалгаад дараа нь төлнө.</p>,
    },
    {
      icon: RotateCcw,
      title: 'Буцаалт',
      body: (
        <p>
          Бараа таалагдаагүй эсвэл гэмтэлтэй бол хүлээн авснаас хойш 7 хоногийн дотор буцаах боломжтой. {phone} дугаарт
          залгах эсвэл Messenger-ээр бичээрэй.
        </p>
      ),
    },
    {
      icon: PackageCheck,
      title: 'Захиалгаа өөрчлөх, цуцлах',
      body: (
        <p>
          Хүргэгдэхээс өмнө {phone} дугаарт залгаж хэлээрэй. Захиалга хаана яваагаа{' '}
          <Link to="/track-order" className="font-semibold text-ink underline underline-offset-4">Захиалга хянах</Link> хуудаснаас
          харна.
        </p>
      ),
    },
  ]

  return (
    <div className="max-w-2xl mx-auto px-5 md:px-8 py-6 md:py-12">
      <h1 className="section-title mb-8">Хүргэлт ба буцаалт</h1>
      <div className="space-y-9">
        {sections.map(({ icon: Icon, title, body }) => (
          <section key={title} className="flex gap-4">
            <span className="w-10 h-10 rounded-full bg-sun flex items-center justify-center shrink-0">
              <Icon size={18} />
            </span>
            <div className="flex-1 min-w-0 text-[15px] text-clay leading-relaxed">
              <h2 className="font-display font-bold text-lg text-ink mb-1.5 pt-1.5">{title}</h2>
              {body}
            </div>
          </section>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <a href={telHref(shop.shopPhone)} className="btn-primary">
          <Phone size={15} /> Залгаж асуух
        </a>
        {shop.messengerUrl && (
          <a href={shop.messengerUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
            Messenger-ээр бичих
          </a>
        )}
      </div>
    </div>
  )
}
