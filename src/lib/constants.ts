// Technical (non-money) constants ≥ 1000 live here — the only src/lib file exempt from bcs/no-money-literal.
// Never put approval limits, budget amounts or any other money value in this file (spec P-2).

export const MS_PER_SECOND = 1000
export const MS_PER_MINUTE = 60 * MS_PER_SECOND

/** Outbox rows older than this are re-sent by the outbox-sweeper job (spec §4.3 step 5). */
export const OUTBOX_SWEEP_AFTER_MS = 30 * MS_PER_SECOND

/** Interactive transaction limits for runCommand (Prisma). */
export const COMMAND_TX_MAX_WAIT_MS = 10 * MS_PER_SECOND
export const COMMAND_TX_TIMEOUT_MS = 20 * MS_PER_SECOND
/** SMTP waits, kept well inside COMMAND_TX_TIMEOUT_MS because a PO is e-mailed inside its command (FR-P2P-005) */
export const EMAIL_CONNECT_TIMEOUT_MS = 5 * MS_PER_SECOND
export const EMAIL_SOCKET_TIMEOUT_MS = 10 * MS_PER_SECOND

/** Transaction errors that are safe to retry (spec §4.3 step 6): Prisma write conflict, Postgres
 *  serialization_failure and deadlock_detected. */
export const RETRYABLE_TX_ERROR_CODES: ReadonlySet<string> = new Set(['P2034', '40001', '40P01'])

// ---------- Authentication (FR-AUTH-001..003, NFR-SEC-03..05) ----------
export const MS_PER_HOUR = 60 * MS_PER_MINUTE
export const MS_PER_DAY = 24 * MS_PER_HOUR
export const PASSWORD_MIN_LENGTH = 12
/** Longest password Better Auth takes (src/server/auth/auth.ts); the new-password form says it before sending */
export const PASSWORD_MAX_LENGTH = 128
/** Web session: absolute lifetime 12 h, idle 30 min; LIFF: idle 15 min (FR-AUTH-003 AC1) */
export const SESSION_ABSOLUTE_MS = 12 * MS_PER_HOUR
export const SESSION_IDLE_WEB_MS = 30 * MS_PER_MINUTE
export const SESSION_IDLE_LIFF_MS = 15 * MS_PER_MINUTE
/** Only touch Session.lastActiveAt when it is older than this (limits writes) */
export const SESSION_TOUCH_AFTER_MS = MS_PER_MINUTE
/** Lockout: 5 failed sign-ins within 15 minutes per account or per IP (FR-AUTH-001 AC3, NFR-SEC-05) */
export const LOGIN_FAILURE_LIMIT = 5
export const LOGIN_FAILURE_WINDOW_MS = 15 * MS_PER_MINUTE
/** NFR-SEC-05: API calls per member per window (the ⌘K search, FR-PLT-014 AC5) */
export const API_RATE_LIMIT_PER_WINDOW = 60
export const API_RATE_LIMIT_WINDOW_MS = MS_PER_MINUTE
/** The ⌘K search (FR-PLT-014 AC3): fewest characters that start a search, and results per group (shared by server and screen) */
export const SEARCH_MIN_LENGTH = 2
export const SEARCH_GROUP_LIMIT = 5
/**
 * Better Auth's own lock of the second sign-in step (its two-factor plugin's accountLockout, on by default): this many
 * wrong codes in a row, across sign-ins and backup codes, pause the account's second step for TWO_FACTOR_LOCK_MS — even
 * for the right code. Named here (Better Auth's defaults) so the sign-in pages can say this lock in its own words
 * (src/ui/auth/lock-message.ts), apart from ours above.
 */
export const TWO_FACTOR_LOCK_LIMIT = 10
export const TWO_FACTOR_LOCK_MS = 15 * MS_PER_MINUTE
/** A step-up (the second factor again for one sensitive approval) is good for 5 minutes and one use (NFR-SEC-04) */
export const STEP_UP_TTL_MS = 5 * MS_PER_MINUTE
/** TOTP codes of the step before and after are accepted too, for clocks that drift (RFC 6238 §5.2) */
export const TOTP_ACCEPTED_DRIFT_STEPS = 1
/** Rows one budget import may hold (FR-BUD-001) */
export const BUDGET_IMPORT_MAX_ROWS = 1000
/** Invitation links are single-use and valid for 72 hours (FR-AUTH-001 AC1) */
export const INVITATION_TTL_MS = 72 * MS_PER_HOUR
/** An ActionToken lives 72 hours or until its task closes, whichever comes first (BR-TOK-01) */
export const ACTION_TOKEN_TTL_MS = 72 * MS_PER_HOUR
/** Password reset links */
export const PASSWORD_RESET_TTL_SECONDS = 60 * 60

