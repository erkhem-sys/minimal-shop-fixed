import { Link, useLocation } from 'react-router-dom'
import { Facebook, MessageCircle, Mail, MapPin, Phone, Truck, Wallet, RotateCcw, ShieldCheck } from 'lucide-react'
import { resolveImageUrl } from '../utils/image'
import ManulMark from './ManulMark'
import { useShop } from '../hooks/useShop'
import { deliveryPromise, deliveryRules } from '../utils/delivery'
import { formatPhone, logoLines, telHref } from '../config/shop'

const PROMISES = [
  { icon: Truck, title: 'Хүргэлт үнэгүй', delivery: true },
  { icon: Wallet, title: 'Хүлээж аваад төлнө', text: 'Урьдчилгаа төлбөргүй' },
  { icon: RotateCcw, title: '7 хоногт буцаалт', text: 'Буцаалтын нөхцөлтэй' },
  { icon: ShieldCheck, title: 'Шалгасан бараа', text: 'Баталгаатай' },
]

const SHOP_LINKS = [
  ['/products', 'Бүх бараа'],
  ['/products?category=content', 'Контент хэрэгсэл'],
  ['/products?category=home', 'Гэр ахуй'],
  ['/bulk', 'Байгууллагад олноор'],
]

const HELP_LINKS = [
  ['/track-order', 'Захиалга хянах'],
  ['/delivery', 'Хүргэлт ба буцаалт'],
  ['/about', 'Бидний тухай'],
  ['/contact', 'Холбоо барих'],
  ['/privacy', 'Нууцлал'],
]

const linkClass = 'hover:text-navy transition-colors'
const contactClass = 'hover:text-navy transition-colors flex items-center gap-2.5'

export default function Footer({ logoImage }) {
  const shop = useShop()
  const [logoTop, logoBottom] = logoLines(shop.shopName)
  // Нүүр хуудас эдгээр амлалтыг дээрээ харуулдаг тул тэнд давтахгүй.
  const showPromises = useLocation().pathname !== '/'
  const messengerHref = shop.messengerUrl || shop.shopFacebookUrl
  return (
    <footer className="border-t hairline border-solid mt-12 md:mt-16">
      {/* Дэлгүүрийн амлалтууд — хуудас бүрийн доор итгэл төрүүлнэ. */}
      {showPromises && <div className="bg-sand border-b hairline border-solid">
        <ul className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {PROMISES.map(({ icon: Icon, title, text, delivery }) => (
            <li key={title} className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-white flex items-center justify-center shrink-0">
                <Icon size={18} className="text-navy" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-tight">{title}</span>
                <span className="block text-xs text-clay mt-0.5">{delivery ? deliveryPromise(deliveryRules(shop)) : text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>}

      <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-12 md:py-14">
        <div className="grid grid-cols-2 md:grid-cols-12 gap-x-6 gap-y-10">
          <div className="col-span-2 md:col-span-5">
            <div className="flex items-center gap-2.5 mb-4">
              {logoImage && shop.shopName !== 'Manuul Gear' ? (
                <img src={resolveImageUrl(logoImage)} alt={shop.shopName} className="w-9 h-9 object-contain" />
              ) : (
                <ManulMark className="w-11 h-11" />
              )}
              <span className="leading-tight">
                <span className="block font-display font-bold text-sm">{logoTop}</span>
                {logoBottom && <span className="block text-[9px] font-medium tracking-widest text-clay">{logoBottom}</span>}
              </span>
            </div>
            <p className="text-sm text-clay max-w-xs leading-relaxed">{shop.shopDescription}</p>
            <div className="mt-5 flex items-center gap-2">
              <a
                href={shop.shopFacebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="w-9 h-9 rounded-full border border-rule flex items-center justify-center hover:border-navy hover:text-navy transition-colors"
              >
                <Facebook size={16} />
              </a>
              <a
                href={messengerHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Messenger"
                className="w-9 h-9 rounded-full border border-rule flex items-center justify-center hover:border-navy hover:text-navy transition-colors"
              >
                <MessageCircle size={16} />
              </a>
            </div>
          </div>

          <div className="md:col-span-2">
            <p className="eyebrow mb-4"><span className="eyebrow-dot" />Дэлгүүр</p>
            <ul className="space-y-2.5 text-sm text-clay">
              {SHOP_LINKS.map(([to, label]) => (
                <li key={to}><Link to={to} className={linkClass}>{label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <p className="eyebrow mb-4"><span className="eyebrow-dot" />Тусламж</p>
            <ul className="space-y-2.5 text-sm text-clay">
              {HELP_LINKS.map(([to, label]) => (
                <li key={to}><Link to={to} className={linkClass}>{label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="col-span-2 md:col-span-3">
            <p className="eyebrow mb-4"><span className="eyebrow-dot" />Холбоо барих</p>
            <ul className="space-y-2.5 text-sm text-clay">
              <li>
                <a href={telHref(shop.shopPhone)} className={contactClass}>
                  <Phone size={16} /> {formatPhone(shop.shopPhone)}
                </a>
              </li>
              <li>
                <a href={`mailto:${shop.shopEmail}`} className={contactClass}>
                  <Mail size={16} /> {shop.shopEmail}
                </a>
              </li>
              <li>
                <a href={messengerHref} target="_blank" rel="noopener noreferrer" className={contactClass}>
                  <MessageCircle size={16} /> Messenger-ээр бичих
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <MapPin size={16} /> Улаанбаатар хот
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t hairline border-solid mt-12 pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-clay">
          <p>
            © {new Date().getFullYear()} {shop.shopName}. Бүх эрх хуулиар хамгаалагдсан.{' '}
            <a
              href="https://web.manuulgear.workers.dev/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-navy whitespace-nowrap"
            >
              Ийм сайт хийлгэх үү?
            </a>
          </p>
          <p className="flex items-center gap-1.5">
            <Truck size={13} /> Бараагаа хүлээж авахдаа төлнө
          </p>
        </div>
      </div>
    </footer>
  )
}
