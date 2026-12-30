# Шинэ дэлгүүр гаргах заавар

Энэ кодоор өөр хүнд онлайн дэлгүүр хийж өгөх үеийн алхамууд. Дарааллаар нь яваад, доорх **шалгах жагсаалтыг** бүгдийг нь чагтлаад дараа нь үйлчлүүлэгчид хүлээлгэж өгнө.

Нэг дэлгүүр гаргахад ойролцоогоор **2–3 цаг** (бараа оруулахгүйгээр).

---

## 0. Үйлчлүүлэгчээс авах зүйлс (эхлээд)

Эдгээрийг авалгүйгээр ажил эхлэхгүй:

- [ ] Дэлгүүрийн нэр, нэг өгүүлбэр тайлбар, уриа (tagline)
- [ ] Утас, имэйл, Facebook хуудасны линк, Messenger линк (`https://m.me/...`)
- [ ] Лого (PNG, ил тод дэвсгэртэй), дөрвөлжин зураг (512×512) — апп-ын дүрс болно
- [ ] Банкны нэр, дансны дугаар, данс эзэмшигчийн нэр
- [ ] Бараа орох ангиллууд (жишээ: "Хувцас", "Гоо сайхан")
- [ ] Домэйн — **үйлчлүүлэгчийн нэр, имэйл дээр** авна (байхгүй бол хамт авна, төлбөрийг тэд). DNS тохируулах эрх авах.
- [ ] Хүргэлтийн үнэ, үнэгүй хүргэлтийн босго
- [ ] Урьдчилгаа 50% орсон эсэх

---

## 1. Код хуулах

Үйлчлүүлэгч бүрт **тусдаа репо** хийнэ (Manuul-ийн репог шууд өөрчлөхгүй).

```bash
git clone https://github.com/<миний-нэр>/minimal-shop-fixed.git shop-<үйлчлүүлэгч>
cd shop-<үйлчлүүлэгч>
rm -rf .git && git init && git add . && git commit -m "Start from template"
```

GitHub дээр шинэ **private** репо үүсгээд push хийнэ.

> ⚠️ `.env` файл репод орохгүй байгааг шалга (`.gitignore`-д байгаа).

---

## 2. Backend + өгөгдлийн сан (Render)

1. Render → **New → Blueprint** → шинэ репог сонгоно. `minimal-shop/backend/render.yaml`-ийг уншаад сервер + Postgres хоёрыг зэрэг үүсгэнэ.
   - Нэрийг `<үйлчлүүлэгч>-backend`, `<үйлчлүүлэгч>-db` болгож өөрчил (Manuul-тай давхцахгүй).
2. **Environment** хэсэгт:

| Хувьсагч | Утга |
|---|---|
| `CORS_ORIGIN` | Frontend-ийн хаяг, жишээ `https://shop.mn,https://www.shop.mn` |
| `FRONTEND_URL` | `https://www.shop.mn` (имэйл доторх линк, feed-д) |
| `PUBLIC_BASE_URL` | Backend-ийн өөрийн хаяг `https://<нэр>-backend.onrender.com` |
| `SHOP_NAME` | Дэлгүүрийн нэр |
| `SHOP_PHONE` | Утас |
| `SHOP_EMAIL` | Имэйл |
| `SHOP_FACEBOOK_URL` | Facebook линк |
| `SHOP_DESCRIPTION` | Нэг өгүүлбэр тайлбар |
| `SEED_ADMIN_EMAIL` | Үйлчлүүлэгчийн админ имэйл |
| `SEED_ADMIN_PASSWORD` | Түр нууц үг (дараа нь солиулна) |
| `RESEND_API_KEY` | (заавал биш) имэйл мэдэгдэлд |
| `NOTIFY_EMAIL` | Шинэ захиалгын мэдэгдэл очих имэйл |
| `META_PIXEL_ID`, `META_CAPI_TOKEN` | Зөвхөн үйлчлүүлэгч өөрийн Pixel-тэй бол |

   `SHOP_*` тавихгүй бол **Manuul-ийн нэр, утас, Facebook** гарна — заавал тавь (эсвэл админаас бөглө).

   - `NEXPRESS_*`, `QPAY_*` — **Manuul-ийнхыг хэзээ ч хуулахгүй**. Үйлчлүүлэгч өөрийн гэрээтэй бол л тавина.
   - `JWT_SECRET`, `BACKUP_SECRET` автоматаар үүснэ.
3. Deploy дууссаны дараа админ үүсгэнэ. Render-ийн үнэгүй план дээр Shell байхгүй тул **өөрийн компьютероос** ажиллуулна:
   - Render → `<нэр>-db` → **Connections → External Database URL**-ийг хуулна.
   ```bash
   cd minimal-shop/backend
   DATABASE_URL="<External URL>" DATABASE_SSL=true \
   SEED_ADMIN_EMAIL="<үйлчлүүлэгчийн имэйл>" SEED_ADMIN_PASSWORD="<түр нууц үг>" \
   SEED_ADMIN_PHONE="<үйлчлүүлэгчийн утас>" \
   node db/seed.js
   ```
   - Жишээ бараа нэмэгдэхгүй (хоосон дэлгүүр). Туршилтад жишээ бараа хэрэгтэй бол `SEED_SAMPLE_PRODUCTS=true` нэмнэ.
