-- GlowBabySpa Database
CREATE DATABASE IF NOT EXISTS glowbabyspa CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE glowbabyspa;

-- Users (Admin/Kasir)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'kasir') DEFAULT 'kasir',
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Customers
CREATE TABLE customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(100),
  address TEXT,
  baby_name VARCHAR(100),
  baby_birth_date DATE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_customers_phone (phone),
  INDEX idx_customers_name (name)
);

-- Services (Layanan & Produk)
CREATE TABLE services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  type ENUM('layanan', 'produk') NOT NULL DEFAULT 'layanan',
  price DECIMAL(12,2) NOT NULL DEFAULT 0,
  stock INT DEFAULT 0,
  min_stock INT DEFAULT 5,
  duration_minutes INT DEFAULT 60,
  description TEXT,
  image VARCHAR(255),
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_services_type (type),
  INDEX idx_services_name (name)
);

-- Therapists
CREATE TABLE therapists (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),
  specialty VARCHAR(100),
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Therapist Attendance
CREATE TABLE therapist_attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  therapist_id INT NOT NULL,
  attendance_date DATE NOT NULL,
  check_in TIME,
  check_out TIME,
  status ENUM('hadir', 'izin', 'sakit', 'alfa') DEFAULT 'hadir',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (therapist_id) REFERENCES therapists(id) ON DELETE CASCADE,
  UNIQUE KEY unique_attendance (therapist_id, attendance_date)
);

-- Bookings
CREATE TABLE bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  service_id INT NOT NULL,
  therapist_id INT,
  booking_date DATE NOT NULL,
  booking_time TIME NOT NULL,
  status ENUM('booked', 'checkin', 'selesai', 'batal') DEFAULT 'booked',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE,
  FOREIGN KEY (therapist_id) REFERENCES therapists(id) ON DELETE SET NULL,
  INDEX idx_bookings_date (booking_date),
  INDEX idx_bookings_status (status)
);

-- Discounts
CREATE TABLE discounts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  type ENUM('percent', 'fixed') NOT NULL DEFAULT 'percent',
  value DECIMAL(12,2) NOT NULL,
  min_purchase DECIMAL(12,2) DEFAULT 0,
  max_discount DECIMAL(12,2),
  start_date DATE,
  end_date DATE,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Membership Packages
CREATE TABLE membership_packages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  price DECIMAL(12,2) NOT NULL DEFAULT 0,
  duration_days INT NOT NULL DEFAULT 30,
  description TEXT,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Membership Package Items
CREATE TABLE membership_package_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  package_id INT NOT NULL,
  service_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  FOREIGN KEY (package_id) REFERENCES membership_packages(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
);

-- Customer Memberships
CREATE TABLE customer_memberships (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  package_id INT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status ENUM('active', 'expired', 'cancelled') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (package_id) REFERENCES membership_packages(id) ON DELETE CASCADE,
  INDEX idx_membership_end (end_date),
  INDEX idx_membership_status (status)
);

-- Membership Usage Tracking
CREATE TABLE membership_usage (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_membership_id INT NOT NULL,
  service_id INT NOT NULL,
  used_quantity INT NOT NULL DEFAULT 1,
  transaction_id INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_membership_id) REFERENCES customer_memberships(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
);

-- Transactions
CREATE TABLE transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  invoice_number VARCHAR(50) NOT NULL UNIQUE,
  customer_id INT,
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
  discount_amount DECIMAL(12,2) DEFAULT 0,
  discount_id INT,
  membership_discount DECIMAL(12,2) DEFAULT 0,
  total DECIMAL(12,2) NOT NULL DEFAULT 0,
  payment_method ENUM('cash', 'transfer', 'qris', 'other') DEFAULT 'cash',
  notes TEXT,
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  FOREIGN KEY (discount_id) REFERENCES discounts(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_transactions_date (created_at)
);

-- Transaction Items
CREATE TABLE transaction_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transaction_id INT NOT NULL,
  service_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  price DECIMAL(12,2) NOT NULL,
  original_price DECIMAL(12,2) NOT NULL,
  discount_amount DECIMAL(12,2) DEFAULT 0,
  is_membership_free TINYINT(1) DEFAULT 0,
  therapist_id INT,
  FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE,
  FOREIGN KEY (therapist_id) REFERENCES therapists(id) ON DELETE SET NULL
);

-- Inventory Movements
CREATE TABLE inventory_movements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  service_id INT NOT NULL,
  type ENUM('in', 'out', 'adjustment') NOT NULL,
  quantity INT NOT NULL,
  stock_before INT NOT NULL,
  stock_after INT NOT NULL,
  notes TEXT,
  reference_type VARCHAR(50),
  reference_id INT,
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_inventory_date (created_at)
);

-- WhatsApp Templates
CREATE TABLE whatsapp_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  type ENUM('receipt', 'membership_expiry', 'booking_reminder') NOT NULL,
  name VARCHAR(100) NOT NULL,
  template TEXT NOT NULL,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Sample Data
