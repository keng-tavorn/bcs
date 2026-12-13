# ผลสแกนความปลอดภัยใน CI (NEW-140 · NFR-SEC-10)

งาน `security-scan` ใน `.github/workflows/ci.yml` รันทุก pull request และทุก push เข้า main คู่กับ `verify` · staging deploy ได้เมื่อผ่านทั้งสองงาน · ทั้งสามเครื่องมือเป็นเครื่องมือของ CI (รันจาก image ที่ตรึงเวอร์ชัน) ไม่ใช่ dependency ของแอป

| ด่าน | คำสั่ง | ล้มเมื่อ | ยกเว้นที่ไหน |
| --- | --- | --- | --- |
| dependency | `pnpm audit --audit-level=high` | มี advisory ระดับ high หรือ critical ที่ไม่อยู่ในรายการยกเว้น | `auditConfig.ignoreGhsas` ใน `pnpm-workspace.yaml` (ทุกรายการมีเหตุผลกำกับ) |
| secret | gitleaks v8.30.1 ทั้งประวัติ git (`--redact`) | พบ secret ในทุก commit | `.gitleaksignore` ทีละ fingerprint · ห้ามยกเว้นทั้งโฟลเดอร์ (`.gitleaks.toml`) |
| โค้ด | Semgrep OSS 1.188.0 ชุด `p/typescript` และ `p/owasp-top-ten` (`--error`) | พบผลใดก็ได้ | `// nosemgrep: <rule>` พร้อมเหตุผลบรรทัดบน · ไฟล์ที่ไม่สแกนอยู่ใน `.semgrepignore` |

กำหนดแก้ตาม NFR-SEC-10: critical ภายใน 72 ชั่วโมง · ระดับอื่นภายใน 14 วัน · รายการที่ยกเว้นทบทวนใหม่ทุก 14 วันหรือเมื่อแพ็กเกจต้นทางออกเวอร์ชันที่รับการแก้ได้

ยืนยันว่าด่านล้มได้จริง (2026-12-13 บนเครื่อง): `pnpm audit --audit-level=moderate` ก่อนยกเว้นให้ exit 1 · gitleaks เมื่อเอา `.gitleaksignore` ออกให้ exit 1 (พบ 25) · Semgrep กับไฟล์ที่ลบ `nosemgrep` ออกให้ exit 1

## รอบแรก 2026-12-13

ผลก่อนแก้: dependency 62 advisory (critical 5 · high 18 · moderate 34 · low 5) · gitleaks 30 · Semgrep 12 · หลังแก้ทั้งสามด่านผ่าน

### Dependency ระดับ critical และ high

| advisory | แพ็กเกจ (มาจาก) | ระดับ | สถานะ |
| --- | --- | --- | --- |
| GHSA-2464-fhr4-w9xw · GHSA-673q-mjm6-r5xr · GHSA-p3m5-59mp-jv5r | next 16.3.8 | critical · critical · high | แก้: next และ eslint-config-next 16.4.6 |
| GHSA-ghv9-86vm-4v8m · GHSA-w3gc-668g-rf8f · GHSA-m6qr-m48x-3xhh | cross-spawn 7.0.x (prisma eslint shadcn inngest) | critical · high · high | แก้: override ^7.1.1 |
| GHSA-p8wg-vrv2-v86f · GHSA-8r5x-fm3f-whwj | handlebars (eslint-plugin-boundaries) | critical | แก้: override ^4.7.10 |
| GHSA-27r3-jxmh-p828 | body-parser 2.x (inngest shadcn) | high | แก้: override ^2.4.0 |
| GHSA-7589-6fvf-x4pw | effect 3.20.0 (@prisma/config @hookform/resolvers) | high | แก้: override ^3.22.1 |
| GHSA-8r9p-f939-6h3c · GHSA-q3jh-wrc6-jgq8 · GHSA-mrwp-f3q8-3g9p | follow-redirects (@line/liff) | high | แก้: override ^1.16.2 |
| GHSA-3f6p-5ww8-9rcr | mysql2 3.15.3 (prisma) | high | แก้: override ^3.22.0 |
| GHSA-3f7j-7jwc-fxfj | systeminformation (inngest shadcn) | high | แก้: override ^5.33.16 |
| GHSA-2m5v-pch6-74hx · GHSA-4w7w-5xrc-9h26 · GHSA-qrxm-fqhp-jwvm · GHSA-xjj6-f33q-929c | undici 7.x (ai sdk shadcn) | high | แก้: override ^7.30.1 |
| GHSA-587h-7wmj-h5pm | vite 8.3.2 | high | แก้: vite ^8.3.3 |
| GHSA-mrhx-c7xc-m3w5 | zod 4.6.5 | high | แก้: zod ^4.6.7 |
| GHSA-ggr8-5vv4-36mx | deepmerge-ts 7.1.5 (@prisma/config) | high | ยกเว้น: @prisma/config 7.10.0 ตรึง 7.1.5 และการแก้อยู่ใน major 8 · ใช้รวมค่าของ `prisma.config.ts` ของเราเองตอนรันคำสั่ง prisma เท่านั้น ไม่เคยรับข้อมูลจากคำขอ · ทบทวนเมื่ออัปเดต Prisma |
| GHSA-2756-j7rr-9464 | unzipper 0.10 (exceljs) | high | ยกเว้น: exceljs 4.4.0 ใช้ unzipper เฉพาะตัวอ่านแบบ stream (`WorkbookReader`) ซึ่ง BCS ไม่เรียก และ Zip Slip อยู่ใน `Extract` (แตกไฟล์ลงดิสก์) ซึ่งไม่มีใครเรียก · การแก้อยู่ใน 0.12 ที่ exceljs ไม่รับ · ทบทวนเมื่อ exceljs ออกเวอร์ชันใหม่ |

