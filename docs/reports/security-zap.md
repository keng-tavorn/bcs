# ผลตรวจ header cookie และ OWASP ZAP baseline (NEW-141 · NFR-SEC-02 NFR-SEC-06)

แผนทดสอบความปลอดภัยช่วง 2 (§16.9) · ช่วง 1 อยู่ใน `security-scan.md`

## สิ่งที่เพิ่มในรอบนี้ (2026-12-14)

ก่อนรอบนี้เว็บไม่ส่ง security header ใดเลย นอกจาก HSTS ที่ Vercel ใส่เองบน staging (`max-age=63072000` ไม่มี `includeSubDomains`) · ไม่มี CSP

| header | ที่มา | ค่า |
| --- | --- | --- |
| `Content-Security-Policy` ของทุกหน้า | `src/proxy.ts` (nonce ใหม่ 16 ไบต์ทุกคำขอ) · ค่าจาก `src/lib/security-headers.ts` | `script-src 'self' 'nonce-…' 'strict-dynamic'` (ไม่มี `unsafe-inline` และ `unsafe-eval` นอก `next dev`) · `object-src 'none'` · `base-uri 'self'` · `form-action 'self'` · `frame-ancestors 'none'` · `connect-src` `img-src` `frame-src` อนุญาตเฉพาะ origin ของ presigned URL ของ storage (และ `blob:` ใน `img-src` `connect-src` สำหรับรูปที่หน้าอ่านจากเครื่องก่อนส่ง) · `upgrade-insecure-requests` เมื่อ `APP_URL` เป็น https |
| โดเมน LINE | เฉพาะหน้า `/liff` และใต้ `/liff/` | script `https://static.line-scdn.net` · connect `api.line.me` `access.line.me` `liff.line.me` `liffsdk.line-scdn.net` `liff-subwindow.line.me` · frame `liff-subwindow.line.me` (ที่ LIFF SDK 2.31 เรียกจริง) · หน้า Workspace และพอร์ทัลไม่มีโดเมน LINE |
| CSP ของหน้า offline | `src/app/offline/route.ts` | `default-src 'none'` อนุญาตเฉพาะ style ของหน้าเองและ handler ปุ่มลองใหม่ตัวเดียวด้วย hash |
| `Strict-Transport-Security` | `next.config.ts` ทุก path | `max-age=63072000; includeSubDomains` เมื่อ `APP_URL` เป็น https (บนเครื่อง http ไม่ส่ง) |
| `X-Content-Type-Options` `X-Frame-Options` `Referrer-Policy` `Permissions-Policy` `Cross-Origin-Opener-Policy` | `next.config.ts` ทุก path | `nosniff` · `DENY` · `strict-origin-when-cross-origin` · กล้องเฉพาะเว็บเอง ไม่ให้ไมโครโฟน ตำแหน่ง การจ่ายเงิน USB · `same-origin` |

หน้าทั้งหมดเป็น dynamic อยู่แล้ว (ตรวจจาก `next build`: static มีแค่ `/sw.js` และไฟล์ไอคอน) จึงใช้ nonce ได้โดยไม่เปลี่ยนการ render

### Cookie

| cookie | HttpOnly | Secure บน https | SameSite | หมายเหตุ |
| --- | --- | --- | --- | --- |
| session ของ Better Auth (Workspace และ LIFF) `__Secure-bcs.*` | ใช่ | ใช่ (`authCookieOptions`) | Lax | เดิมถูกแล้ว · แยกค่าออกมาเพื่อเทสต์ผ่าน Better Auth เอง |
| พอร์ทัล `bcs_portal` `bcs_portal_otp` | ใช่ | ใช่ | Lax | path `/portal/<org>` (BR-PORTAL-03) · เดิมถูกแล้ว |
| พอร์ทัล `bcs_portal_csrf` | ไม่ (ตั้งใจ: หน้าอ่าน token ส่งกลับใน header) | ใช่ | Lax | token ผูก session และตรวจ Origin ด้วย (NFR-SEC-06) |
| ภาษา `NEXT_LOCALE` | **แก้: ใช่** | **แก้: ใช่** | Lax | เดิมไม่มี Secure และ HttpOnly · ใช้ `localeCookieOptions()` ที่เดียวทั้ง Workspace และพอร์ทัล |
| `sidebar_state` | ไม่ได้ (สคริปต์ของหน้าเขียนเอง) | **แก้: ใช่** | **แก้: Lax ทั้งสองจุด** | ค่าเปิดปิดแถบเมนู ไม่ใช่ข้อมูลลับ (`preferenceCookie`) |

