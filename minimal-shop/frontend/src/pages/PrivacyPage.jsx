import { useShop } from '../hooks/useShop'

// Нууцлалын бодлого — Meta (Messenger апп) шалгалтад нийтэд нээлттэй холбоос шаарддаг.
const SECTIONS = [
  [
    'Ямар мэдээлэл цуглуулдаг вэ',
    [
      'Захиалга өгөхөд: нэр, утасны дугаар, хүргэлтийн хаяг, захиалсан бараа.',
      'Бүртгүүлэхэд: имэйл хаяг болон нууц үг (нууц үгийг шифрлэж хадгална).',
      'Facebook Messenger-ээр бичихэд: таны илгээсэн мессеж болон Facebook-ийн өгдөг нэр.',
      'Сайтад зочлоход: аль хуудсыг үзсэн, хаанаас орж ирсэн зэрэг нэргүй статистик. Зар сурталчилгааны үр дүнг хэмжихийн тулд Meta Pixel ашигладаг.',
    ],
  ],
  [
    'Юунд ашигладаг вэ',
    [
      'Захиалгыг баталгаажуулах, хүргэх, тантай холбогдох.',
      'Messenger дээрх асуултад хариулах. Хариултыг хиймэл оюун ухаант туслах (Anthropic-ийн Claude) бэлтгэдэг бөгөөд шаардлагатай үед манай ажилтан өөрөө хариулна.',
      'Сайт болон үйлчилгээгээ сайжруулах.',
    ],
  ],
  [
    'Хэнтэй хуваалцдаг вэ',
    [
      'Мэдээллийг худалдахгүй. Зөвхөн үйлчилгээ үзүүлэхэд шаардлагатай түншүүдтэй хуваалцана: хүргэлтийн компани (нэр, утас, хаяг), сервер болон өгөгдлийн сангийн үйлчилгээ, имэйл илгээх үйлчилгээ, Messenger-ийн хариулт бэлтгэх AI үйлчилгээ.',
    ],
  ],
  [
    'Хадгалах хугацаа',
    [
      'Захиалгын мэдээллийг нягтлан бодох болон буцаалтын зорилгоор хадгална. Messenger-ийн яриаг үйлчилгээ үзүүлэхэд шаардлагатай хугацаанд хадгална.',
    ],
  ],
]

export default function PrivacyPage() {
  const { shopName, shopPhone, shopEmail } = useShop()
  return (
    <div className="max-w-2xl mx-auto px-5 py-16">
      <p className="eyebrow mb-4"><span className="eyebrow-dot" />Нууцлал</p>
      <h1 className="font-display font-bold text-2xl md:text-3xl mb-6">Нууцлалын бодлого</h1>
      <p className="text-sm md:text-base text-clay leading-relaxed mb-8">
        {shopName} таны хувийн мэдээллийг зөвхөн захиалга, үйлчилгээнд шаардлагатай хэмжээнд ашигладаг.
      </p>
      {SECTIONS.map(([title, items]) => (
        <section key={title} className="mb-8">
          <h2 className="font-display font-bold text-lg mb-3">{title}</h2>
          <ul className="space-y-2">
            {items.map((t) => (
              <li key={t} className="text-sm md:text-base text-clay leading-relaxed">• {t}</li>
            ))}
          </ul>
        </section>
      ))}
      <section id="delete" className="mb-8">
        <h2 className="font-display font-bold text-lg mb-3">Мэдээллээ устгуулах</h2>
        <p className="text-sm md:text-base text-clay leading-relaxed">
          Өөрийн мэдээлэл (Messenger-ийн яриа орно) устгуулах бол {shopPhone} дугаарт залгах, {shopEmail} хаягт
          имэйл бичих, эсвэл Facebook пэйжид "Мэдээллээ устгуулъя" гэж бичээрэй. 7 хоногийн дотор устгаж, хариу
          мэдэгдэнэ.
        </p>
      </section>
      <p className="text-xs text-clay">Сүүлд шинэчилсэн: 2027 оны 1-р сарын 2</p>
    </div>
  )
}