4. Шалгах: `https://<нэр>-backend.onrender.com/api/settings/logo` нээхэд `shopName` нь үйлчлүүлэгчийн нэр байх ёстой.

> Render free план 15 минут ашиглагдахгүй бол унтдаг (эхний хандалт ~30 сек). Үйлчлүүлэгч идэвхтэй зарж эхэлбэл Starter ($7/сар) руу шилжүүл.

---

## 3. Frontend (Cloudflare Pages)

> Vercel-ийн үнэгүй (Hobby) план нь **арилжааны** сайтад зөвшөөрөгдөхгүй. Үйлчлүүлэгчийн сайтыг Cloudflare Pages дээр тавина (үнэгүй, арилжаанд болно).

1. Cloudflare → **Workers & Pages → Create → Pages → Connect to Git** → репо.
2. Тохиргоо:
   - Root directory: `minimal-shop/frontend`
   - Build command: `npm run build`
   - Output: `dist`
3. Environment variables:

| Хувьсагч | Утга |
|---|---|
| `VITE_API_URL` | `https://<нэр>-backend.onrender.com/api` |
| `VITE_SHOP_NAME` | Нэр |
| `VITE_SHOP_TAGLINE` | Уриа |
| `VITE_SHOP_PHONE`, `VITE_SHOP_EMAIL`, `VITE_SHOP_FACEBOOK_URL`, `VITE_SHOP_DESCRIPTION` | Backend-тэй ижил |
| `VITE_GA_MEASUREMENT_ID` | (заавал биш) Google Analytics |
| `VITE_FB_PIXEL_ID` | (заавал биш) үйлчлүүлэгчийн Meta Pixel. Тавихгүй бол Pixel ажиллахгүй — Manuul-ийн Pixel руу хэзээ ч илгээхгүй. |
| `VITE_HOME_BRAND` | `off` — header дахь "GEAR | HOME" сонголт болон /manuul-home хуудсыг унтраана (Manuul-ийн дэд брэнд, бусад дэлгүүрт хэрэггүй). |

   `VITE_SHOP_*` нь админ тохиргоо ачаалагдах хүртэлх анхны утга — тавихгүй бол хэдхэн хором "Manuul Gear" харагдана.
4. `frontend/public/_redirects` аль хэдийн байгаа (Cloudflare-д `/products/5` г.м. хаяг шууд нээгдэхэд хэрэгтэй). Юу ч хийх шаардлагагүй.
5. `frontend/api/*` (sitemap, бараа хуваалцах OG зураг) нь Vercel-ийн функц — Cloudflare дээр ажиллахгүй. Эхний ээлжинд алгасаж болно (сайт ажиллана, зөвхөн Facebook-т бараа хуваалцахад ерөнхий зураг гарна).
6. Домэйн: **Custom domains** → домэйнээ нэмээд DNS-ийг Cloudflare-ийн зааврын дагуу тохируулна. Дараа нь Render дээрх `CORS_ORIGIN`, `FRONTEND_URL`-ийг жинхэнэ домэйнээр шинэчил.

---

## 4. Кодонд гараар солих зүйлс

Админ тохиргоогоор солигдохгүй, файл дотор шууд бичигдсэн хэсгүүд:

### 🔴 Заавал (солихгүй бол буруу/аюултай)

> Банкны данс, QR тэмдэглэл, байршлын линк кодонд **хоосон** байгаа — админаас бөглөнө (5-р хэсэг). Meta Pixel нь `VITE_FB_PIXEL_ID`-ээр орно, Manuul-ийн Pixel зөвхөн minimalheregleeshop.com дээр ажилладаг. Нүүрний зураг оруулаагүй бол эхний барааны зураг харагдана.

- [ ] `frontend/index.html` — `<title>`, `apple-mobile-web-app-title`, `canonical`, `og:*`, `twitter:*` (нэр, домэйн)
- [ ] `frontend/public/robots.txt` — Sitemap домэйн
- [ ] `frontend/public/manifest.webmanifest` — `name`, `short_name`, өнгө
- [ ] `frontend/public/offline.html` — гарчиг, alt
- [ ] Дүрсүүд: `frontend/public/icon-*.png`, `favicon`, `og-image.png` (1200×630)
- [ ] **Ангилал** — `frontend/src/data/products.js` (`CATEGORIES`) болон `backend/src/utils/categories.js` (`VALID_CATEGORIES`). Хоёулаа ижил id-тай байх ёстой.

### 🟡 Агуулга (үйлчлүүлэгчид тааруулах)

