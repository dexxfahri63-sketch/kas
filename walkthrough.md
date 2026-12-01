# Security Summary

**Reviewed Files**: 41
**Issues Resolved**: 9

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Plaintext PIN & Sensitive Log Cache | `src/data/storage.ts`, `src/data/firebaseRepository.ts` | 54, 79, 213 | `adminPin`, `developPin`, and sensitive `securityLogs` (Face ID photos, GPS coordinates, Google email addresses) were written unredacted to browser `localStorage` and persisted in plaintext inside Firebase RTDB. | High | Fixed | Stripped all PINs, PIN hashes, and `securityLogs` from `localStorage` cache (`buildSafePublicCacheSnapshot`), upgraded RTDB PIN storage to salted SHA-256 (`prepareSettingsWithHashedPins`), and masked verified PINs inside `sanitizeSecurityLog`. |
| Unthrottled PIN Brute-Force | `src/utils/securityLogLogic.ts`, `src/components/AdminLoginModal.tsx` | 230, 515 | Attackers could repeatedly test arbitrary 6-digit PINs in the hidden Admin and `/develop` portals with zero cooldown or lockout. | High | Fixed | Added `sessionStorage`-backed progressive brute-force lockout (`MAX_PIN_FAILED_BEFORE_LOCKOUT = 5`, `30s -> 60s -> 120s` exponential backoff) and constant-time SHA-256 hash comparison (`verifyPinAgainstCredential`). |
| CSV Formula Injection | `src/utils/kasLogic.ts` | 421 | Exported student/transaction names or notes starting with `=`, `+`, `-`, `@`, `\t`, or `\r` could trigger formula execution when opened in Excel or Google Sheets. | Medium | Fixed | Hardened `escapeCsvCell` to prefix dangerous leading formula characters on string values with a single quote (`'`) while preserving numeric formatting. |
| Unsafe Image URLs & SVG Upload Risk | `src/utils/imageUpload.ts`, `src/utils/securityLogLogic.ts`, `src/components/admin/AdminSettingsTab.tsx` | 16, 249, 117 | Raw `image/svg+xml` uploads bypassed canvas sanitization and `isSafeImageDataOrUrl` allowed protocol-relative (`//`) or embedded-credential URLs, creating potential script-execution or unsafe image-loading paths. | Medium | Fixed | Blocked SVG uploads (restricted to `PNG`, `JPG`, `WebP` re-encoded via HTML5 `<canvas>` with 10 MB limit), rejected `//`, `http://`, `data:image/svg+xml`, embedded credentials, and whitespace/control chars in `isSafeImageDataOrUrl`, and validated every `<img src>` sink. |
| Instagram External Redirect & Query Injection | `src/utils/kasLogic.ts` | 379 | Unconstrained URL normalization allowed arbitrary non-Instagram hosts, `http://` links, or query/fragment payloads inside student Instagram links. | Medium | Fixed | Added `extractSafeInstagramHandle` to enforce `https://instagram.com/...` / `https://www.instagram.com/...` with strictly validated `[a-zA-Z0-9._]` usernames. |
| Non-Expiring Portal Sessions | `src/App.tsx` | 59 | Admin and `/develop` `sessionStorage` flags stayed valid indefinitely (`'true'`) even across long idle tabs or after the admin changed the PIN. | Medium | Fixed | Replaced boolean flags with `PortalSessionToken` (`{ exp, fp }`) enforcing a 4-hour TTL and automatic session invalidation whenever the server PIN fingerprint (`buildCredentialFingerprint`) changes. |
| Webcam Resource Leak & Cold-Frame Capture Bug | `src/components/AdminLoginModal.tsx` | 141, 328 | Closing the login modal while `getUserMedia` permission was pending left the webcam stream active, and capturing immediately during camera warmup could grab a blank `0x0` frame. | Low | Fixed | Added cancellation session tokens (`cameraSessionTokenRef` + `isOpenRef`) to stop late camera tracks immediately and added `waitForVideoFirstFrame` so capture waits cleanly for a real decoded frame. |
| Stale Error States & Modal Keyboard Traps | `src/components/HeroHeader.tsx`, `src/components/BrandLogos.tsx`, `src/components/WatermarkBackground.tsx`, `src/components/ConfirmDialog.tsx` | 29, 12, 16, 1 | Image fallback error flags persisted after uploading/changing image URLs, `setTimeout` notices could fire after unmount, and `Escape` did not close secondary modals. | Low | Fixed | Reset image failure state when source URLs change, tracked `savedTimerRef` timeouts cleanly across unmounts, and added `Escape` + backdrop dismissal handlers. |
| Direct RTDB Write Access & Client-Side Auth Boundary | `src/firebase.ts`, Firebase Console RTDB Rules | 1 | Client-only Firebase apps ship their project config publicly; without server-side Firebase Realtime Database Rules enforcing Firebase Auth UID/email checks, anyone inspecting network calls could send REST writes directly to `kass-84071-default-rtdb.firebaseio.com`. | High | Needs Follow-Up | Client code now hides secrets from `localStorage`, masks verified PINs, and throttles UI logins, **and** the project owner must apply strict Firebase Realtime Database Rules (restricting `.write` and sensitive `config`/`securityLogs` `.read` to verified Google accounts via `auth != null && auth.token.email == '...'`) inside Firebase Console. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Public Data Cache | `src/data/storage.ts` | `buildSafePublicCacheSnapshot` strips `adminPin`, `developPin`, `adminPinHash`, `developPinHash`, and all `securityLogs` before writing public UI cache to `localStorage`. |
| PIN Hashing & Verification | `src/utils/securityLogLogic.ts` | Uses Web Crypto salted `SHA-256` (`sha256$<salt>$<hex>`) with constant-time byte comparison (`constantTimeEqual`) and backward-compatible migration for legacy plaintext configs on next settings save. |
| Numeric & Date Bounds | `src/utils/kasLogic.ts`, `src/data/firebaseRepository.ts` | Clamps monetary inputs (`0` to `1_000_000_000`), enforces `isValidIsoDateString` (`YYYY-MM-DD`), and bounds all student/transaction/log string lengths before RTDB writes. |
| Spreadsheet Export Safety | `src/utils/kasLogic.ts` | `escapeCsvCell` neutralizes leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters across both student roster and transaction CSV exports. |
| UI Media Rendering | `src/components/HeroHeader.tsx`, `src/components/BrandLogos.tsx`, `src/components/WatermarkBackground.tsx`, `src/components/admin/AdminSecurityTab.tsx` | Every dynamic `<img>` `src` attribute passes `isSafeImageDataOrUrl` before mounting in the DOM. |
| Audit Logging Hygiene | `src/data/firebaseRepository.ts` | `sanitizeSecurityLog` masks valid PIN entries (`•••••• (Terverifikasi)`) so admin login success logs never expose the real PIN in RTDB records. |

