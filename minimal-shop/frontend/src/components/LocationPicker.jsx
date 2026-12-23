import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, LocateFixed, Loader2, CheckCircle2 } from 'lucide-react'

// Хүргэх цэгийг газрын зураг дээр сонгоно: зургийг чирэхэд голын тэмдэг цэгийг
// заана. Хүргэлтийн компани (Nexpress) координатаар жолооч илгээдэг.
// Leaflet + OpenStreetMap — үнэгүй, түлхүүр шаардлагагүй.

const UB_CENTER = [47.9189, 106.9176]
// Дүүрэг сонгоход газрын зургийг ойролцоо төв рүү нь шилжүүлнэ (зөвхөн эхлэх цэг).
const DISTRICT_CENTERS = {
  'Баянгол': [47.9125, 106.865],
  'Баянзүрх': [47.92, 106.985],
  'Сонгинохайрхан': [47.925, 106.8],
  'Сүхбаатар': [47.928, 106.918],
  'Хан-Уул': [47.875, 106.9],
  'Чингэлтэй': [47.94, 106.905],
  'Налайх': [47.77, 107.255],
  'Багануур': [47.785, 108.37],
  'Багахангай': [47.33, 107.48],
}

const round = (n) => Math.round(n * 1e6) / 1e6

export default function LocationPicker({ value, onChange, district }) {
  const boxRef = useRef(null)
  const mapRef = useRef(null)
  // Программаар шилжүүлсэн зорилтот цэг — тэр хөдөлгөөнийг хэрэглэгчийн сонголтод тооцохгүй.
  const programmatic = useRef(null)
  const onChangeRef = useRef(onChange)
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState('')

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    const map = L.map(boxRef.current, {
      center: value ? [value.lat, value.lng] : UB_CENTER,
      zoom: value ? 17 : 12,
      zoomControl: true,
      attributionControl: true,
    })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map)
    // Хэрэглэгч өөрөө чирсэн үед л цэг сонгосонд тооцно.
    map.on('moveend', () => {
      const c = map.getCenter()
      const target = programmatic.current
      programmatic.current = null
      if (target && Math.abs(target[0] - c.lat) < 1e-5 && Math.abs(target[1] - c.lng) < 1e-5) return
      onChangeRef.current({ lat: round(c.lat), lng: round(c.lng) })
    })
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
    // Газрын зургийг нэг л удаа үүсгэнэ.
  }, [])

  // Дүүрэг солигдоход (цэг сонгоогүй бол) тэр дүүрэг рүү шилжинэ.
  useEffect(() => {
    const map = mapRef.current
    const center = DISTRICT_CENTERS[district]
    if (!map || !center || value) return
    programmatic.current = center
    map.setView(center, 14)
  }, [district])

  const locate = () => {
    if (!navigator.geolocation) {
      setGeoError('Таны төхөөрөмж байршил тодорхойлох боломжгүй байна. Газрын зургаас сонгоно уу.')
      return
    }
    setLocating(true)
    setGeoError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const point = { lat: round(pos.coords.latitude), lng: round(pos.coords.longitude) }
        programmatic.current = [point.lat, point.lng]
        mapRef.current?.setView([point.lat, point.lng], 17)
        onChangeRef.current(point)
      },
      () => {
        setLocating(false)
        setGeoError('Байршил авч чадсангүй. Зөвшөөрөл өгөх эсвэл газрын зургийг чирж сонгоно уу.')
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }

  return (
    <div className="sm:col-span-2">
      <div className="flex items-center justify-between gap-3 mb-2">
        <p className="text-sm font-medium">Хүргэх байршил</p>
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="inline-flex items-center gap-1.5 text-xs font-semibold rounded-full border border-navy text-navy px-3 py-1.5 hover:bg-navy hover:text-white transition-colors disabled:opacity-60"
        >
          {locating ? <Loader2 size={13} className="animate-spin" /> : <LocateFixed size={13} />}
          Миний байршил
        </button>
      </div>
      <div className="relative h-56 rounded-xl overflow-hidden border border-rule isolate">
        <div ref={boxRef} className="absolute inset-0" />
        {/* Голын тэмдэг: үзүүр нь яг төв дээр байрлана */}
        <MapPin
          size={34}
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full z-[500] text-rust fill-rust/25 drop-shadow"
        />
      </div>
      {value ? (
        <p className="mt-1.5 text-xs text-navy inline-flex items-center gap-1">
          <CheckCircle2 size={13} /> Байршил тэмдэглэгдлээ. Зөрүүтэй бол газрын зургийг чирж засна уу.
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-clay">
          Газрын зургийг чирж улаан тэмдгийг гэрийнхээ дээр тааруулна уу. Жолооч яг энэ цэг рүү очно.
        </p>
      )}
      {geoError && <p className="mt-1 text-xs text-rust">{geoError}</p>}
    </div>
  )
}