- [ ] `frontend/src/components/Footer.jsx` — `PROMISES`, `SHOP_LINKS`
- [ ] `frontend/src/pages/HomePage.jsx` — `BENEFITS`, `NewYearBanner` (улирлын баннер), "Хэрхэн захиалах" алхмууд
- [ ] `frontend/src/components/ProductFaq.jsx` — түгээмэл асуулт (хүргэлт, буцаалт)
- [ ] `frontend/src/pages/AboutPage.jsx` — 2-р догол мөр (Manuul-ийн түүх)
- [ ] `frontend/src/components/ManulMark.jsx` — Manuul-ийн лого дүрс. Лого зураг админд оруулбал хэрэглэгдэхгүй.
- [ ] `frontend/src/components/admin/TrafficSources.jsx` — жишээ линк дахь домэйн
- [ ] `frontend/public/sw.js` — дээд мөрийн тайлбар (зөвхөн нэр)
- [ ] `frontend/api/*` — Vercel ашиглах бол `SITE_URL` болон "Manuul Gear" бичвэрүүд

### ⚪ Сонголтоор

- [ ] Footer доорх **"Ийм сайт хийлгэх үү?"** линк — үнэгүй/хямд багцад үлдээнэ (реклам), үйлчлүүлэгч хүсвэл хасна.
- [ ] Өнгө — `frontend/tailwind.config.js`

Үлдсэн "Manuul" бичвэр байгаа эсэхийг шалгах:

```bash
grep -rn "Manuul\|minimalheregleeshop\|MN9600320\|91911642" minimal-shop --include=*.js --include=*.jsx --include=*.html --include=*.json --include=*.txt --include=*.webmanifest | grep -v node_modules
```

Гарах ёстой зүйл: зөвхөн `config/shop.js`, `utils/shopInfo.js` доторх нөөц утгууд (env тавьсан бол хэрэглэгдэхгүй).

---

## 5. Админ дээр тохируулах (үйлчлүүлэгчтэй хамт)

`https://<домэйн>/admin` → seed хийсэн имэйлээр нэвтэрнэ.

1. **Нууц үгээ солих** (эхний алхам)
2. **Тохиргоо → Дэлгүүрийн мэдээлэл** — нэр, утас, имэйл, Facebook, тайлбар
3. **Тохиргоо → Лого**, Messenger линк, мэдэгдлийн мөр (announcement)
4. **Тохиргоо → Төлбөр** — банк, данс, эзэмшигч
5. **Тохиргоо → Гэр ахуйн барааны хүргэлт** — «Гэр ахуй» (`home`) ангиллын бараанд анхдагчаар 7,000₮ хүргэлт, 20,000₮-өөс дээш үнэгүй (бусад бараа үргэлж үнэгүй). Үйлчлүүлэгч бүгдийг үнэгүй хүргэдэг бол төлбөрийг **0** болгоно.
6. **Бараа** — 2–3 бараа хамтдаа нэмж үзүүлээд үлдсэнийг үйлчлүүлэгч өөрөө оруулна

---

## 6. Хүлээлгэж өгөхийн өмнө шалгах

Утсан дээр, incognito цонхоор:

- [ ] Нүүр хуудас — нэр, лого, уриа зөв; "Manuul" хаана ч алга
- [ ] Хуудасны гарчиг (браузерын таб) — үйлчлүүлэгчийн нэр
- [ ] Бараа → сагс → захиалга → баталгаажуулах хуудас дээр **үйлчлүүлэгчийн данс** харагдаж байна
- [ ] Шинэ захиалга админд орж ирж байна; `NOTIFY_EMAIL` рүү имэйл ирж байна
- [ ] `/track-order`, `/contact`, `/about` хуудсууд зөв
- [ ] Footer утас дээр дарахад залгах, Messenger товч зөв хуудас руу
- [ ] Facebook-т линк хуваалцахад зураг, нэр зөв (Facebook Sharing Debugger)
- [ ] Тест захиалгуудаа админаас устгасан

---

## 7. Хүлээлгэж өгөх

- Админ хаяг, нууц үг солих заавар
- Бараа нэмэх, захиалга хүлээн авах 5 минутын видео (утсаар бичээд явуулж болно)
- Сарын төлбөр, төлөх өдөр, юу багтсан (жишээ: сард 1 цаг засвар)
- Домэйн, сервер хэний нэр дээр байгааг тэмдэглэж үлдээ

---

## Тэмдэглэл

- Manuul-д засвар хийвэл (шинэ боломж г.м.) үйлчлүүлэгчийн репо руу автоматаар орохгүй. Хэрэгтэй бол `git remote add template <Manuul репо>` → `git fetch template` → `git cherry-pick <commit>`.
- 5-аас дээш үйлчлүүлэгчтэй болбол нэг серверээр олон дэлгүүр (multi-tenant) рүү шилжих талаар бод.
