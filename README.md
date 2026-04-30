# Realtime Order Matching Engine (OME)

Hệ thống khớp lệnh giao dịch realtime xây dựng bằng NestJS + Next.js + MongoDB, hỗ trợ nhiều user giao dịch đồng thời với latency < 50ms và throughput 10,000+ lệnh/giây.

---

## Kiến trúc tổng quan

```
┌─────────────────┐     REST / WebSocket      ┌──────────────────────┐
│   Next.js UI    │ ◄────────────────────────► │   NestJS Backend     │
│   Port 3000     │                            │   Port 3001          │
└─────────────────┘                            │                      │
                                               │  ┌─────────────────┐ │
                                               │  │ Matching Engine │ │
                                               │  │  (In-Memory)    │ │
                                               │  └────────┬────────┘ │
                                               │           │          │
                                               │  ┌────────▼────────┐ │
                                               │  │  WAL + Snapshot │ │
                                               │  └────────┬────────┘ │
                                               └───────────┼──────────┘
                                                           │
                                               ┌───────────▼──────────┐
                                               │   MongoDB (Docker)   │
                                               │   Port 27017         │
                                               └──────────────────────┘
```

---

## Tính năng

- **Lệnh Limit / Market / Cancel** với price-time priority (FIFO)
- **Partial fill** — lệnh lớn khớp dần với nhiều lệnh nhỏ
- **Realtime WebSocket** — order book và trades cập nhật tức thì cho tất cả client
- **Crash recovery** — khởi động lại tự động phục hồi trạng thái từ WAL + Snapshot
- **Idempotency** — `clientOrderId` ngăn chặn duplicate orders
- **JWT Authentication** — mỗi user có token riêng, lệnh gắn với userId
- **Batch orders** — xử lý 10,000+ lệnh/giây qua endpoint `/orders/batch`
- **Concurrency-safe** — Async Mutex đảm bảo không corrupt dữ liệu

---

## Yêu cầu hệ thống

- Node.js >= 18
- Docker Desktop (chạy MongoDB)
- npm >= 9

---

## Cài đặt & Chạy

### 1. Clone và cài dependencies

```bash
git clone <repo-url>
cd RealtimeOrderMatchingEngine

# Backend
cd backend && npm install

# Frontend
cd ../frontend && npm install
```

### 2. Khởi động MongoDB (Docker)

```bash
docker run -d \
  --name ome-mongodb \
  -p 27017:27017 \
  mongo:7.0
```

> Nếu container đã tồn tại: `docker start ome-mongodb`

### 3. Chạy Backend

```bash
cd backend

# Development (auto-reload)
npm run start:dev

# Production
npm run build
npm run start:prod
```

Backend chạy tại: `http://localhost:3001`

### 4. Chạy Frontend

```bash
cd frontend
npm run dev
```

Frontend chạy tại: `http://localhost:3000`

---

## API Endpoints

### Auth

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| POST | `/api/v1/auth/register` | Đăng ký tài khoản |
| POST | `/api/v1/auth/login` | Đăng nhập |

**Register body:**
```json
{
  "email": "alice@demo.com",
  "password": "demo1234",
  "displayName": "Alice"
}
```

**Login body:**
```json
{
  "email": "alice@demo.com",
  "password": "demo1234"
}
```

**Response:**
```json
{
  "token": "eyJ...",
  "user": { "id": "...", "email": "alice@demo.com", "displayName": "Alice" }
}
```

---

### Orders (yêu cầu JWT)

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| POST | `/api/v1/orders` | Đặt lệnh đơn |
| POST | `/api/v1/orders/batch` | Đặt nhiều lệnh cùng lúc |
| DELETE | `/api/v1/orders` | Hủy lệnh |
| GET | `/api/v1/my-orders` | Lệnh của tôi |

**Đặt lệnh Limit:**
```bash
curl -X POST http://localhost:3001/api/v1/orders \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "clientOrderId": "order-001",
    "symbol": "BTC-USD",
    "side": "BUY",
    "type": "LIMIT",
    "price": 49000,
    "quantity": 1
  }'
```

**Đặt lệnh Market:**
```json
{
  "clientOrderId": "order-002",
  "symbol": "BTC-USD",
  "side": "BUY",
  "type": "MARKET",
  "quantity": 0.5
}
```

**Hủy lệnh:**
```json
{
  "orderId": "uuid-của-order",
  "symbol": "BTC-USD"
}
```

---

### Public (không cần JWT)

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| GET | `/api/v1/orderbook/:symbol` | Order book |
| GET | `/api/v1/trades/:symbol` | Lịch sử giao dịch |
| GET | `/api/v1/health` | Health check |

---

## Cấu trúc thư mục

