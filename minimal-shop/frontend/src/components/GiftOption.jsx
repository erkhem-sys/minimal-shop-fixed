import { Gift } from 'lucide-react'

export const GIFT_MESSAGE_MAX = 200
export const EMPTY_GIFT = { on: false, message: '', senderPhone: '' }

// Захиалгын хуудасны "Бэлэг болгох" сонголт. Хүргэлтийн мэдээлэлд хүлээн
// авагчийнхаа нэр, утсыг бичнэ; илгээгчийн утсаар төлбөрийг тохирно (эс бөгөөс
// жолооч хүлээн авагчаас мөнгө авна).
export default function GiftOption({ value, onChange }) {
  const set = (patch) => onChange({ ...value, ...patch })

  return (
    <section>
      <label
        className={`flex items-start gap-3 border rounded-xl p-4 cursor-pointer transition-colors ${
          value.on ? 'border-navy bg-navy/5' : 'border-rule'
        }`}
      >
        <input
          type="checkbox"
          checked={value.on}
          onChange={(e) => set({ on: e.target.checked })}
          className="accent-navy mt-1"
        />
        <span className="flex-1">
          <span className="text-sm font-medium flex items-center gap-1.5">
            <Gift size={15} className="text-navy" /> Бэлэг болгож илгээх
          </span>
          <span className="block text-xs text-clay mt-0.5">Найз, ойр дотны хүндээ шууд хүргүүлэх, мэндчилгээ бичих</span>
        </span>
      </label>

      {value.on && (
        <div className="mt-3 space-y-3 rounded-xl bg-sand p-4">
          <p className="text-xs text-clay">
            Дээрх хүргэлтийн мэдээлэлд <span className="font-semibold text-ink">бэлэг хүлээн авах хүний</span> нэр, утас, хаягийг бичээрэй.
          </p>
          <div>
            <label className="text-sm font-medium block mb-1.5">Мэндчилгээ</label>
            <textarea
              rows={3}
              maxLength={GIFT_MESSAGE_MAX}
              placeholder="Жишээ нь: Шинэ оны мэнд хүргэе! Амжилт хүсье — Болд"
              value={value.message}
              onChange={(e) => set({ message: e.target.value })}
              className="input-field bg-white"
            />
            <p className="text-[11px] text-clay text-right mt-1">
              {value.message.length}/{GIFT_MESSAGE_MAX}
            </p>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Таны (илгээгчийн) утас</label>
            <input
              type="tel"
              inputMode="tel"
              placeholder="8 оронтой дугаар"
              value={value.senderPhone}
              onChange={(e) => set({ senderPhone: e.target.value })}
              className="input-field bg-white"
            />
            <p className="text-[11px] text-clay mt-1">
              Төлбөрийг тантай тохирно — хүлээн авагчаас мөнгө нэхэхгүй. Хоосон орхивол хүргэлтээр төлнө.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}

// Илгээх утга: бэлэг биш бол хоосон.
export function giftPayload(gift) {
  if (!gift.on) return {}
  return { gift_message: gift.message.trim() || '🎁', gift_sender_phone: gift.senderPhone.trim() }
}