เทสต์: `tests/security/headers.test.ts` และ `tests/security/cookies.test.ts` (แท็ก `[NFR-SEC-02]` `[NFR-SEC-06]` · อยู่ใน project `unit` ของ Vitest)

## ตรวจบนเครื่อง (production build · 2026-12-14)

`next build` แล้ว `next start` ที่ 3000 · ตรวจ header ด้วย `curl -I` ทุกประเภทหน้า: `/login` `/liff` `/liff/tasks` `/portal/simec/login` ได้ CSP พร้อม nonce ที่ต่างกันทุกคำขอ · `/offline` ได้ CSP ของตัวเอง · `/sw.js` `/api/health` ได้ header คงที่และไม่มี CSP (ไม่ใช่หน้า) · Chromium (Playwright) เปิดทั้ง 4 หน้าแล้วไม่มี CSP violation และลงทะเบียน service worker ได้

e2e ที่เกี่ยวกับ CSP (ฉาก demo 9 ฉาก · อัปโหลดไฟล์ · PDF · AI เอกสาร · ผังอำนาจ · PWA · รับของใน LIFF และแอป): 84/85 ผ่านรอบแรก · ข้อที่ล้มคือเทสต์รับของใน LIFF อ่านรูปตัวอย่างแบบ `blob:` ด้วย `fetch` → เพิ่ม `blob:` ใน `connect-src` แล้วรันซ้ำผ่าน

### ZAP baseline บนเครื่อง (2026-12-15)

`zaproxy/zap-stable:2.17.0` · `zap-baseline.py` (spider 1 นาที · passive เท่านั้น · ไม่มี active scan) กับ production build ที่ `next start` พอร์ต 3000 · สแกน 3 จุดเริ่ม: `/login` `/liff` `/portal/simec/login` · spider เจอ 39–42 URL ต่อรอบ

```powershell
$env:NEXT_DIST_DIR='.next-zap'; pnpm build; pnpm exec next start -p 3000
docker run --rm -v "E:/BCS/scratch/zap:/zap/wrk:rw" zaproxy/zap-stable:2.17.0 zap-baseline.py -t http://host.docker.internal:3000/login -m 1 -J local-login.json -r local-login.html -I
```

ผล: **FAIL 0 · high 0** · ทั้ง 3 รอบได้ผลชุดเดียวกัน (PASS 61 กฎ · WARN 7 ชนิด)