/** Longest free-text reason accepted by admin commands (stored in Comment) */
export const REASON_MAX_LENGTH = 1000
/** The longest flags key of a payment run a decision may send back (BR-PAY-07: "<code>:<flag>+…;…" of every item) */
export const FLAGS_KEY_MAX_LENGTH = 20_000
/** A share as tenths of a percent: 13 of 17 → 765 → "76.5" (KPI reports, §11.4) */
export const PERCENT_TENTHS_SCALE = 1000n
/** Events on one page of the audit search (FR-VIS-004 AC1) */
export const AUDIT_PAGE_MAX = 100
/** Events one audit export file takes: a wider search is narrowed first (FR-VIS-004 AC2) */
export const AUDIT_EXPORT_MAX_ROWS = 50_000
/** Most invoices one Express file takes when exporting again by hand (BR-EXP-02) */
export const EXPORT_MAX_INVOICES = 5000
/** Longest note to a supplier on a PO (FR-P2P-003 AC2) */
export const PO_NOTE_MAX_LENGTH = 2000
/** Longest payment term a PO takes, in days */
export const PAYMENT_TERM_MAX_DAYS = 3650
/** The language cookie is remembered for a year (FR-PLT-002 AC2) */
export const LOCALE_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60
/** HSTS max-age: two years, the value browsers' preload lists ask for (NFR-SEC-02 · src/lib/security-headers.ts) */
export const HSTS_MAX_AGE_SECONDS = 2 * 365 * 24 * 60 * 60
/** A LINE ID token is a JWT of a few hundred bytes; anything far longer is refused before it is sent to LINE */
export const LIFF_ID_TOKEN_MAX_LENGTH = 8192

// ---------- Upload sizes (FR-PLT-004 AC1, FR-ADM-001 AC3) ----------
export const BYTES_PER_KIB = 1024
export const BYTES_PER_MIB = 1024 * BYTES_PER_KIB
/** Attachments: at most 20 MB (NFR-SEC-08) */
export const MAX_UPLOAD_BYTES = 20 * BYTES_PER_MIB
/** The member import file goes through a server action, and Next.js refuses action bodies above 1 MB; 500 rows of the
 *  template (IMPORT_MAX_ROWS) are far below this. Checked in the browser and again on the server. */
export const MEMBER_IMPORT_MAX_BYTES = 900 * BYTES_PER_KIB
/** Largest DOA YAML file the import reads (FR-DOA-001 AC2); a DOA of any real organization is a few kilobytes */
export const DOA_YAML_MAX_CHARS = 500_000
/** Largest file read out of a PDF (an e-Tax invoice's XML, BR-IVC-05, is tens of kilobytes); a stream that inflates
 *  past this is skipped, so a small hostile PDF cannot fill the server's memory */
export const MAX_EMBEDDED_FILE_BYTES = 5 * BYTES_PER_MIB
/** react-pdf minPresenceAhead (points) larger than any page: the last line row always moves with the totals block */
export const PDF_KEEP_WITH_TOTALS_PT = 2000
/** Longest file name accepted from the browser before it is cleaned (cleanFileName shortens what is stored) */
export const FILE_NAME_INPUT_MAX = 1000
/** Photos are scaled so the long side is at most this many pixels before upload (FR-PLT-004 AC3) */
export const MAX_IMAGE_SIDE_PX = 2000

