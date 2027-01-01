import { ChevronDown } from 'lucide-react'
import { deliveryRules } from '../utils/delivery'
import { formatPrice } from '../utils/format'
import { useShop } from '../hooks/useShop'

// Барааны хуудсан дээрх "Түгээмэл асуулт". Хариулт бүр сайтын бусад хэсэгт
// (checkout, нүүр хуудас) аль хэдийн бичигдсэн нөхцөлтэй таарах ёстой.
// Гэр ахуйн барааны хүргэлтийн төлбөрийн тайлбар (тохиргоонд төлбөр 0 бол хоосон).
function homeFeeNote(rules) {
  if (rules.fee <= 0) return ''
  const free = rules.threshold > 0 ? `, ${formatPrice(rules.threshold)}-өөс дээш бол үнэгүй` : ''
  return ` Гэр ахуйн барааны хүргэлт ${formatPrice(rules.fee)}${free}. Бусад барааных үнэгүй.`
}

const faqItems = (PHONE, rules) => [
  {
    q: 'Хэзээ хүргэгдэх вэ?',
    a: `Улаанбаатар хотод 1–2 хоногт${rules.fee > 0 ? '' : ' үнэгүй'} хүргэнэ.${homeFeeNote(rules)} Хүргэлтийн ажилтан тантай утсаар холбогдож бараагаа хүргэнэ.`,
  },
  {
    q: 'Төлбөрөө яаж төлөх вэ?',
    a: 'Урьдчилж төлөх шаардлагагүй. Бараагаа хүлээж аваад, шалгаад дараа нь төлнө.',
  },
  {
    q: 'Орон нутагт хүргэх үү?',
    a: 'Тийм. Захиалгын хуудаснаас "Орон нутаг (аймаг)"-ийг сонгоорой. Орон нутагт хүргэх нөхцөлийг хүргэлтийн ажилтан утсаар тохирно.',
  },
  {
    q: 'Өөрөө очиж авч болох уу?',
    a: 'Болно. Захиалгын хуудсан дээр "Өөрөө очиж авах"-ыг сонгоорой.',
  },
  {
    q: 'Бараа таалагдаагүй эсвэл гэмтэлтэй байвал?',
    a: `Хүлээн авснаас хойш 7 хоногийн дотор буцаах боломжтой. ${PHONE} дугаарт залгах эсвэл Messenger-ээр бичээрэй.`,
  },
  {
    q: 'Миний утсанд таарах уу?',
    productOnly: true,
    a: 'Барааны тайлбараас шалгаарай. Эргэлзэж байвал утасныхаа загварыг Messenger-ээр бичээд асуугаарай. Бид хариулна.',
  },
  {
    q: 'Захиалгаа өөрчлөх эсвэл цуцлах бол?',
    a: `Хүргэгдэхээс өмнө ${PHONE} дугаарт залгаж хэлээрэй.`,
  },
]

// general: нүүр хуудсанд — тухайн бараатай холбоотой асуултуудыг хасна.
export default function ProductFaq({ className = '', general = false }) {
  const shop = useShop()
  const all = faqItems(shop.shopPhone, deliveryRules(shop))
  const items = general ? all.filter((f) => !f.productOnly) : all
  return (
    <section className={className}>
      <h2 className="font-display font-bold text-xl mb-4">Түгээмэл асуулт</h2>
      <div className="border border-rule rounded-xl divide-y divide-rule">
        {items.map(({ q, a }) => (
          <details key={q} className="group">
            <summary className="flex items-center justify-between gap-3 cursor-pointer list-none px-4 py-3.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown size={16} className="shrink-0 text-clay transition-transform group-open:rotate-180" />
            </summary>
            <p className="px-4 pb-4 -mt-1 text-sm text-clay leading-relaxed">{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