override ทุกตัวอยู่ใน `pnpm-workspace.yaml` และจำกัดเฉพาะช่วงเวอร์ชันที่มีช่องโหว่ (ไม่ข้าม major)

### Dependency ระดับ moderate และ low

| advisory | แพ็กเกจ (มาจาก) | ระดับ | สถานะ |
| --- | --- | --- | --- |
| GHSA-6hxq-p678-4hr2 | @simplewebauthn/server 13.3.1 (passkey · ตรง) | low | แก้: 13.3.3 |
| GHSA-8c8m-p3m8-cjg8 · GHSA-m943-m63m-w62w · GHSA-85x2-q946-cp5h | nodemailer 10.0.13 (ตรง) | moderate | แก้: ^10.1.4 (ติดตั้ง 10.6.6) |
| GHSA-w74x-v6f9-j3xg · GHSA-wjr9-j795-jxcr · GHSA-xhq7-xmqj-769h · GHSA-333x-w4r6-6crp | fast-uri 3.1.8 | moderate · low | แก้: override ^3.1.9 |
| GHSA-6pq8-jhm2-2vcw | qs 6.16.0 | moderate | แก้: override ^6.16.1 |
| GHSA-4m76-xfj5-7975 · GHSA-h7mg-cq63-vhpq · GHSA-46wx-v44x-9hh2 · GHSA-4h7h-rv7c-7m2v · GHSA-3gg2-335m-rxc6 | hono 4.13.13 (inngest shadcn) | moderate · low | แก้: override ^4.13.16 |
| GHSA-jpvv-r467-5p4w · GHSA-qv5m-9pm6-hqp3 | @hono/node-server 2.1.3 (shadcn) | moderate | แก้: override ^2.1.6 |
| GHSA-rxp7-6hxx-x8q5 | ip-address 10.7.3 (shadcn) | moderate | แก้: override ^10.7.4 |
| GHSA-w5hq-g745-h8pq | uuid 8.3.2 (exceljs) | moderate | ยกเว้น: ช่องโหว่อยู่ใน v3 v5 v6 เมื่อผู้เรียกส่ง buffer มา · exceljs เรียกแค่ `v4()` · การแก้อยู่ใน major 11 · ทบทวน 2026-12-27 |
| GHSA-g3hv-75wg-m249 · GHSA-c859-jr93-m5j4 | minimatch 9 และ 10 (eslint shadcn CLI) | moderate | ยกเว้น: ใช้ตอนพัฒนาและใน CI กับ glob ของเราเอง ไม่อยู่ในแอปที่ deploy · การแก้อยู่ใน major 11 · ทบทวน 2026-12-27 |
| GHSA-3g3m-2fjr-6pw4 · GHSA-c6wh-w8c3-cv3g | glob 7 และ 10 (exceljs · OpenTelemetry ของ inngest) | moderate | ยกเว้น: pattern คงที่ของแพ็กเกจเอง ไม่มี AbortSignal และไม่มี ignore แบบ absolute ที่มาจากผู้ใช้ · การแก้อยู่ใน major 14 · ทบทวน 2026-12-27 |