// ---------- Command pipeline and outbox relay (spec §4.3–4.4, FR-PLT-012, NFR-OBS-02) ----------
/** pg pool size per server process. The pooled DATABASE_URL (Neon, transaction mode) multiplexes these. */
export const DB_POOL_MAX = 10
/** How long a query waits for a free pooled connection before failing */
export const DB_POOL_ACQUIRE_TIMEOUT_MS = 10 * MS_PER_SECOND
/** SET LOCAL lock_timeout of every command transaction: a duplicate delivery or a contended row waits at most this long */
export const COMMAND_LOCK_TIMEOUT_MS = 3 * MS_PER_SECOND
/** SET LOCAL statement_timeout, below COMMAND_TX_TIMEOUT_MS so Postgres stops a stuck statement first */
export const COMMAND_STATEMENT_TIMEOUT_MS = 15 * MS_PER_SECOND
/** lock_not_available, query_canceled and Prisma's "timed out fetching a connection from the pool": the item or the
 *  database is busy. The whole command is retried COMMAND_BUSY_RETRIES times, then answered RATE_LIMITED. Waiting
 *  for a pooled connection (DB_POOL_ACQUIRE_TIMEOUT_MS, or the transaction's maxWait) is matched by message too. */
export const COMMAND_BUSY_ERROR_CODES: ReadonlySet<string> = new Set(['55P03', '57014', 'P2024'])
export const COMMAND_BUSY_RETRIES = 1
/** The post-commit send holds a response at most this long (send + bookkeeping); the sweeper is the backup */
export const OUTBOX_DISPATCH_TIMEOUT_MS = 2 * MS_PER_SECOND
/** ...of which the send itself (one request, never retried on the request path) may take this long */
export const OUTBOX_DISPATCH_SEND_TIMEOUT_MS = 1.5 * MS_PER_SECOND
/** outbox-sweeper: rows claimed per batch, time limit of one send, and time budget of one run (cron every minute).
 *  The Inngest route's maxDuration must cover the budget plus one last send. */
export const OUTBOX_SWEEP_BATCH_SIZE = 100
export const OUTBOX_SWEEP_SEND_TIMEOUT_MS = 10 * MS_PER_SECOND
export const OUTBOX_SWEEP_BUDGET_MS = 40 * MS_PER_SECOND
/** A claimed row is hidden from other sweeper runs this long, so a crashed run's rows come back by themselves */
export const OUTBOX_CLAIM_LEASE_MS = 2 * MS_PER_MINUTE
/** Retry delay after Inngest refused a message: base × 2^attempts, capped at OUTBOX_RETRY_MAX_MS. */
export const OUTBOX_RETRY_BASE_MS = 30 * MS_PER_SECOND
export const OUTBOX_RETRY_MAX_MS = 30 * MS_PER_MINUTE
/** A send that failed without proving the message at fault (Inngest unavailable, no answer, the request path) is due
 *  again after this long and counts no attempt. Under a minute, so the backlog goes out at the first sweep after
 *  Inngest returns (FR-PLT-012 AC3: within 2 minutes); a full minute would race the cron and miss a run. */
export const OUTBOX_UNAVAILABLE_RETRY_MS = 30 * MS_PER_SECOND
/** Refusals of a message (Inngest refused it when sent alone) after which it is dead (deadAt + alert). Only refusals
 *  count (Outbox.attempts); unavailability and sends without an answer never do, so an outage never kills a row. */
export const OUTBOX_MAX_ATTEMPTS = 10
export const OUTBOX_LAST_ERROR_MAX_LENGTH = 500
/** NFR-OBS-02: a sweeper run that could deliver nothing raises an alert once the oldest message it tried has waited
 *  this long (raised again on every such run until the backlog moves) */
export const OUTBOX_STALL_ALERT_AFTER_MS = 10 * MS_PER_MINUTE
/** /api/health: an outbox row waiting longer than this for its first delivery means events are not reaching Inngest
 *  (FR-PLT-012 AC3 expects 2 minutes). Staging adds its slower sweeper's interval (src/lib/job-cadence.ts, ADR-054). */
export const OUTBOX_STALL_HEALTH_MS = 5 * MS_PER_MINUTE

// ---------- LINE rich menus (§9.5, FR-LINE-004) ----------
/** The image of each BCS rich menu, in pixels (§9.5: 2500 × 843, LINE's large compact size); its areas share it out */
export const LINE_RICH_MENU_WIDTH_PX = 2500
export const LINE_RICH_MENU_HEIGHT_PX = 843
/** LINE takes a rich menu image of at most "1 MB", read the strict way: 1,000,000 bytes (the pictures of BCS are < 100 KB) */
export const LINE_RICH_MENU_IMAGE_MAX_BYTES = 1000 * 1000

