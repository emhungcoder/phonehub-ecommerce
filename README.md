# PhoneHub — Full-Stack Mobile & Accessories E-Commerce Platform

A production-oriented full-stack e-commerce platform for smartphones and accessories built with **Java 17 / Spring Boot 3**, **React 18 / Vite / Tailwind CSS**, **MySQL 8**, and **STOMP/SockJS WebSockets**.

Designed with clean layered architecture (`Controller -> Service -> Repository -> Entity/DTO`), 2-tier Admin RBAC (`SUPER_ADMIN` & `STAFF`), concurrency-safe stock control, dynamic media uploads, real-time customer support with order notifications, and one-command Docker deployment.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client ["React 18 SPA (Vite + Tailwind + Recharts)"]
        SF["Storefront (Lazy-loaded Routes)"]
        AD["Admin Operations Console (RBAC)"]
        WS_C["STOMP/SockJS Client (JWT Auth)"]
    end

    subgraph Proxy ["Nginx Reverse Proxy (Docker)"]
        NG["SPA Static + /api + /uploads + /ws"]
    end

    subgraph Backend ["Spring Boot 3.3.5 (Java 17)"]
        SEC["Spring Security + JWT Filter + STOMP ChannelInterceptor"]
        API["22 REST & WebSocket Controllers"]
        SVC["Domain Services (@Transactional, @Async, @Scheduled)"]
        FS["FileStorageService (Magic-Bytes Validation)"]
        PDF["OpenPDF Invoice & Luhn IMEI Generator"]
    end

    subgraph Storage ["Persistence"]
        DB[("MySQL 8.0 (23 Entities)")]
        DISK[("Managed Uploads Volume (/uploads)")]
    end

    SF & AD --> NG
    WS_C --> NG
    NG --> SEC --> API --> SVC
    SVC --> DB
    SVC --> FS --> DISK
    SVC --> PDF
