---
name: test-web
description: >-
  Starts the PhoneHub Spring Boot backend and React/Vite frontend automatically (without requiring IntelliJ or VS Code), runs live end-to-end browser verification across customer and admin flows, optionally runs automated unit/build checks, reports Pass/Fail results in Vietnamese with any console/network errors, and stops any servers it started. Use when the user asks to test or check the PhoneHub web app (e.g., "test-web", "kiểm tra web", "chạy thử web", "test luồng đơn hàng/voucher/đăng ký").
---

# Test Web (PhoneHub E2E Verification)

Use this runbook to verify the live PhoneHub application (`d:\VS Code\Ecom`) end-to-end without the user needing to manually open IntelliJ or VS Code.

## Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Khách hàng (`ROLE_USER`, GOLD) | `user@phonehub.vn` | `User@123` |
| Nhân viên (`ROLE_STAFF`) | `staff@phonehub.vn` | `Staff@123` |
| Super Admin (`ROLE_SUPER_ADMIN`) | `admin@phonehub.vn` | `Admin@123` |

*(If the user asks to test registration/OTP/forgot-password while `MAIL_ENABLED=false`, use the **Chế độ Dev** OTP banner and **Điền nhanh** button in the UI.)*

## Workflow

### 1. Check Ports & Prerequisites (Windows PowerShell 5.1)

Run one command to check MySQL (`3306`), Backend (`8080`), and Frontend (`5173`):

```powershell
@(3306, 8080, 5173) | ForEach-Object {
  $ok = (Test-NetConnection -ComputerName 127.0.0.1 -Port $_ -WarningAction SilentlyContinue).TcpTestSucceeded
  "$_=$ok"
}
```

- **If `3306=False`:** Stop and tell the user MySQL 8 is not running on `localhost:3306`. Do not attempt to start backend without MySQL.
- **Record which of `8080` and `5173` were already running** so you only kill the daemon tasks you started in step 5.

### 2. Start Missing Servers as Daemons

On Windows, servers must run with `BypassSandbox: true` so the browser subagent can reach `http://localhost:5173` and `http://localhost:8080`. Start only the servers that are not already listening, using `IsDaemon: true` and `WaitMsBeforeAsync: 500`:

- **Backend (if `8080=False`):**
  ```powershell
  Set-Location "d:\VS Code\Ecom\backend"; .\mvnw.cmd spring-boot:run
  ```
- **Frontend (if `5173=False`):**
  ```powershell
  Set-Location "d:\VS Code\Ecom\frontend"; npm run dev
  ```

Wait for startup without using shell `sleep`:
- Use `schedule` (e.g., `DurationSeconds: 20` for Spring Boot / `5` for Vite) or check with `manage_task` (`Action: "status"`) until:
  - Backend log shows `Started PhoneHubApplication` and port `8080` accepts connections.
  - Frontend log shows `Local: http://localhost:5173/` and port `5173` accepts connections.
- If a server exits early with an error, read its log, report the exact failure to the user, and stop any other daemon you started.

### 3. Run Live Browser Checks (`browser` Subagent)

Invoke the `browser` subagent targeting `http://localhost:5173` with clear completion criteria and verbatim demo credentials.

- **If the user named a specific flow** (e.g., *"test-web phần voucher"* or *"kiểm tra quên mật khẩu"*), test that flow thoroughly plus a quick homepage load check.
- **If the user asked for a full web check**, run this smoke checklist:
  1. **Storefront & Navigation:** `/` (Hero, Featured Phones vs Featured Accessories, Header single-line layout, **"Đơn hàng của tôi"** button outside Account dropdown), `/brands`, `/products?category=PHONE`, `/products?category=ACCESSORY`, search suggestions dropdown.
  2. **Compare Pro & Warranty:** `/compare` (verify Phone vs same-function Accessory mode tabs & mismatch guard), `/warranty`.
  3. **Auth & Membership:** Login as `user@phonehub.vn`, verify `/profile` tier & loyalty points. Optionally test `/register` -> `/verify-email` (dev OTP) and `/forgot-password` (dev OTP), plus verify new accounts start as **`Thành viên`** (`MEMBER`), not `Hạng Bạc`.
  4. **Cart, Voucher & Checkout:** Add a phone to `/cart`, go to `/checkout`, test voucher chip & verify a used code shows `(Đã dùng)` / is disabled on second use by the same account, verify `Idempotency-Key` behavior (no duplicate order on double submit).
  5. **Orders & Notifications:** Open `/orders` via Header button, verify timeline, invoice download button, and cancel-reason modal (do **not** leave unintended destructive test mutations on seeded demo data if avoidable).
  6. **Admin Operations Console:** Login as `staff@phonehub.vn` (verify RBAC hides `/admin/products`, `/admin/users`, `/admin/vouchers`, `/admin/activity-logs`) and `admin@phonehub.vn` (verify `/admin` dashboard chart, notification bell incl. pending orders & pending refunds, `/admin/orders` claim/release + strict state machine dropdown + cancel reason/refund modal, `/admin/chat`, `/admin/inventory`, `/admin/operations`).
  7. **Errors & Layout:** Capture console errors, failed network requests (HTTP 4xx/5xx except expected validation checks), and mobile/desktop clipping issues.

### 4. Optional Automated Tests (When Requested or After Fixes)

Run only if the user asks for full regression / code-level checks:

- Backend compile (sandboxed): `Set-Location "d:\VS Code\Ecom\backend"; .\mvnw.cmd test-compile -o`
- Backend unit tests (`BypassSandbox: true` for Mockito on Windows): `Set-Location "d:\VS Code\Ecom\backend"; .\mvnw.cmd test -o`
- Frontend tests & build (sandboxed): `Set-Location "d:\VS Code\Ecom\frontend"; npm test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm run build`

### 5. Cleanup & Report

1. Unless the user explicitly asked to keep the servers running, call `manage_task` with `Action: "kill"` **only** for the Backend/Frontend daemon tasks launched in step 2.
2. Reply concisely in **Vietnamese** with:
   - A summary **Pass / Fail** table for each checked flow.
   - Any Console/Network/API errors found and exact steps to reproduce.
   - Verified screenshots/evidence only if listed in `BROWSER_HOST_FACTS`.
   - Whether servers were stopped cleanly or left running per user request.