// ---------- Workspace screens (S16) ----------
/** How long the browser remembers the menu collapsed or expanded (FR-PLT-013 AC2): the sidebar's cookie, 7 days */
export const SIDEBAR_STATE_MAX_AGE_S = (7 * MS_PER_DAY) / MS_PER_SECOND

/** How long a browser or Android may keep /.well-known/assetlinks.json (S17-09, ADR-166) */
export const ASSET_LINKS_MAX_AGE_S = 60 * 60
/** S17-10 (ADR-165): one call to FCM (a push, or the access token) waits this long */
export const PUSH_SEND_TIMEOUT_MS = 10 * MS_PER_SECOND
/** The lifetime of the JWT a service account signs for an FCM access token (Google's maximum: one hour) */
export const FCM_JWT_LIFETIME_S = 60 * 60
/** PUSH_PROVIDER=fake signs with an RSA key made for its process, of this size */
export const THROWAWAY_RSA_BITS = 2 * 1024
/** An FCM access token is used until this many seconds before it ends */
export const PUSH_ACCESS_TOKEN_MARGIN_S = 60
/** BR-AUTH-12: devices in use per member; a sixth makes the one seen longest ago go (REPLACED) */
export const PUSH_DEVICES_PER_MEMBER_MAX = 5
/** The phone answers the app's push registration within this, or the page says it could not register */
export const PUSH_REGISTRATION_TIMEOUT_MS = 15 * MS_PER_SECOND

/** A WebAuthn challenge of a passkey lives as long as a step-up grant (S17-15, BR-AUTH-09) */
export const PASSKEY_CHALLENGE_TTL_MS = 5 * MS_PER_MINUTE
/** How long the browser waits for the fingerprint or face before giving up (WebAuthn timeout) */
export const PASSKEY_CEREMONY_TIMEOUT_MS = MS_PER_MINUTE
/** Adding passkeys: at most this many ceremonies per member in the window (BR-AUTH-10: RATE_LIMITED beyond) */
export const PASSKEY_REGISTRATIONS_MAX = 10
export const PASSKEY_REGISTRATION_WINDOW_MS = 15 * MS_PER_MINUTE
/** Step-up challenges a member may ask for in a minute (each press of the passkey button writes one) */
export const PASSKEY_STEP_UPS_PER_MINUTE = 30
/** base64url of a 1023-byte credential id, the longest WebAuthn allows (the CHECK of MemberPasskey.credentialId) */
export const PASSKEY_CREDENTIAL_ID_MAX = 1366
/** The largest parts of a WebAuthn response taken (base64url): far above what authenticators send */
export const PASSKEY_CLIENT_DATA_MAX = 8 * 1024
export const PASSKEY_ATTESTATION_MAX = 64 * 1024
export const PASSKEY_SIGNATURE_MAX = 2 * 1024

/** How often /go/receive looks at its queue while it is open (S17-13): a retry that is due goes within this */
export const GO_RECEIVE_DRAIN_EVERY_MS = 10 * MS_PER_SECOND
/** The sidebar's cookie: "true" open, "false" collapsed; read by the workspace layout to draw the first page the same way */
export const SIDEBAR_STATE_COOKIE = 'sidebar_state'
/** Below this width (px) the workspace menu opens as a sheet from the left (§9.10 layout sizes) */
export const SIDEBAR_SHEET_BELOW_PX = 1024

/** Below this width the dialog that starts a new request opens as a drawer from the bottom (FR-INT-010 AC1) */
export const NEW_REQUEST_DRAWER_BELOW_PX = 768

/** More request types than this and the dialog that starts a new request offers a keyword search (FR-INT-010 AC3) */
export const NEW_REQUEST_SEARCH_OVER = 6

