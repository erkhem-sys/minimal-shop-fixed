// Database schema үүсгэх script.
// Ажиллуулах: npm run migrate

import pool from '../src/config/db.js'
import { resizeThumbImage, THUMB_VERSION } from '../src/utils/imageResize.js'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'customer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  image TEXT NOT NULL DEFAULT '',
  images TEXT[] DEFAULT '{}',
  video TEXT DEFAULT '',
  category VARCHAR(60) NOT NULL DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  created_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(30) NOT NULL,
  customer_address TEXT NOT NULL,
  customer_district VARCHAR(100) NOT NULL,
  delivery_method VARCHAR(30) NOT NULL DEFAULT 'standard',
  payment_method VARCHAR(30) NOT NULL DEFAULT 'bank_transfer',
  total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  key VARCHAR(60) PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(200) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0)
);

CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  customer_name VARCHAR(120) NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews(product_id);

-- "CREATE TABLE IF NOT EXISTS" дээрх products хүснэгт нь энэ багана нэмэгдэхээс
-- өмнө үүссэн байж болзошгүй тул (жишээ нь энэ сан анх migrate хийгдсэн үед) шинэ
-- баганыг тусад нь ALTER-аар нэмнэ — ингэснээр хуучин суулгацууд дээр ч ажиллана.
ALTER TABLE products ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}';
ALTER TABLE products ADD COLUMN IF NOT EXISTS video TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_email VARCHAR(160) DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS is_paid BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS stock_restored BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_expires_at TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_thumb TEXT NOT NULL DEFAULT '';

-- Хямдрал: compare_at_price нь хямдралаас өмнөх (зураастай харагдах) үнэ.
-- NULL бол хямдралгүй. Худалдах үнэ нь үргэлж price багана хэвээр.
ALTER TABLE products ADD COLUMN IF NOT EXISTS compare_at_price NUMERIC(12,2);