---

## PoC Verification

### 1. Plaintext PIN & Sensitive Log Exposure in Browser Cache
#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Data Exposure in `localStorage` and RTDB |
| Impact | High |
| Affected File | `src/data/storage.ts:54`, `src/data/firebaseRepository.ts:79` |
| Test Scenario | Inspect `localStorage.getItem('kaskelas_data_v2')` on public page load and inspect a verified admin login record written to `kaskelas/securityLogs`. |

#### How It Was Fixed
`localKasRepository.save` filters state through `buildSafePublicCacheSnapshot` to wipe credentials and security logs, while `firebaseRepository` hashes PINs (`sha256$<salt>$<hash>`) and scrubs verified PIN strings in `sanitizeSecurityLog`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | RTDB sync triggers `localKasRepository.save(data)` in `src/App.tsx` | Cache write starts |
| 2 | `buildSafePublicCacheSnapshot` (`src/data/storage.ts:54`) clears `adminPin`, `developPin`, `adminPinHash`, `developPinHash`, and replaces `securityLogs` with `[]` | Secrets stripped |
| 3 | Successful admin login logs attempt via `sanitizeSecurityLog` (`src/data/firebaseRepository.ts:79`) | `pinMatched === true` replaces `pinInput` with `'•••••• (Terverifikasi)'` |
| 4 | Browser `localStorage` and RTDB logs are inspected | **Handled Safely** |

#### Conclusion
**Fix Verified** - Neither the admin/developer PIN nor Face ID/GPS login logs appear in `localStorage`, and valid PINs are never saved in plaintext inside audit logs or updated config records.