// ---------- S6 settings (src/lib/org-settings.ts) ----------
/** The longest window or lapse an S6 day setting takes: about ten years */
export const SETTINGS_MAX_DAYS = 3660
/** S7: the longest a portal link, code lock or idle session may be set to, in minutes (one day) */
export const SETTINGS_MAX_MINUTES = 1440
/** One hundred percent in basis points, and the highest budget alert threshold (ten times the current budget) */
export const BP_PER_WHOLE = 10_000
export const BUDGET_ALERT_MAX_BP = 10 * BP_PER_WHOLE
/** BR-BUD-17 default thresholds: 80 % and 100 % of the current budget */
export const BUDGET_ALERT_DEFAULT_BP: readonly number[] = [8 * (BP_PER_WHOLE / 10), BP_PER_WHOLE]
/** Basis points per 100% (700 bp = 7%): AI confidence and credit alert levels are written in bp (S13) */
export const BP_WHOLE = 10_000
/** Basis points in a whole (100 % = 10000 bp): a technical constant, not money */
export const BASIS_POINTS_WHOLE = 10_000

// ---------- S6-07 backtest (BR-WF-13, FR-DOA-103) ----------
/** The documents a backtest routes again: those sent in the last 90 days */
export const BACKTEST_WINDOW_DAYS = 90
/** FR-DOA-103 AC3: past this many documents the backtest runs as a job instead of while the page waits */
export const BACKTEST_SYNC_LIMIT = 500
/** A backtest reads only, up to BACKTEST_SYNC_LIMIT documents, in a transaction that may take longer than a command's */
export const BACKTEST_TX_TIMEOUT_MS = 120 * MS_PER_SECOND
/**
 * A report reads only, over a period of the organization's documents (collectKpis, the workflow reports of S6-20), in a
 * transaction that may take longer than Prisma's default 5 seconds: on the phase-1 workbook the workflow report alone
 * came near it
 */
export const REPORT_TX_TIMEOUT_MS = 60 * MS_PER_SECOND
/** SET LOCAL statement_timeout of a report's transaction, below REPORT_TX_TIMEOUT_MS so Postgres stops a stuck statement first */
export const REPORT_STATEMENT_TIMEOUT_MS = 50 * MS_PER_SECOND

/** S6-21 (BR-UAT-02): a configuration package is a small file — forms, rules and a catalogue; at 3 bytes a Thai character it stays under the 1 MB a server action takes */
export const CONFIG_PACKAGE_MAX_CHARS = 300_000
// S8-09 (ADR-124): a basis point per percent, the longest hold of a retention, and the lift that keeps PO line numbers
// unique while a split moves the lines after it
export const BP_PER_PERCENT = 100
export const RETENTION_HOLD_MAX_DAYS = 3_650
export const LINE_NO_SHIFT = 10_000

// S8-11 (FR-AP-108 AC4): tier-2 invoices the Express file takes, once ready for payment
export const AP_EXPORTABLE_STATUSES = ['READY_FOR_PAYMENT', 'IN_PAYMENT_RUN', 'PAID'] as const

// S17-01 (src/lib/s17-settings.ts): the highest value of the chat settings at 1000 or more. Text and images are the
// CHECKs of the S17 migration (char_length counts code points); a chat window lasts a day at most
export const CHAT_INTAKE_MAX_TEXT_CHARS = 2_000
export const CHAT_INTAKE_MAX_WINDOW_MINUTES = 1_440
export const CHAT_INTAKE_MAX_HOURLY_LIMIT = 1_000
/**
 * How long after a chat draft's last message LIFF says the AI is reading it (FR-LINE-301 AC5): the reading starts once
 * the messages settle (job chat-intake-ai, 20 s) and is tried again a few times; past this it has failed or was skipped
 */
export const CHAT_AI_READING_WINDOW_MS = 5 * MS_PER_MINUTE

/** NEW-126: the longest message a person may send from the helper of an invoice's difference, in characters */
export const EXCEPTION_HELP_MESSAGE_MAX_CHARS = 2_000

/**
 * NEW-124 (ADR-082): the follow-up assistant. A task is nudged by hand at most this many times a day of the
 * organization, whoever sends; and not within this long after its assignee was told of it by the SLA job or reminded from
 * the board, so a person's nudge never lands on top of the system's. A nudge is at most this many characters.
 */