| ZAP | ระดับ | ผล | การจัดการ |
| --- | --- | --- | --- |
| 10055 CSP: `style-src 'unsafe-inline'` | medium | ทุกหน้า | **ยกเว้น** (ตารางข้อยกเว้นด้านล่าง) |
| 10202 Absence of Anti-CSRF Tokens | medium (ความมั่นใจต่ำ) | ฟอร์ม `/login` `/forgot-password` | **ยกเว้น** · ฟอร์มไม่ได้ส่งตรง: `onSubmit` เรียก Better Auth ด้วย `fetch` แบบ JSON · ทดสอบกับเว็บที่รันอยู่: เข้าระบบจาก Origin อื่นได้ 403 · คำขอแบบฟอร์มที่ไม่มี Origin ได้ 403 · ขอรีเซ็ตรหัสผ่านจาก Origin อื่นที่มี cookie ได้ 403 · `redirectTo` ไปเว็บอื่นได้ 403 · ขอรีเซ็ตจาก Origin อื่นแบบไม่มี cookie ได้ 200 ซึ่งไม่ใช่ CSRF (ไม่มี session ให้ยืม ผู้โจมตียิงตรงได้อยู่แล้ว) และมีการจำกัดจำนวนครั้ง (ได้ 429 หลังยิงซ้ำ) · พอร์ทัลใช้ token CSRF ผูก session ของตัวเอง · เทสต์ถาวร `[NFR-SEC-06] Better Auth refuses requests from another site` ใน `tests/integration/auth.test.ts` (Better Auth ปิดการตรวจ Origin เองเมื่อรันใต้ Vitest จึงตั้ง `disableOriginCheck: false` ใน `src/server/auth/auth.ts` ให้เทสต์ตรวจแบบเดียวกับ server · ค่าจริงไม่เปลี่ยน) |
| 10044 Big Redirect | low | `/` ส่งไป `/login` พร้อม body ของหน้า | ยอมรับ · body คือหน้าเข้าระบบที่เปิดได้อยู่แล้ว ไม่มีข้อมูลลับ |
| 90004 COEP และ CORP ไม่มี | low | หน้าและไฟล์ static | ยอมรับ · COEP `require-corp` จะบล็อกรูปจาก presigned URL ของ storage และ SDK ของ LINE · ไม่มีข้อมูลข้ามโดเมนที่ต้องกัน |
| 10111 10109 10049 | informational | หน้าเข้าระบบ · เว็บแบบ SPA · cache | ไม่ต้องจัดการ |

ไฟล์ผล (`local-*.json` และ `.html`) อยู่ใน `scratch/zap/` ซึ่งไม่เข้า git

## staging

ก่อนรอบนี้ (2026-12-14 ตรวจด้วย `curl -I` ที่ `/login` `/liff` `/portal/simec/login` `/api/health`): มีแค่ HSTS ของ Vercel · ไม่มี CSP `X-Frame-Options` `X-Content-Type-Options` · header ใหม่จะขึ้นเมื่อ CI deploy commit ของรอบนี้

### นโยบายผู้ให้บริการ (อ่าน 2026-12-14)

- Vercel: ไม่มีหน้านโยบายทดสอบเจาะสำหรับลูกค้า (หน้า `docs/security/penetration-testing` ไม่มี) · Acceptable Use Policy ข้อ 2 ห้ามสร้างภาระเกินควรต่อระบบ ห้ามหลบ rate limit หรือระบบป้องกัน และห้ามทำลายความปลอดภัยของระบบ Vercel · ไม่ต้องขออนุญาตก่อน แต่ไม่มีข้อความอนุญาตการสแกนโดยตรง → สแกนได้เฉพาะแบบไม่โจมตี (baseline: spider สั้นและ passive check) ไม่ยิงโหลด ไม่ใช้ active scan และถ้าโดน Firewall หรือ challenge ของ Vercel ให้หยุด ไม่หลบ
- Neon: ไม่มีนโยบายสำหรับลูกค้าเช่นกัน · ห้าม DoS และห้ามเกิน rate limit ของ API · เราไม่สแกน Neon โดยตรง สแกนแต่เว็บ · baseline ทำแต่ GET และเว็บไม่มี GET ที่เปลี่ยนสถานะ (§17.3) จึงไม่เขียนข้อมูล

### ZAP baseline บน staging (2026-12-15 · โค้ดเก่า a1f9371c)

deploy ของ f9f20f15 ล้ม: Vercel แผน Hobby รับได้ไม่เกิน 12 Serverless Function ต่อ deployment และ `src/proxy.ts` เป็นตัวที่ 13 (CI run 49218609548 · ขั้น verify และ security-scan ผ่าน) · staging จึงยังรัน a1f9371c ที่ไม่มี header ของรอบนี้ · `/api/health` ตอบ `degraded` (`database` และ `inngest` เป็น `fail`) · งานต่อคือ NEW-145 (อัปเกรด Pro แล้วสแกนซ้ำ) และ NEW-146 (health)