```
RealtimeOrderMatchingEngine/
├── backend/
│   └── src/
│       ├── engine/
│       │   ├── matching-engine.service.ts   # Core matching logic + Mutex
│       │   ├── order-book.ts                # In-memory order book (price-time priority)
│       │   └── types.ts                     # Interfaces & Enums
│       ├── orders/
│       │   ├── orders.service.ts            # Business logic
│       │   ├── orders.controller.ts         # REST endpoints
│       │   └── orders.gateway.ts            # WebSocket gateway
│       ├── persistence/
│       │   ├── event-log.service.ts         # WAL operations
│       │   ├── snapshot.service.ts          # Snapshot management
│       │   └── wal-batcher.service.ts       # Batch WAL writes (5ms flush)
│       └── auth/
│           ├── auth.service.ts              # Register / Login / JWT
│           ├── jwt.strategy.ts              # Passport JWT strategy
│           └── schemas/user.schema.ts       # User MongoDB schema
│
└── frontend/
    └── src/
        ├── app/page.tsx                     # Main trading UI
        ├── components/
        │   ├── AuthForm.tsx                 # Login / Register form
        │   ├── OrderBook.tsx                # Order book display
        │   ├── OrderForm.tsx                # Place order form
        │   └── TradeHistory.tsx             # Recent trades list
        └── lib/
            ├── socket.ts                    # WebSocket client
            └── types.ts                     # Frontend type definitions
```

---

## MongoDB Collections

| Collection | Mô tả |
|------------|-------|
| `users` | Tài khoản người dùng (email, passwordHash, displayName) |
| `order_events` | WAL — mọi sự kiện order (ORDER_SUBMITTED, ORDER_CANCELLED, ORDER_MATCHED) |
| `trades` | Lịch sử giao dịch đã khớp |
| `live_orders` | Trạng thái hiện tại của từng order (dùng cho My Orders) |
| `snapshots` | Snapshot order book định kỳ (mỗi 1000 events) |

---

## Demo cho khách hàng

### Tạo tài khoản demo

Mở 3 tab browser riêng biệt (hoặc Incognito), đăng ký 3 tài khoản:

| Tài khoản | Email | Password |
|-----------|-------|----------|
| Alice | alice@demo.com | demo1234 |
| Bob | bob@demo.com | demo1234 |
| Charlie | charlie@demo.com | demo1234 |

> Màn hình Login có nút shortcut click nhanh để điền sẵn thông tin.

### Kịch bản demo

1. **Limit Order & Order Book** — Alice đặt BUY $49,000 × 1 → thấy bids cập nhật realtime
2. **Instant Match** — Bob đặt SELL $49,000 × 1 → 2 lệnh khớp ngay, cả 2 tab đều thấy FILLED
3. **Partial Fill** — Charlie đặt SELL lớn hơn số lượng bid → một phần khớp, phần còn lại OPEN
4. **Market Order** — Alice đặt BUY MARKET → khớp ngay với giá tốt nhất trên sổ
5. **Cancel** — Bob đặt SELL $60,000 (không khớp) → nhấn Cancel → biến khỏi order book
6. **Realtime** — Sắp 3 tab cạnh nhau, 1 người đặt lệnh → cả 3 tab update đồng thời

### Reset demo

```bash
# Xóa toàn bộ data
docker exec ome-mongodb mongosh order_matching_engine --eval "db.dropDatabase()"

# Restart backend
# (Ctrl+C terminal backend) → npm run start:prod

# F5 tất cả browser tabs → Log out → Đăng ký lại
```

---

## Benchmark

```bash
cd backend

# In-memory throughput
npx ts-node src/benchmark.ts

# HTTP throughput (cần backend đang chạy)
npx ts-node src/benchmark.ts --http --n 1000 --concurrency 50
```

Kết quả điển hình:
- In-memory: ~178,000 orders/giây
- HTTP + Docker MongoDB: ~6,000 orders/giây
- Latency trung bình: 2–15ms

---

## Biến môi trường

| Biến | Mặc định | Mô tả |
|------|----------|-------|
| `MONGODB_URI` | `mongodb://localhost:27017/order_matching_engine` | MongoDB connection string |
| `JWT_SECRET` | `ome-demo-secret-2026` | JWT signing secret |
| `PORT` | `3001` | Backend port |

Tạo file `.env` trong thư mục `backend/`:
```env
MONGODB_URI=mongodb://localhost:27017/order_matching_engine
JWT_SECRET=your-secret-key
PORT=3001
```

---

## WebSocket Events

Client subscribe symbol để nhận realtime updates:

```javascript
socket.emit('subscribe', { symbol: 'BTC-USD' });

socket.on('orderbook_update', (snapshot) => { /* ... */ });
socket.on('trades', (trades) => { /* ... */ });
socket.on('order_update', (order) => { /* ... */ });
```

---

## Thiết kế kỹ thuật

### Price-Time Priority (FIFO)
- Bids sắp xếp giảm dần (giá cao nhất ưu tiên)
- Asks sắp xếp tăng dần (giá thấp nhất ưu tiên)
- Cùng giá → lệnh đặt trước khớp trước (FIFO queue)

### Crash Recovery
```
Startup → Load Snapshot → Replay WAL events → Restore in-memory state
```

### Concurrency Safety
- Một global `AsyncMutex` serialize tất cả engine operations
- Batch API xử lý N lệnh trong 1 lần acquire mutex

### WAL Batcher
- Buffer writes, flush mỗi 5ms qua `insertMany`
- Loại bỏ N round-trips MongoDB → 1 batch write