export const FOLLOW_UPS_PER_TASK_PER_DAY = 1
export const FOLLOW_UP_QUIET_MS = 2 * MS_PER_HOUR
export const FOLLOW_UP_MESSAGE_MAX_CHARS = 1_000

/** How many six-digit one-time codes there are (the portal's OTP · BR-PORTAL ข้อ 02) */
export const OTP_CODE_SPACE = 1_000_000

/** The largest file a supplier uploads (BR-PORTAL ข้อ 07: 20 MB) */
export const SUPPLIER_DOC_MAX_BYTES = 20 * 1024 * 1024
/** The longest a supplier document type may last (BR-SDOC ข้อ 01): a hundred years */
export const SUPPLIER_DOC_MAX_VALIDITY_DAYS = 36_500

// ---------- S10 sourcing settings (src/lib/org-settings.ts · docs/sub-specs/S10.md) ----------
/** BR-RFX-01: above this amount with VAT an RFx invites at least three suppliers; the quote threshold of OQ-08 */
export const SOURCING_MIN_INVITES_THRESHOLD_GROSS = '100000.00' // TODO(OQ-08)
/** BR-RFX-11: a bid line priced more than this share away from its reference is flagged (20 %) */
export const SOURCING_PRICE_ANOMALY_BP = 2_000 // TODO(OQ-208)
/** BR-RFX-09: the default weights of a scorecard per kind, criterion code → basis points, Σ = 10000 */
export const SOURCING_DEFAULT_WEIGHTS_BP = {
  RFQ: { PRICE: 7_000, DELIVERY: 2_000, QUALITY: 1_000 },
  RFP: { PRICE: 4_000, TECHNICAL: 4_000, SUPPORT: 2_000 },
} as const // TODO(OQ-206)
/** S10: the longest description of an RFx (characters), and of an amendment's summary or a criterion's guidance */
export const RFX_LONG_TEXT_MAX = 4_000
/** The one currency of an RFx and its bids: baht, never converted (NG-9 · BR-FORM-11 · FR-INT-201 AC4) */
export const RFX_CURRENCY = 'THB'
/** S10-12: the most suppliers and members the setup form of an RFx lists to pick from, and the most catalogue items */
export const SOURCING_CHOICES_MAX = 2_000
export const SOURCING_CATALOG_MAX = 1_000
/** Asia/Bangkok is UTC+7 all year (no daylight saving): the wall time of a datetime-local field */
export const BANGKOK_OFFSET_MS = 7 * MS_PER_HOUR
export const RFX_SUMMARY_MAX = 1_000
/** S10: the longest question of a supplier about an RFx (BR-RFX-04), in characters */
export const RFX_QUESTION_MAX = 2_000
/** S10-07 (BR-RFX-07 · BR-PORTAL-07): the files a supplier attaches to one bid (its quotation, catalogue, an RFI's answer) */
export const BID_FILES_MAX = 10
/** S10-08: the scores one save or send of an evaluator carries at most (bids × quality criteria) */
export const RFX_SCORE_ENTRIES_MAX = 1_000
// S11-04 (BR-RSK-01 · BR-RSK-02): the size of what an administrator types into the risk questionnaire and the tiers —
// limits of input, not thresholds (the thresholds are the organization's RiskTier rows)
/** Characters of a question or of the reason of a change */
export const RISK_TEXT_MAX = 1000
/** Characters of a question's help */
export const RISK_HELP_MAX = 2000
/** Points of one option of a question */
export const RISK_OPTION_POINTS_MAX = 1000
/** The largest lower bound of a tier an administrator may type */
export const RISK_TIER_POINTS_MAX = 1_000_000
/** S11-05 (FR-RSK-204 AC4 · BR-RSK-18): the evidence files of one risk answer */
export const RISK_EVIDENCE_FILES_PER_QUESTION = 5
/** S11-05 (docs/sub-specs/S11.md job risk-assessment-sla): a business day counted as 540 business minutes (08:30–17:30) */
export const BUSINESS_DAY_MINUTES = 540
/** S11-08 (BR-RSK-10): the reason of a risk override — at least this many characters, at most RiskOverride.reason's */
export const RISK_OVERRIDE_REASON_MIN = 20
export const RISK_OVERRIDE_REASON_MAX = 2000