สแกนครั้งเดียวที่ `/login` (spider 1 นาที · passive · คำขอราว 40 ครั้ง ไม่โดน Firewall ของ Vercel):

```powershell
docker run --rm -v "E:/BCS/scratch/zap:/zap/wrk:rw" zaproxy/zap-stable:2.17.0 zap-baseline.py -t https://www.budgetcontrolsystem.com/login -m 1 -J staging-login.json -r staging-login.html -I
```

ผล: **FAIL 0 · high 0** · PASS 55 · WARN 13 ชนิด

| ZAP | ระดับ | การจัดการ |
| --- | --- | --- |
| 10038 CSP Header Not Set | medium | **แก้แล้วใน f9f20f15** (รอ deploy · บนเครื่องข้อนี้หายไป) |
| 10020 Missing Anti-clickjacking Header | medium | **แก้แล้วใน f9f20f15** (`X-Frame-Options: DENY` และ `frame-ancestors 'none'`) |
| 10098 Cross-Domain Misconfiguration (`Access-Control-Allow-Origin: *`) | medium | **ยกเว้น** · มีเฉพาะไฟล์ฟอนต์ใต้ `/_next/static/immutable/` ที่ CDN ของ Vercel ส่งเอง · เป็นไฟล์สาธารณะ ไม่มี cookie หรือข้อมูลของผู้ใช้ · หน้าและ `/api` ไม่มี header นี้ |
| 10202 Absence of Anti-CSRF Tokens | medium | **ยกเว้น** เหตุผลเดียวกับบนเครื่อง |
| 10021 10063 90004 (COOP) | low | **แก้แล้วใน f9f20f15** (`nosniff` · `Permissions-Policy` · COOP) |
| 10044 · 90004 (COEP CORP) | low | ยอมรับ เหตุผลเดียวกับบนเครื่อง |
| 10015 10050 10049 10109 10111 | informational | ไม่ต้องจัดการ |

## ข้อยกเว้น (ระดับ medium ขึ้นไปที่ไม่แก้)

| ผล | ระดับใน ZAP | เหตุผลที่ยอมรับ |
| --- | --- | --- |
| CSP: `style-src 'unsafe-inline'` | medium | React และคอมโพเนนต์ของ shadcn/ui เขียน `style` attribute ซึ่ง nonce ใช้ไม่ได้ · ความเสี่ยงคือแทรก CSS ซึ่งรันสคริปต์ไม่ได้เพราะ `script-src` ใช้ nonce · หน้าที่แสดงข้อความของผู้ใช้ escape ผ่าน React ทุกจุด |
| CSP ของหน้า offline: `'unsafe-hashes'` | informational | อนุญาตเฉพาะ handler `location.reload()` ตัวเดียวด้วย hash · หน้านี้ไม่โหลดอะไรจากภายนอก |
| `bcs_portal_csrf` ไม่มี HttpOnly | low | ตั้งใจให้หน้าอ่าน token ส่งกลับ (double submit ผูก session) |
| `sidebar_state` ไม่มี HttpOnly | low | สคริปต์ของหน้าเขียนเอง ไม่ใช่ข้อมูลลับ |
| `Access-Control-Allow-Origin: *` ของฟอนต์ใต้ `/_next/static` (staging) | medium | CDN ของ Vercel ส่งเองกับไฟล์ static สาธารณะ ไม่มีข้อมูลของผู้ใช้ |
| Absence of Anti-CSRF Tokens (`/login` `/forgot-password`) | medium | ฟอร์มส่งผ่าน `fetch` ไป Better Auth ซึ่งปฏิเสธ Origin อื่นเมื่อมี cookie (ทดสอบแล้ว 403) |