-- Password: admin123 (bcrypt hash)
INSERT INTO users (name, email, password, role) VALUES
('Admin GlowBabySpa', 'admin@glowbabyspa.com', '$2a$10$7fqhlGqibhOOA/dGe5vhz.2t3wa0zQ.WMQ2UOKAiZqFvNmFMdS0nK', 'admin'),
('Kasir 1', 'kasir@glowbabyspa.com', '$2a$10$7fqhlGqibhOOA/dGe5vhz.2t3wa0zQ.WMQ2UOKAiZqFvNmFMdS0nK', 'kasir');

INSERT INTO services (name, type, price, stock, min_stock, duration_minutes, description) VALUES
('Baby Massage', 'layanan', 150000, 0, 0, 45, 'Pijat bayi profesional dengan minyak alami'),
('Baby Swim', 'layanan', 200000, 0, 0, 60, 'Renang bayi dengan instruktur berpengalaman'),
('Baby Spa', 'layanan', 250000, 0, 0, 90, 'Paket spa lengkap untuk bayi'),
('Sabun Bayi Organik', 'produk', 45000, 50, 10, 0, 'Sabun bayi organik 200ml'),
('Minyak Telon', 'produk', 35000, 80, 15, 0, 'Minyak telon original 60ml'),
('Bedak Bayi', 'produk', 25000, 40, 10, 0, 'Bedak bayi hypoallergenic');

INSERT INTO therapists (name, phone, specialty) VALUES
('Siti Aminah', '081234567890', 'Baby Massage'),
('Dewi Lestari', '081234567891', 'Baby Swim'),
('Rina Wulandari', '081234567892', 'Baby Spa');

INSERT INTO customers (name, phone, email, baby_name, baby_birth_date) VALUES
('Budi Santoso', '081211111111', 'budi@email.com', 'Arka', '2024-06-15'),
('Ani Wijaya', '081222222222', 'ani@email.com', 'Sinta', '2023-12-01'),
('Citra Dewi', '081233333333', 'citra@email.com', 'Bima', '2024-03-20');

INSERT INTO discounts (name, type, value, min_purchase, max_discount, start_date, end_date) VALUES
('Diskon Member Baru', 'percent', 10, 100000, 50000, '2025-01-01', '2026-12-31'),
('Promo Weekend', 'fixed', 25000, 150000, NULL, '2025-01-01', '2026-12-31');

INSERT INTO membership_packages (name, price, duration_days, description) VALUES
('Paket A - Starter', 500000, 30, 'Paket membership starter 30 hari'),
('Paket B - Premium', 1000000, 60, 'Paket membership premium 60 hari');

INSERT INTO membership_package_items (package_id, service_id, quantity) VALUES
(1, 3, 2),
(1, 5, 1),
(2, 1, 3),
(2, 2, 2),
(2, 4, 2),
(2, 5, 2);

INSERT INTO customer_memberships (customer_id, package_id, start_date, end_date, status) VALUES
(1, 1, '2025-06-01', '2025-07-01', 'active');

INSERT INTO bookings (customer_id, service_id, therapist_id, booking_date, booking_time, status) VALUES
(1, 3, 3, CURDATE(), '10:00:00', 'booked'),
(2, 1, 1, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00', 'booked'),
(3, 2, 2, CURDATE(), '09:00:00', 'checkin');

INSERT INTO whatsapp_templates (type, name, template) VALUES
('receipt', 'Struk Pembayaran', 'Halo *{{customer_name}}* 👋\n\nTerima kasih telah berkunjung ke *GlowBabySpa* ✨\n\n📋 *Detail Transaksi*\nNo. Invoice: {{invoice_number}}\nTanggal: {{date}}\n\n{{items}}\n\nSubtotal: {{subtotal}}\nDiskon: {{discount}}\n*Total: {{total}}*\n\nMetode Bayar: {{payment_method}}\n\nTerima kasih! Sampai jumpa lagi 💕'),
('membership_expiry', 'Peringatan Membership', 'Halo *{{customer_name}}* 👋\n\nMembership *{{package_name}}* Anda di GlowBabySpa akan berakhir pada *{{end_date}}*.\n\nSisa benefit:\n{{remaining_benefits}}\n\nSegera perpanjang membership Anda untuk terus menikmati benefit spesial! ✨\n\nHubungi kami untuk info lebih lanjut.'),
('booking_reminder', 'Pengingat Booking H-1', 'Halo *{{customer_name}}* 👋\n\nIni pengingat booking Anda di *GlowBabySpa*:\n\n📅 Tanggal: {{booking_date}}\n⏰ Waktu: {{booking_time}}\n💆 Layanan: {{service_name}}\n👩 Terapis: {{therapist_name}}\n\nMohon datang 10 menit sebelum jadwal. Jika ingin reschedule, hubungi kami ya! 💕');