---

### 2. Unthrottled PIN Guessing & Session Persistence
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Brute-Force Rate Limiting & Non-Expiring Session |
| Impact | High |
| Affected File | `src/utils/securityLogLogic.ts:230`, `src/components/AdminLoginModal.tsx:515`, `src/App.tsx:59` |
| Test Scenario | Submit 5 incorrect 6-digit PINs (`000001`–`000005`) consecutively in the hidden Admin Login modal. |

#### How It Was Fixed
Failed PIN checks increment `PinRateLimitState` in `sessionStorage` and trigger progressive cooldowns (`30s`, doubling up to `900s`) starting on the 5th consecutive wrong attempt, while valid sessions expire after 4 hours or immediately when the PIN credential changes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User submits wrong PIN in `AdminLoginModal` (`src/components/AdminLoginModal.tsx:512`) | `verifyPinAgainstCredential` returns `false` |
| 2 | `recordFailedPinAttempt` (`src/utils/securityLogLogic.ts:230`) increments `failedCount` | On attempt 5, `lockedUntil` is set to `now + 30_000` |
| 3 | Next submit checks `getRemainingLockoutSeconds(rateLimit)` | Blocks verification and renders countdown `Terkunci (30d)` |

#### Conclusion
**Fix Verified** - Rapid automated or manual PIN guessing is halted on the 5th wrong attempt with progressive backoff.

---

### 3. CSV Formula Injection on Exported Names & Notes
#### Summary
| Field | Value |
|---|---|
| Issue Type | Spreadsheet Formula Injection |
| Impact | Medium |
| Affected File | `src/utils/kasLogic.ts:421` |
| Test Scenario | Export CSV containing student name `=HYPERLINK("https://evil.example","Klik")` or transaction note `+CMD|' /C calc'!A0`. |

#### How It Was Fixed
`escapeCsvCell` checks string values after optional trimming and prefixes leading `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `exportStudentsToCsv` / `exportTransactionsToCsv` formats each column via `.map(escapeCsvCell)` (`src/utils/kasLogic.ts:472,491`) | Cell enters sanitizer |
| 2 | `escapeCsvCell` (`src/utils/kasLogic.ts:421`) matches `/^[\t\r ]*[=+\-@\t\r]/` | Prefixes leading `'` |
| 3 | Excel/Sheets opens the exported `.csv` | Treated strictly as plain literal text (**Handled Safely**) |

#### Conclusion
**Fix Verified** - Formula-prefixed cells exported to CSV are neutralized before download.

---

### 4. Unsafe Image Data URI (SVG XSS) & Arbitrary Instagram Redirect
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe File Upload / URL Validation |
| Impact | Medium |
| Affected File | `src/utils/imageUpload.ts:16`, `src/utils/securityLogLogic.ts:249`, `src/utils/kasLogic.ts:379` |
| Test Scenario | Attempt uploading an `image/svg+xml` payload, saving `//evil.com/payload.png` or `http://insecure.example/x.png` in Settings, or saving `https://evil.com/@user?next=phish` as a student's Instagram link. |

#### How It Was Fixed
`resizeImageToDataUrl` restricts uploads to raster `PNG`/`JPG`/`WebP` re-encoded through `<canvas>`, `isSafeImageDataOrUrl` blocks SVG data URIs, `http://`, `//`, credentials-in-URL, and control characters, and `extractSafeInstagramHandle` constrains student links strictly to `https://www.instagram.com/<safe_handle>`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Attacker selects `.svg` file or enters `//evil.com/payload.png` in `AdminSettingsTab` | Hits `resizeImageToDataUrl` (`src/utils/imageUpload.ts:16`) or `isSafeImageDataOrUrl` (`src/components/admin/AdminSettingsTab.tsx:117`) |
| 2 | Validator rejects MIME type / URL scheme | Upload aborted / Save blocked with error notice |
| 3 | Student Instagram field receives `https://evil.com/phish` | `extractSafeInstagramHandle` (`src/utils/kasLogic.ts:379`) returns `""`, blocking external host redirect (**Handled Safely**) |

#### Conclusion
**Fix Verified** - Neither SVG scripts nor non-Instagram redirect hosts can be saved or rendered into DOM sinks.
