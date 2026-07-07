# TODO

## Plan for Case Study: Pariwar Bakery Ordering App (Employee/Manager/Admin)

### 1) Requirements → Data Model
- Define roles: Employee, Manager, Owner(Admin)
- Define entities: User, Product, Order, OrderItem, Pack/Receive status
- Define order lifecycle states

### 2) Backend API (Flutter/Firebase stack)
- Set up Firebase project components (Auth, Firestore, Storage)
- Design Firestore collections and security rules
- Implement API endpoints as Cloud Functions (or direct Firestore access)

### 3) Flutter Mobile App
- Login/role-based routing
- Employee flow: browse items, add quantity, place order
- Manager flow: view assigned pending orders, update packing/hand-off, generate challan (PDF)
- Employee receiving flow: mark “Order Received”

### 4) Admin Panel
- Owner dashboard: order history, filters, product quantity analytics
- Export/download bills/challans for an order (PDF)

### 5) PDFs/Bills
- Implement PDF generation (server-side Cloud Function preferred)
- Store generated PDFs in Storage and link them in UI

### 6) Security & Compliance
- Firebase Security Rules per role
- Validate item quantities and permissions

### 7) Testing & Run Instructions
- Provide local/dev run steps
- Test scenarios checklist