-- Промо код
CREATE TABLE IF NOT EXISTS promo_codes (
  id SERIAL PRIMARY KEY,
  code VARCHAR(40) UNIQUE NOT NULL,
  discount_type VARCHAR(10) NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value NUMERIC(12,2) NOT NULL CHECK (discount_value > 0),
  min_order NUMERIC(12,2) NOT NULL DEFAULT 0,
  max_uses INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_code VARCHAR(40) NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount NUMERIC(12,2) NOT NULL DEFAULT 0;

-- Зочин хаанаас ирсэн (Facebook, Google, шууд г.м.) — admin-ы "Хаанаас ирсэн" тайланд.
CREATE TABLE IF NOT EXISTS visits (
  id SERIAL PRIMARY KEY,
  visitor_id VARCHAR(40) NOT NULL DEFAULT '',
  source VARCHAR(40) NOT NULL DEFAULT 'direct',
  medium VARCHAR(40) NOT NULL DEFAULT '',
  campaign VARCHAR(100) NOT NULL DEFAULT '',
  referrer_host VARCHAR(120) NOT NULL DEFAULT '',
  landing_path VARCHAR(200) NOT NULL DEFAULT '',
  device VARCHAR(10) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS visits_created_at_idx ON visits (created_at);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS source VARCHAR(40) NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS campaign VARCHAR(100) NOT NULL DEFAULT '';

-- "Бараа ирэхэд мэдэгдэх" — дууссан бараан дээр үлдээсэн утас/имэйл.
CREATE TABLE IF NOT EXISTS stock_alerts (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(160) NOT NULL DEFAULT '',
  name VARCHAR(120) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  emailed_at TIMESTAMPTZ,
  notified_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS stock_alerts_pending_idx ON stock_alerts (product_id) WHERE notified_at IS NULL;

-- Combo: хоёр бараа хамт авбал тогтмол дүнгээр хямдарна (product_a_id < product_b_id).
CREATE TABLE IF NOT EXISTS combos (
  id SERIAL PRIMARY KEY,
  product_a_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  product_b_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  discount INTEGER NOT NULL CHECK (discount > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_a_id, product_b_id)
);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS combo_discount INTEGER NOT NULL DEFAULT 0;

-- Тоо ширхгийн урамшуулал: [{ "qty": 2, "price": 110000 }, ...] — price нь тэр тооны НИЙТ үнэ.
ALTER TABLE products ADD COLUMN IF NOT EXISTS quantity_tiers JSONB NOT NULL DEFAULT '[]';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS qty_discount INTEGER NOT NULL DEFAULT 0;
-- Гэр ахуйн барааны хүргэлтийн төлбөр (total-д аль хэдийн орсон; бусад захиалгад 0).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12,2) NOT NULL DEFAULT 0;

-- Funnel: бараа үзсэн / сагсанд нэмсэн / захиалга эхлүүлсэн — admin-ы
-- "Хаана хүмүүс гарч байна" тайланд. Захиалгад зочны ID-г хадгалж холбоно.
CREATE TABLE IF NOT EXISTS funnel_events (
  id BIGSERIAL PRIMARY KEY,
  visitor_id VARCHAR(40) NOT NULL DEFAULT '',
  event VARCHAR(20) NOT NULL,
  product_id INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS funnel_events_created_idx ON funnel_events (created_at, event);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS visitor_id VARCHAR(40) NOT NULL DEFAULT '';

-- Сэтгэгдэлд хавсаргасан зураг (data URI массив, дээд тал нь 3).
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS images JSONB NOT NULL DEFAULT '[]';

-- Дутуу орхисон захиалга: утсаа бичсэн боловч захиалга дуусгаагүй (30 хоног хадгална).
CREATE TABLE IF NOT EXISTS abandoned_checkouts (
  id SERIAL PRIMARY KEY,
  visitor_id VARCHAR(40) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  name VARCHAR(120) NOT NULL DEFAULT '',
  items JSONB NOT NULL DEFAULT '[]',
  total INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  contacted_at TIMESTAMPTZ,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS abandoned_open_idx ON abandoned_checkouts (visitor_id) WHERE order_id IS NULL;
-- Admin-д имэйлээр мэдэгдсэн цаг (нэг мөрийг нэг л удаа мэдэгдэнэ).
ALTER TABLE abandoned_checkouts ADD COLUMN IF NOT EXISTS notified_at TIMESTAMPTZ;

-- Хүргэх цэгийн координат (захиалгын хуудасны газрын зургаас), хүргэлтийн компанид илгээхэд.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_lat DOUBLE PRECISION;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_lng DOUBLE PRECISION;

-- Nexpress хүргэлт: тэдний захиалгын дугаар, төлөв, төлбөр, баталгааны зураг.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS nexpress_order_id INTEGER;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS nexpress_order_no TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS nexpress_status TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS nexpress_fee INTEGER;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS nexpress_image TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS nexpress_status_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS orders_nexpress_order_id_idx ON orders (nexpress_order_id) WHERE nexpress_order_id IS NOT NULL;

-- Бэлгийн мэндчилгээ — хоосон бол бэлэг биш. Дэлгүүр картад бичиж хавсаргана.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_message TEXT NOT NULL DEFAULT '';
-- Бэлгийг өөр хүнд хүргүүлэхэд илгээгчийн утас — төлбөрийг хүлээн авагчаас биш илгээгчтэй тохирно.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_sender_phone VARCHAR(30) NOT NULL DEFAULT '';

-- Байгууллагын (олноор) захиалгын хүсэлт — admin залгаж үнэ тохирно.
CREATE TABLE IF NOT EXISTS bulk_inquiries (
  id SERIAL PRIMARY KEY,
  company VARCHAR(160) NOT NULL DEFAULT '',
  name VARCHAR(120) NOT NULL DEFAULT '',
  phone VARCHAR(30) NOT NULL,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(200) NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  contacted_at TIMESTAMPTZ
);

-- Ашгийн тооцоо: барааны анх авсан үнэ (зөвхөн админд харагдана) болон
-- захиалга өгөх үеийн өртөг (хожим өртөг өөрчлөгдсөн ч өмнөх ашиг хэвээр).
ALTER TABLE products ADD COLUMN IF NOT EXISTS cost_price NUMERIC(12,2);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(12,2);

-- Сайтаас гадуур (Messenger, биечлэн г.м.) зарсныг админ гараар бүртгэнэ —
-- ашгийн тайланд захиалгатай хамт тооцогдоно.
CREATE TABLE IF NOT EXISTS manual_sales (
  id SERIAL PRIMARY KEY,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(200) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  unit_cost NUMERIC(12,2),
  sold_at DATE NOT NULL,
  note VARCHAR(200) NOT NULL DEFAULT '',
  stock_deducted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS manual_sales_sold_at_idx ON manual_sales (sold_at);

-- Messenger AI туслах: яриа (role: user | assistant | admin) болон
-- bot түр зогссон (эзэн өөрөө хариулж байгаа) хүмүүс.
CREATE TABLE IF NOT EXISTS messenger_messages (
  id SERIAL PRIMARY KEY,
  psid VARCHAR(64) NOT NULL,
  role VARCHAR(16) NOT NULL,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS messenger_messages_psid_idx ON messenger_messages (psid, id);
CREATE TABLE IF NOT EXISTS messenger_threads (
  psid VARCHAR(64) PRIMARY KEY,
  paused_until TIMESTAMPTZ,
  pause_reason VARCHAR(32) NOT NULL DEFAULT ''
);
`

// Thumb-ийн хэмжээ/чанар өөрчлөгдсөн бол (THUMB_VERSION) одоо байгаа бүх барааны
// thumb-ийг үндсэн зургаас нь нэг удаа шинээр үүсгэнэ. Хувилбарыг settings-д
// тэмдэглэдэг тул дараагийн эхлэлүүдэд дахин ажиллахгүй.
async function regenerateThumbsIfOutdated() {
  const current = await pool.query("SELECT value FROM settings WHERE key = 'thumbVersion'")
  if (Number(current.rows[0]?.value) >= THUMB_VERSION) return

  const { rows } = await pool.query("SELECT id, image FROM products WHERE image LIKE 'data:image/%'")
  for (const product of rows) {
    try {
      const thumb = await resizeThumbImage(product.image)
      await pool.query('UPDATE products SET image_thumb = $1 WHERE id = $2', [thumb, product.id])
    } catch (err) {
      console.error(`Thumb үүсгэхэд алдаа (#${product.id}):`, err.message)
    }
  }
  await pool.query(
    `INSERT INTO settings (key, value) VALUES ('thumbVersion', $1)
     ON CONFLICT (key) DO UPDATE SET value = $1`,
    [String(THUMB_VERSION)]
  )
  console.log(`✅ ${rows.length} барааны thumb шинэчлэгдлээ (хувилбар ${THUMB_VERSION}).`)
}

async function migrate() {
  try {
    await pool.query(SCHEMA)
    console.log('✅ Database schema амжилттай үүсгэгдлээ.')
    await regenerateThumbsIfOutdated()
  } catch (err) {
    console.error('❌ Migration алдаа:', err)
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

migrate()
