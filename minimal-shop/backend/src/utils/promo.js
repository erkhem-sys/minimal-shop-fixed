// Промо кодын нийтлэг логик — checkout дээр урьдчилан шалгах (validatePromo) болон
// захиалга үүсгэх (createOrder) хоёулаа яг ижил дүрмээр хямдрал тооцоолно.

export function normalizePromoCode(value) {
  if (typeof value !== 'string') return ''
  return value.trim().toUpperCase().slice(0, 40)
}

export function isValidPromoCodeFormat(code) {
  return /^[A-Z0-9_-]{3,30}$/.test(code)
}

// subtotal нь зөвхөн барааны нийт үнэ (хүргэлтгүй).
// Амжилттай бол { discount }, болохгүй бол { error } буцаана.
export function evaluatePromo(promo, subtotal) {
  if (!promo || !promo.is_active) {
    return { error: 'Промо код буруу эсвэл идэвхгүй байна.' }
  }
  if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
    return { error: 'Промо кодын хугацаа дууссан байна.' }
  }
  if (promo.max_uses !== null && promo.max_uses !== undefined && promo.used_count >= promo.max_uses) {
    return { error: 'Промо кодын ашиглах эрх дууссан байна.' }
  }
  const minOrder = Number(promo.min_order) || 0
  if (subtotal < minOrder) {
    return {
      error: `Энэ код ${minOrder.toLocaleString('mn-MN')}₮-өөс дээш захиалгад хүчинтэй.`,
    }
  }

  const value = Number(promo.discount_value)
  const raw = promo.discount_type === 'percent' ? Math.round((subtotal * value) / 100) : value
  const discount = Math.max(0, Math.min(raw, subtotal))
  return { discount }
}
