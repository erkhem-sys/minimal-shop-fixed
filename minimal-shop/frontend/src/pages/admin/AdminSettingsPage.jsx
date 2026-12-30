import { useEffect, useState } from 'react'
import { Loader2, Save, Upload, Check, X, ChevronLeft, ChevronRight } from 'lucide-react'
import api from '../../utils/api'
import { resolveImageUrl } from '../../utils/image'
import SignaturePad from '../../components/SignaturePad'
import { loadShop } from '../../hooks/useShop'

const MAX_HERO_IMAGES = 6

const EMPTY_FORM = {
  shopName: '',
  shopPhone: '',
  shopEmail: '',
  shopFacebookUrl: '',
  shopDescription: '',
  logoImage: '',
  heroImage: '',
  heroImages: [],
  heroEyebrow: '',
  heroTitle: '',
  heroSubtitle: '',
  bankName: '',
  bankAccount: '',
  bankAccountHolder: '',
  qrImage: '',
  qrNote: '',
  pickupAddress: '',
  pickupMapUrl: '',
  signatureImage: '',
  messengerUrl: '',
  announcement: '',
  homeDeliveryFee: '',
  freeDeliveryThreshold: '',
}

export default function AdminSettingsPage() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(null)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let active = true
    async function fetchSettings() {
      try {
        const [settingsRes, productsRes] = await Promise.all([api.get('/settings/admin'), api.get('/products')])
        if (!active) return
        const settings = settingsRes.data.settings
        // Хуучнаар ганц heroImage л тохируулсан байсан бол шинэ олон зургийн
        // жагсаалтад шилжүүлж, өмнөх сонголтыг алдахгүй байлгана.
        const heroImages = settings.heroImages?.length
          ? settings.heroImages
          : settings.heroImage
            ? [{ image: settings.heroImage, productId: null }]
            : []
        setForm({ ...EMPTY_FORM, ...settings, heroImages })
        setProducts(productsRes.data.products || [])
      } catch {
        if (active) setError('Тохиргоо уншихад алдаа гарлаа.')
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchSettings()
    return () => {
      active = false
    }
  }, [])

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleImageUpload(field, e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(field)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('image', file)
      const { data } = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      if (field === 'heroImages') {
        setForm((f) => ({
          ...f,
          heroImages: [...f.heroImages, { image: data.url, productId: null }].slice(0, MAX_HERO_IMAGES),
        }))
      } else {
        update(field, data.url)
      }
    } catch {
      setError('Зураг хуулахад алдаа гарлаа.')
    } finally {
      setUploading(null)
    }
  }

  function removeHeroImage(index) {
    setForm((f) => ({ ...f, heroImages: f.heroImages.filter((_, i) => i !== index) }))
  }

  function setHeroImageProduct(index, productId) {
    setForm((f) => {
      const next = [...f.heroImages]
      next[index] = { ...next[index], productId: productId ? Number(productId) : null }
      return { ...f, heroImages: next }
    })
  }

  function setHeroImageLabel(index, label) {
    setForm((f) => {
      const next = [...f.heroImages]
      next[index] = { ...next[index], label }
      return { ...f, heroImages: next }
    })
  }

  function moveHeroImage(index, direction) {
    setForm((f) => {
      const next = [...f.heroImages]
      const target = index + direction
      if (target < 0 || target >= next.length) return f
      ;[next[index], next[target]] = [next[target], next[index]]
      return { ...f, heroImages: next }
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      const { data } = await api.put('/settings', form)
      setForm({ ...EMPTY_FORM, ...data.settings })
      // Header, footer г.м. дэлгүүрийн нэр/утсыг шинэ утгаар дахин уншина.
      loadShop(true)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(err.response?.data?.message || 'Хадгалахад алдаа гарлаа.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-clay">
        <Loader2 size={16} className="animate-spin" /> Уншиж байна...
      </div>
    )
  }

  return (
    <div className="max-w-2xl">
      <h1 className="font-display font-bold text-2xl mb-2">Нүүр хуудас, төлбөрийн тохиргоо</h1>
      <p className="text-sm text-clay mb-8">
        Нүүр хуудасны зураг/текст болон захиалгын үеийн банк/QR мэдээллийг эндээс шууд өөрчилнө.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6 bg-white border border-rule rounded-xl p-6">
        <div>
          <p className="eyebrow mb-1"><span className="eyebrow-dot" />Дэлгүүрийн мэдээлэл</p>
          <p className="text-xs text-clay mb-4">
            Header, footer, "Холбоо барих", падаан болон имэйлүүдэд харагдана.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="shopName" className="text-sm font-medium block mb-1.5">Дэлгүүрийн нэр</label>
              <input
                id="shopName"
                type="text"
                maxLength={60}
                value={form.shopName}
                onChange={(e) => update('shopName', e.target.value)}
                placeholder="Дэлгүүрийн нэр"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="shopPhone" className="text-sm font-medium block mb-1.5">Утас</label>
              <input
                id="shopPhone"
                type="tel"
                maxLength={30}
                value={form.shopPhone}
                onChange={(e) => update('shopPhone', e.target.value)}
                placeholder="99112233"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="shopEmail" className="text-sm font-medium block mb-1.5">Имэйл</label>
              <input
                id="shopEmail"
                type="email"
                maxLength={120}
                value={form.shopEmail}
                onChange={(e) => update('shopEmail', e.target.value)}
                placeholder="shop@gmail.com"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="shopFacebookUrl" className="text-sm font-medium block mb-1.5">Facebook хуудас</label>
              <input
                id="shopFacebookUrl"
                type="url"
                value={form.shopFacebookUrl}
                onChange={(e) => update('shopFacebookUrl', e.target.value)}
                placeholder="https://facebook.com/..."
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="shopDescription" className="text-sm font-medium block mb-1.5">Товч тайлбар</label>
              <textarea
                id="shopDescription"
                rows={2}
                maxLength={300}
                value={form.shopDescription}
                onChange={(e) => update('shopDescription', e.target.value)}
                placeholder="Footer болон 'Бидний тухай' хуудсанд харагдана."
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="border-t hairline border-solid pt-6">
          <label className="text-sm font-medium block mb-1.5">Лого</label>
          <p className="text-xs text-clay mb-3">
            Сайтын header, footer болон admin панелд харагдах лого. Юу ч оруулаагүй бол анхны
            манул тэмдэг хэвээр харагдана.
          </p>
          {form.logoImage && (
            <div className="w-20 h-20 rounded-lg overflow-hidden bg-sand mb-3 border border-rule flex items-center justify-center">
              <img src={resolveImageUrl(form.logoImage)} alt="" className="w-full h-full object-contain" />
            </div>
          )}
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-2 text-sm font-medium border border-rule rounded-full px-4 py-2.5 cursor-pointer hover:border-navy">
              {uploading === 'logoImage' ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              {uploading === 'logoImage' ? 'Хуулж байна...' : form.logoImage ? 'Лого солих' : 'Лого сонгох'}
              <input type="file" accept="image/*" onChange={(e) => handleImageUpload('logoImage', e)} className="hidden" />
            </label>
            {form.logoImage && (
              <button
                type="button"
                onClick={() => update('logoImage', '')}
                className="text-sm font-medium text-rust hover:underline"
              >
                Хасах
              </button>
            )}
          </div>
        </div>

        <div className="border-t hairline border-solid pt-6">
          <label className="text-sm font-medium block mb-1.5">Нүүр хуудасны зураг</label>
          <p className="text-xs text-clay mb-3">
            Нэмсэн зургууд нүүр хуудсан дээр баннер хэлбэрээр (хамтдаа, grid болгож) харагдана.
            Зураг бүрийг тодорхой бараатай холбож болно — хэрэглэгч тэр зураг дээр дарахад шууд
            тухайн бараа руу орно. Эхний зураг хамгийн том харагдана. Том бичиг оруулбал тухайн
            баннер дээр брэнд нэр мэт том, тод үсгээр харагдана (gadget.mn-ийн баннер шиг).
            Дараалал өөрчлөх бол сум ашиглана уу.
          </p>

          {form.heroImages.length === 0 && (
            <p className="text-xs text-clay mb-3">
              Зураг оруулаагүй байна — нүүр хуудсанд эхний барааны зураг харагдана.
            </p>
          )}

          {form.heroImages.length > 0 && (
            <div className="space-y-3 mb-3">
              {form.heroImages.map((slide, index) => (
                <div key={slide.image + index} className="flex items-center gap-3 border border-rule rounded-lg p-2.5">
                  <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-sand shrink-0">
                    <img src={resolveImageUrl(slide.image)} alt="" className="w-full h-full object-cover" />
                  </div>

                  <div className="flex-1 flex flex-col gap-1.5">
                    <input
                      type="text"
                      value={slide.label || ''}
                      onChange={(e) => setHeroImageLabel(index, e.target.value)}
                      placeholder="Том бичиг (заавал биш)"
                      className="input-field text-sm"
                    />
                    <select
                      value={slide.productId || ''}
                      onChange={(e) => setHeroImageProduct(index, e.target.value)}
                      className="input-field text-sm"
                    >
                      <option value="">Бараатай холбохгүй</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveHeroImage(index, -1)}
                      disabled={index === 0}
                      aria-label="Өмнө нь зөөх"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-ink hover:bg-sand disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveHeroImage(index, 1)}
                      disabled={index === form.heroImages.length - 1}
                      aria-label="Дараа нь зөөх"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-ink hover:bg-sand disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <ChevronRight size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeHeroImage(index)}
                      aria-label="Зураг хасах"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-rust hover:bg-rust-light"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {form.heroImages.length < MAX_HERO_IMAGES && (
            <label className="inline-flex items-center gap-2 text-sm font-medium border border-rule rounded-full px-4 py-2.5 cursor-pointer hover:border-navy">
              {uploading === 'heroImages' ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              {uploading === 'heroImages' ? 'Хуулж байна...' : 'Зураг нэмэх'}
              <input type="file" accept="image/*" onChange={(e) => handleImageUpload('heroImages', e)} className="hidden" />
            </label>
          )}
          <p className="text-xs text-clay mt-2">{form.heroImages.length} / {MAX_HERO_IMAGES} зураг</p>
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Тэмдэглэгээ (eyebrow)</label>
          <input
            type="text"
            value={form.heroEyebrow}
            onChange={(e) => update('heroEyebrow', e.target.value)}
            placeholder="ЦАХИМ ДЭЛГҮҮР · УЛААНБААТАР"
            className="input-field"
          />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Гарчиг</label>
          <input
            type="text"
            value={form.heroTitle}
            onChange={(e) => update('heroTitle', e.target.value)}
            placeholder="Зөв хэрэгсэл. Хялбар амьдрал."
            className="input-field"
          />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Тайлбар текст</label>
          <textarea
            rows={3}
            value={form.heroSubtitle}
            onChange={(e) => update('heroSubtitle', e.target.value)}
            className="input-field resize-none"
          />
        </div>

        <div className="border-t hairline border-solid pt-6">
          <p className="eyebrow mb-1"><span className="eyebrow-dot" />Захиалгын төлбөрийн мэдээлэл</p>
          <p className="text-xs text-clay mb-4">Checkout хуудсанд харагдах банкны данс болон QR зураг.</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div>
              <label className="text-sm font-medium block mb-1.5">Банкны нэр</label>
              <input
                type="text"
                value={form.bankName}
                onChange={(e) => update('bankName', e.target.value)}
                placeholder="Хас Банк"
                className="input-field"
              />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Дансны эзэмшигч</label>
              <input
                type="text"
                value={form.bankAccountHolder}
                onChange={(e) => update('bankAccountHolder', e.target.value)}
                placeholder="Данс эзэмшигчийн нэр"
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium block mb-1.5">Дансны дугаар</label>
              <input
                type="text"
                value={form.bankAccount}
                onChange={(e) => update('bankAccount', e.target.value)}
                placeholder="MN00 0000 0000 0000 0000"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium block mb-1.5">QR төлбөрийн зураг</label>
            {form.qrImage && (
              <img
                src={resolveImageUrl(form.qrImage)}
                alt=""
                className="w-32 h-32 rounded-lg object-cover bg-sand mb-3 border border-rule"
              />
            )}
            <div>
              <label className="inline-flex items-center gap-2 text-sm font-medium border border-rule rounded-full px-4 py-2.5 cursor-pointer hover:border-navy">
                {uploading === 'qrImage' ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                {uploading === 'qrImage' ? 'Хуулж байна...' : form.qrImage ? 'Зураг солих' : 'Зураг сонгох'}
                <input type="file" accept="image/*" onChange={(e) => handleImageUpload('qrImage', e)} className="hidden" />
              </label>
            </div>

            <div className="mt-3">
              <label className="text-sm font-medium block mb-1.5">QR зургийн доорх тайлбар</label>
              <input
                type="text"
                value={form.qrNote}
                onChange={(e) => update('qrNote', e.target.value)}
                placeholder="99112233 - Нэр"
                className="input-field max-w-xs"
              />
            </div>
          </div>
        </div>

        <div className="border-t hairline border-solid pt-6">
          <p className="eyebrow mb-1"><span className="eyebrow-dot" />Дээд зурвас</p>
          <p className="text-xs text-clay mb-4">
            Бүх хуудасны хамгийн дээр өнгөт мөрөнд харагдана (жишээ нь "Шинэ жилийн хямдрал −20%"). Хоосон үлдээвэл нуугдана.
          </p>
          <input
            type="text"
            maxLength={120}
            value={form.announcement}
            onChange={(e) => update('announcement', e.target.value)}
            placeholder="Хүргэлт үнэгүй | Хүлээж аваад төлнө"
            className="input-field max-w-md"
          />
        </div>

        <div className="border-t hairline border-solid pt-6">
          <p className="eyebrow mb-1"><span className="eyebrow-dot" />Гэр ахуйн барааны хүргэлт</p>
          <p className="text-xs text-clay mb-4">
            Бусад бараа хүргэлт үнэгүй хэвээр. Сагсанд «Гэр ахуй» ангиллын бараа байгаа бөгөөд барааны дүн босгоос бага бол
            хүргэлтийн төлбөр нэмэгдэнэ. Төлбөрийг 0 болговол энэ дүрэм унтарна.
          </p>
          <div className="grid sm:grid-cols-2 gap-4 max-w-md">
            <div>
              <label htmlFor="homeDeliveryFee" className="block text-xs font-medium mb-1.5">Хүргэлтийн төлбөр (₮)</label>
              <input
                id="homeDeliveryFee"
                type="number"
                min="0"
                step="500"
                value={form.homeDeliveryFee}
                onChange={(e) => update('homeDeliveryFee', e.target.value)}
                placeholder="7000"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="freeDeliveryThreshold" className="block text-xs font-medium mb-1.5">Үнэгүй болох дүн (₮)</label>
              <input
                id="freeDeliveryThreshold"
                type="number"
                min="0"
                step="1000"
                value={form.freeDeliveryThreshold}
                onChange={(e) => update('freeDeliveryThreshold', e.target.value)}
                placeholder="20000"
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="border-t hairline border-solid pt-6">
          <p className="eyebrow mb-1"><span className="eyebrow-dot" />Messenger чат</p>
          <p className="text-xs text-clay mb-4">
            Бөглөвөл сайтын баруун доод буланд Messenger товч гарна. Facebook хуудасныхаа нэрийг m.me/ ард бичнэ.
          </p>
          <input
            type="url"
            value={form.messengerUrl}
            onChange={(e) => update('messengerUrl', e.target.value)}
            placeholder="https://m.me/manuulgear"
            className="input-field max-w-md"
          />
        </div>

        <div className="border-t hairline border-solid pt-6">
          <p className="eyebrow mb-1"><span className="eyebrow-dot" />Очиж авах байршил</p>
          <p className="text-xs text-clay mb-4">
            "Өөрөө очиж авах" сонгосон захиалагчид checkout болон "Холбоо барих" хуудсанд харагдана.
          </p>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium block mb-1.5">Хаяг (текст)</label>
              <input
                type="text"
                value={form.pickupAddress}
                onChange={(e) => update('pickupAddress', e.target.value)}
                placeholder="СБД, 1-р хороо, ... байр"
                className="input-field"
              />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Google Maps холбоос</label>
              <input
                type="url"
                value={form.pickupMapUrl}
                onChange={(e) => update('pickupMapUrl', e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="border-t hairline border-solid pt-6">
          <p className="eyebrow mb-1"><span className="eyebrow-dot" />Гарын үсэг</p>
          <p className="text-xs text-clay mb-4">
            Нэг удаа зурж хадгалбал Зарлагын падаан бүрт "Тушаасан" мөрөнд автоматаар гарч ирнэ.
          </p>

          {form.signatureImage ? (
            <div className="flex items-center gap-3">
              <div className="w-40 h-20 rounded-lg border border-rule bg-white flex items-center justify-center overflow-hidden">
                <img src={resolveImageUrl(form.signatureImage)} alt="" className="max-w-full max-h-full object-contain" />
              </div>
              <button
                type="button"
                onClick={() => update('signatureImage', '')}
                className="text-sm font-medium text-rust hover:underline"
              >
                Дахин зурах
              </button>
            </div>
          ) : (
            <SignaturePad onChange={(dataUrl) => update('signatureImage', dataUrl)} />
          )}
        </div>

        {error && <p className="text-sm text-rust">{error}</p>}

        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? <Loader2 size={15} className="animate-spin" /> : saved ? <Check size={15} /> : <Save size={15} />}
          {saving ? 'Хадгалж байна...' : saved ? 'Хадгалагдлаа' : 'Хадгалах'}
        </button>
      </form>
    </div>
  )
}