```

---

## Key Engineering Highlights

| Area | Implementation Details |
|---|---|
| **2-Tier Admin RBAC & Audit Log** | Distinct `ROLE_SUPER_ADMIN` (full control: catalog, brands, vouchers, staff/users, audit logs) and `ROLE_STAFF` (orders, inventory, Click & Collect, warranties, live chat). Every mutation is recorded in `admin_activity_logs`. |
| **JWT-Secured WebSocket (STOMP)** | `StompAuthChannelInterceptor` validates Bearer JWT on `CONNECT`, enforces topic/room ownership on `SUBSCRIBE` (blocking `/topic/admin/**` or other users' rooms), and derives sender identity server-side on `SEND` to prevent role spoofing. |
| **Concurrency & Transaction Safety** | Optimistic Locking (`@Version`) on `Product`, `ProductVariant`, `BranchStock`, `Accessory`, and `Voucher` prevents overselling under concurrent Flash Sale checkouts (`409 Conflict`). Order cancellation atomically restores stock, loyalty points, and voucher quota in a single `@Transactional`. |
| **Dynamic Image Management** | Zero hardcoded image URLs. `FileStorageService` abstracts local storage (`uploads/`) with magic-bytes verification (`.jpg/.png/.webp`), size limits, path-traversal protection, and Drag & Drop multi-image uploader with thumbnail & color assignment. |
| **Background Scheduling & Async Alerts** | `@Scheduled` job auto-expires overdue 24h Click & Collect showroom reservations and restores branch stock. `@Async` + Spring Mail notifies subscribers when Admin lowers a product price below their target threshold. |
| **Domain-Specific Phone Retail Features** | Side-by-side **Compare Pro** with 5-axis Recharts Radar chart & diff toggle; **15-digit Luhn IMEI** & 12-month electronic warranty auto-activated on `COMPLETED` orders; **OpenPDF VAT + IMEI Invoice**; 0% installment calculator; 30-day price history; -15% compatible accessory combos; verified-purchase reviews with photo uploads. |
| **Real-Time Order Notifications** | Updating an order status (single or bulk) automatically pushes a formatted notification card (including points earned & IMEI codes) to the customer's WebSocket chat room with unread badge, toast, and sound chime. |
| **Frontend Performance** | Route-based `React.lazy` code-splitting + Vite `manualChunks` (`vendor-react`, `vendor-charts`, `vendor-ws`, `vendor-icons`). |

---

## Demo Accounts (Pre-seeded Automatically)

| Role | Email | Password | Capabilities |
|---|---|---|---|
| **Super Admin** | `admin@phonehub.vn` | `Admin@123` | Full Operations Console (Dashboard, Products, Brands, Inventory, Orders, Vouchers, Users/Staff, Chat, Audit Logs) |
| **Staff** | `staff@phonehub.vn` | `Staff@123` | Operations only: Orders (single & bulk), Inventory (catalog + 4 branches), Click & Collect / Warranties, Live Chat |
| **Customer (Gold Tier)** | `user@phonehub.vn` | `User@123` | Full storefront, 320 loyalty points, sample orders, IMEI warranties, live chat, verified reviews |

---

## Quick Start

### Option 1: One-Command Docker Compose (Recommended for Reviewers)

```bash
docker compose up --build -d
```

- **Storefront & Admin:** http://localhost:3000
- **Backend API:** http://localhost:8080
- **MySQL 8:** `localhost:3306` (`phonehub_db`, `root` / `root`)

Stop and clean up:
```bash
docker compose down -v
```

### Option 2: Run Locally (Development)

**Prerequisites:** Java 17+, MySQL 8 running on `localhost:3306` (`root` / `root`, configurable in `backend/src/main/resources/application.properties`), Node.js 18+.

1. **Start Backend:**
   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run
   ```
   *(On macOS/Linux: `./mvnw spring-boot:run` or `mvn spring-boot:run`)*

2. **Start Frontend:**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:5173

---

## Automated Tests

### Backend (JUnit 5 + Mockito — 27 Unit Tests)
```powershell
cd backend
.\mvnw.cmd test
```
Covers: WebSocket STOMP JWT interceptor, RBAC & bulk operations, Brand CRUD & product sync, auto order-status chat notifications, Optimistic/Transactional order checkout & refund, Luhn IMEI warranty activation, Click & Collect scheduled expiry, Voucher rules, Compare Radar scoring, and Magic-Bytes file storage security.

### Frontend (Vitest + React Testing Library — 5 Unit Tests)
```powershell
cd frontend
npm test
npm run build
```
Covers: Per-account cart isolation (preventing cross-account cart leakage), Compare Pro context state & URL sync, and currency/URL formatting helpers.

---

## Project Structure

```text
├── docker-compose.yml            # Full stack orchestration (MySQL + Backend + Nginx Frontend)
├── backend/
│   ├── Dockerfile                # Multi-stage Maven + Temurin 17 JRE build
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/phonehub/
│       │   ├── config/           # Security, WebSocket, WebMvc, Seed Data Initializers
│       │   ├── controller/       # 22 REST & STOMP controllers
│       │   ├── dto/              # Request/Response records & DTOs
│       │   ├── entity/           # 23 JPA entities & enums
│       │   ├── exception/        # GlobalExceptionHandler (incl. 409 Optimistic Lock)
│       │   ├── repository/       # Spring Data JPA + Specifications
│       │   ├── security/         # JwtService, JwtFilter, StompAuthChannelInterceptor
│       │   ├── service/          # Domain services (Order, Product, Brand, Inventory, Chat, PDF...)
│       │   └── storage/          # FileStorageService + LocalFileStorageService
│       └── test/java/com/phonehub/
└── frontend/
    ├── Dockerfile                # Multi-stage Vite + Nginx build
    ├── nginx.conf                # Reverse proxy for /api, /uploads, /ws + SPA fallback
    └── src/
        ├── api/                  # Axios client with JWT interceptor
        ├── components/           # Shared UI, FloatingChatWidget, ImageUploader, product widgets
        ├── context/              # AuthContext (RBAC), CartContext (isolated), CompareContext, ToastContext
        ├── pages/                # 12 Storefront pages + 10 Admin Operations Console pages
        └── __tests__/            # Vitest test suites
```
