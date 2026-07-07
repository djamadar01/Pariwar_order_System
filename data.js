// ===================================================
//  PARIWAR BAKERY – Seed Data
// ===================================================

const DEFAULT_PRODUCTS = [
  { id: 'p001', nameEn: 'Bread Loaf',    nameMr: 'ब्रेड लोफ',    category: 'Bread',   price: 30,  unit: 'Piece', emoji: '🍞' },
  { id: 'p002', nameEn: 'Pav (6 pcs)',   nameMr: 'पाव (६ नग)',   category: 'Bread',   price: 20,  unit: 'Pack',  emoji: '🫓' },
  { id: 'p003', nameEn: 'Bun',           nameMr: 'बन',           category: 'Bread',   price: 8,   unit: 'Piece', emoji: '🥐' },
  { id: 'p004', nameEn: 'Rusk',          nameMr: 'रस्क',         category: 'Snacks',  price: 40,  unit: 'Pack',  emoji: '🥨' },
  { id: 'p005', nameEn: 'Khari',         nameMr: 'खारी',         category: 'Snacks',  price: 25,  unit: 'Pack',  emoji: '🥞' },
  { id: 'p006', nameEn: 'Cream Roll',    nameMr: 'क्रीम रोल',   category: 'Pastry',  price: 15,  unit: 'Piece', emoji: '🥐' },
  { id: 'p007', nameEn: 'Cake Slice',    nameMr: 'केक स्लाइस',  category: 'Cake',    price: 50,  unit: 'Piece', emoji: '🍰' },
  { id: 'p008', nameEn: 'Cookies',       nameMr: 'कुकीज',        category: 'Snacks',  price: 60,  unit: 'Pack',  emoji: '🍪' },
  { id: 'p009', nameEn: 'Muffin',        nameMr: 'मफिन',         category: 'Cake',    price: 35,  unit: 'Piece', emoji: '🧁' },
  { id: 'p010', nameEn: 'Sandwich Loaf', nameMr: 'सँडविच लोफ',  category: 'Bread',   price: 45,  unit: 'Piece', emoji: '🍞' },
  { id: 'p011', nameEn: 'Croissant',     nameMr: 'क्रोसाँ',     category: 'Pastry',  price: 40,  unit: 'Piece', emoji: '🥐' },
  { id: 'p012', nameEn: 'Tart',          nameMr: 'टार्ट',        category: 'Pastry',  price: 30,  unit: 'Piece', emoji: '🥮' },
  { id: 'p013', nameEn: 'Donuts',        nameMr: 'डोनट',         category: 'Cake',    price: 25,  unit: 'Piece', emoji: '🍩' },
  { id: 'p014', nameEn: 'Milk Bread',    nameMr: 'मिल्क ब्रेड', category: 'Bread',   price: 35,  unit: 'Piece', emoji: '🍞' },
  { id: 'p015', nameEn: 'Nan Khatai',    nameMr: 'नानखटाई',     category: 'Snacks',  price: 50,  unit: 'Pack',  emoji: '🍘' },
];

const DEFAULT_USERS = [
  // Admin
  { id: 'u001', name: 'Ramesh Patil',    nameMr: 'रमेश पाटील',    role: 'admin',    outlet: 'Factory',          username: 'admin',    password: 'admin123' },
  // Manager
  { id: 'u002', name: 'Suresh Jadhav',   nameMr: 'सुरेश जाधव',   role: 'manager',  outlet: 'Main Factory',     username: 'manager1', password: 'mgr123'   },
  // Employees – 5 outlets
  { id: 'u003', name: 'Priya Shinde',    nameMr: 'प्रिया शिंदे',   role: 'employee', outlet: 'Outlet 1 – Pune',  username: 'emp1',     password: 'emp123'   },
  { id: 'u004', name: 'Amol Deshmukh',   nameMr: 'अमोल देशमुख',   role: 'employee', outlet: 'Outlet 2 – Pimpri',username: 'emp2',     password: 'emp123'   },
  { id: 'u005', name: 'Sneha More',      nameMr: 'स्नेहा मोरे',   role: 'employee', outlet: 'Outlet 3 – Kothrud',username: 'emp3',    password: 'emp123'   },
  { id: 'u006', name: 'Vijay Gaikwad',   nameMr: 'विजय गायकवाड',  role: 'employee', outlet: 'Outlet 4 – Hadapsar',username: 'emp4',   password: 'emp123'   },
  { id: 'u007', name: 'Kavita Pawar',    nameMr: 'कविता पवार',    role: 'employee', outlet: 'Outlet 5 – Wakad', username: 'emp5',     password: 'emp123'   },
];
