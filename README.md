# PhoneHub — Hệ Thống Thương Mại Điện Tử Bán Điện Thoại Di Động

Dự án E-commerce bán điện thoại di động hoàn chỉnh được xây dựng theo kiến trúc tách biệt **Backend (Spring Boot + JWT + MySQL)** và **Frontend (React + Vite + Tailwind CSS)**.

---

## 1. Cấu trúc thư mục

```text
Ecom/
├── backend/                        # Spring Boot 3.3 (Java 17, Maven)
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/phonehub/
│       │   ├── config/             # SecurityConfig (JWT & CORS), DataInitializer (Seed Data)
│       │   ├── controller/         # Auth, User, Product, Order, Admin (Dashboard/Product/Order)
│       │   ├── dto/                # Request / Response DTOs + Pagination
│       │   ├── entity/             # User, Product, ProductVariant, Order, OrderItem, Enums
│       │   ├── exception/          # GlobalExceptionHandler & Custom Exceptions
│       │   ├── repository/         # Spring Data JPA Repositories & Specifications
│       │   ├── security/           # JwtService, JwtAuthenticationFilter, UserDetailsService
│       │   └── service/            # Business Logic Layer
│       └── resources/
│           └── application.properties
│
└── frontend/                       # React 18 + Vite + Tailwind CSS
    ├── public/phones/              # 30 ảnh minh họa điện thoại độ phân giải cao (SVG)
    ├── src/
    │   ├── api/                    # Axios Client + JWT Interceptor
    │   ├── components/             # Header (Smart Search), Footer, ProductCard, Skeletons
    │   ├── context/                # AuthContext, CartContext, ToastContext
    │   ├── pages/                  # Home, Products, ProductDetail, Cart, Checkout, Orders, Auth, Profile
    │   ├── pages/admin/            # AdminLayout, AdminDashboard, AdminProducts, AdminOrders
    │   └── utils/                  # Format VNĐ, Status Badges, Helpers
    ├── .env
    └── package.json
```

---

## 2. Tài khoản & Dữ liệu mẫu (Seed Data)

Khi khởi chạy Backend lần đầu, `DataInitializer` (`CommandLineRunner`) sẽ tự động nạp:
- **10 mẫu điện thoại phổ biến** kèm đầy đủ thông số kỹ thuật, nhiều màu sắc & phiên bản dung lượng (128GB / 256GB / 512GB / 1TB):
  - iPhone 16 Pro Max, iPhone 15 Pro
  - Samsung Galaxy S24 Ultra, Samsung Galaxy Z Flip6
  - Xiaomi 14 Ultra, Xiaomi Redmi Note 13 Pro+ 5G
  - OPPO Find X7 Ultra, OPPO Reno12 Pro 5G
  - Realme GT 6, Vivo X100 Pro
- **3 đơn hàng mẫu** ở các trạng thái (`PENDING`, `SHIPPING`, `COMPLETED`).
- **Tài khoản đăng nhập mặc định:**

| Vai trò | Email | Mật khẩu |
| :--- | :--- | :--- |
| **Quản trị viên (`ROLE_ADMIN`)** | `admin@phonehub.vn` | `Admin@123` |
| **Khách hàng (`ROLE_USER`)** | `user@phonehub.vn` | `User@123` |

> Mẹo: Ở trang Đăng nhập (`/login`), có sẵn 2 nút bấm **Khách hàng** và **Quản trị Admin** để tự động điền tài khoản trải nghiệm nhanh.

---

## 3. Yêu cầu môi trường

- **Java JDK 17** trở lên (khuyến nghị JDK 17 hoặc JDK 21)
- **Apache Maven 3.9+**
- **MySQL 8.0+**
- **Node.js 18+** và **npm**

---

## 4. Hướng dẫn cấu hình & chạy Backend

### Bước 1: Cấu hình MySQL trong `backend/src/main/resources/application.properties`

Mở file `backend/src/main/resources/application.properties` và cập nhật `username` / `password` tương ứng với MySQL trên máy của bạn:

```properties
server.port=8080

# MySQL tự động tạo database phonehub_db nếu chưa tồn tại
spring.datasource.url=jdbc:mysql://localhost:3306/phonehub_db?createDatabaseIfNotExist=true&useSSL=false&serverTimezone=Asia/Ho_Chi_Minh&allowPublicKeyRetrieval=true&characterEncoding=UTF-8
spring.datasource.username=root
spring.datasource.password=123456

spring.jpa.hibernate.ddl-auto=update
app.cors.allowed-origins=http://localhost:5173,http://127.0.0.1:5173
```

### Bước 2: Chạy Spring Boot Server

Mở terminal tại thư mục `backend/`:

```powershell
cd backend
.\mvnw.cmd clean spring-boot:run
```

*(Nếu máy đã cài sẵn `mvn` và JDK 17+ trong `PATH`, bạn cũng có thể dùng `mvn clean spring-boot:run`.)*

Khi chạy thành công, API sẽ sẵn sàng tại: **`http://localhost:8080/api`**

---

## 5. Hướng dẫn cài đặt & chạy Frontend

Mở một terminal khác tại thư mục `frontend/`:

```bash
cd frontend
npm install
npm run dev
```

Mở trình duyệt truy cập: **`http://localhost:5173`**

- Nếu Backend chạy ở cổng khác `8080`, chỉnh sửa biến `VITE_API_URL` trong file `frontend/.env`.

---

## 6. Danh sách API chính

### Công khai (Public)
- `POST /api/auth/register` — Đăng ký tài khoản (`ROLE_USER`)
- `POST /api/auth/login` — Đăng nhập nhận JWT Token
- `GET /api/products` — Lấy danh sách sản phẩm hỗ trợ lọc (`keyword`, `brand`, `minPrice`, `maxPrice`, `ram`, `storage`, `flashSale`, `sortBy`, `page`, `size`)
- `GET /api/products/suggestions?keyword=...` — Gợi ý tìm kiếm thông minh
- `GET /api/products/flash-sale` — Danh sách Flash Sale
- `GET /api/products/featured` — Danh sách Sản phẩm nổi bật
- `GET /api/products/{id}` — Chi tiết sản phẩm kèm các phiên bản màu sắc & dung lượng

### Khách hàng (Yêu cầu JWT Bearer Token)
- `GET /api/users/me`, `PUT /api/users/me`, `PUT /api/users/me/password` — Quản lý tài khoản cá nhân
- `POST /api/orders` — Đặt hàng (COD / VNPay QR giả lập / Chuyển khoản)
- `GET /api/orders/my` — Lịch sử đơn hàng
- `PATCH /api/orders/{id}/cancel` — Hủy đơn hàng khi đang `PENDING`

### Quản trị viên (Yêu cầu `ROLE_ADMIN`)
- `GET /api/admin/dashboard` — Thống kê doanh thu, đơn hàng, sản phẩm, khách hàng
- `GET / POST / PUT / DELETE /api/admin/products` — Quản lý CRUD điện thoại
- `GET /api/admin/orders`, `PATCH /api/admin/orders/{id}/status` — Quản lý & cập nhật trạng thái đơn hàng