### Secret (gitleaks)

| ผล | สถานะ |
| --- | --- |
| 5 รายการใน `scripts/migrations.lock.json` | ไม่ใช่ secret: sha256 ของ migration ที่ apply แล้ว · ยกเว้นทั้งไฟล์ใน `.gitleaks.toml` (ไฟล์เดียวที่ยกเว้นทั้งไฟล์) |
| 1 รายการในรายงานนี้เอง (commit `2f1b1f53` ยกค่าปลอมของเทสต์มาเป็นตัวอย่าง พบใน CI รอบแรก) | ไม่ใช่ secret: ยกเว้นด้วย fingerprint และเอาตัวอย่างออกจากรายงานแล้ว · รายงานนี้ห้ามยกค่าจากเทสต์มาอีก |
| 25 รายการใน `tests/` (เช่น channel secret ที่เป็นเลขฐานสิบหกเรียงกัน และ signing key ของ Inngest ที่เป็นคำปลอม) | ไม่ใช่ secret: ค่าปลอมที่เทสต์ใช้ตรวจลายเซ็น การเข้ารหัส และการซ่อนข้อมูลใน log · ยกเว้นทีละ fingerprint ใน `.gitleaksignore` · เทสต์ใหม่ที่ใส่ค่าปลอมแบบนี้ต้องเพิ่ม fingerprint เอง |

นอกจาก 30 รายการนี้ gitleaks ไม่พบอะไรในประวัติ git (953 commit ที่ไม่ใช่ merge) และ `.env` ไม่เคยถูก commit

### โค้ด (Semgrep)

| ผล | สถานะ |
| --- | --- |
| `github-actions-mutable-action-tag` 11 จุดใน `ci.yml` | แก้: ตรึง action ทุกตัวด้วย commit SHA (รวม `bcs-go-apk.yml` อีก 6 จุด) · กัน action ที่ถูกแก้แท็กย้อนหลังมารันใน CI |
| `raw-html-format` ที่ `scripts/ai-docs-risk.ts` | ยกเว้น (ผลบวกลวง): ทุกค่าผ่าน `esc()` และข้อมูลมาจาก YAML สังเคราะห์ของเราเอง ไม่ใช่โค้ดของแอป |

ไฟล์ที่ไม่สแกน (`.semgrepignore`): `tests/` (ตั้งใจใส่ค่าปลอมและอินพุตอันตราย) `docs/` `assets/` `mobile/` `patches/` โค้ดที่ generate และไฟล์ build · ไฟล์ YAML ของ seed 2 ไฟล์ Semgrep อ่านไม่ออก (เป็นคำเตือน ไม่ใช่ผล)

## วิธีจัดการผลรอบถัดไป

1. CI แดงที่งาน `security-scan`: เปิด log ดูว่าด่านไหน
2. dependency: อัปเดตแพ็กเกจตรง หรือเพิ่ม override ใน `pnpm-workspace.yaml` จำกัดช่วงที่มีช่องโหว่ · แก้ไม่ได้ให้เพิ่ม GHSA ใน `ignoreGhsas` พร้อมเหตุผล และเพิ่มแถวในรายงานนี้
3. secret จริง: เพิกถอนและสร้าง key ใหม่ทันที (การลบออกจาก git ไม่พอ) · ค่าปลอมในเทสต์: เพิ่ม fingerprint ใน `.gitleaksignore`
4. Semgrep: แก้โค้ด หรือใส่ `nosemgrep` พร้อมเหตุผลเมื่อเป็นผลบวกลวง
5. รันบนเครื่องแบบเดียวกับ CI: `pnpm audit --audit-level=high` · gitleaks และ Semgrep ผ่าน `docker run` ตามคำสั่งใน `ci.yml` (บน Windows Semgrep อ่านโฟลเดอร์ที่ mount ช้ามาก ให้ส่งไฟล์เข้า container ด้วย `git ls-files | tar` แทน)
