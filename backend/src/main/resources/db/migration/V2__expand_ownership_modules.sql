-- Additive compatibility migration. Existing records are not dropped or rewritten.
CREATE TABLE IF NOT EXISTS owners (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 email VARCHAR(150) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 phone VARCHAR(20),
 role VARCHAR(20) NOT NULL DEFAULT 'OWNER',
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
);
CREATE TABLE IF NOT EXISTS vehicles (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 make VARCHAR(80) NOT NULL DEFAULT 'Other',
 model_name VARCHAR(100) NOT NULL,
 model_year INT,
 registration_number VARCHAR(30) NOT NULL UNIQUE,
 vin VARCHAR(50) UNIQUE,
 colour VARCHAR(40),
 fuel_type VARCHAR(30),
 transmission VARCHAR(30),
 mileage_km INT NOT NULL DEFAULT 0,
 purchase_date DATE NULL,
 next_service_date DATE NULL,
 warranty_status VARCHAR(50) NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_vehicle_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
 INDEX idx_vehicles_owner (owner_id)
);
CREATE TABLE IF NOT EXISTS service_requests (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 vehicle_id BIGINT NOT NULL,
 service_type VARCHAR(100) NOT NULL,
 description TEXT,
 preferred_date DATE,
 status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
 admin_note VARCHAR(500),
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_request_owner FOREIGN KEY (owner_id) REFERENCES owners(id),
 CONSTRAINT fk_request_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
 INDEX idx_requests_owner (owner_id), INDEX idx_requests_status (status)
);
CREATE TABLE IF NOT EXISTS appointments (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 vehicle_id BIGINT NOT NULL,
 appointment_date DATE NOT NULL,
 appointment_time TIME NOT NULL,
 service_type VARCHAR(100) NOT NULL,
 status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_appointment_owner FOREIGN KEY (owner_id) REFERENCES owners(id),
 CONSTRAINT fk_appointment_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
 INDEX idx_appointments_date (appointment_date)
);

CREATE TABLE IF NOT EXISTS service_records (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 vehicle_id BIGINT NOT NULL,
 service_date DATE NOT NULL,
 description VARCHAR(500) NOT NULL,
 parts_replaced VARCHAR(500),
 remarks VARCHAR(500),
 CONSTRAINT fk_record_owner FOREIGN KEY (owner_id) REFERENCES owners(id),
 CONSTRAINT fk_record_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
);

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='vehicles' AND column_name='created_at')=0,
 'ALTER TABLE vehicles ADD COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='vehicles' AND column_name='make')=0,
 'ALTER TABLE vehicles ADD COLUMN make VARCHAR(80) NOT NULL DEFAULT ''Other''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='vehicles' AND column_name='purchase_date')=0,
 'ALTER TABLE vehicles ADD COLUMN purchase_date DATE NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='vehicles' AND column_name='next_service_date')=0,
 'ALTER TABLE vehicles ADD COLUMN next_service_date DATE NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='vehicles' AND column_name='warranty_status')=0,
 'ALTER TABLE vehicles ADD COLUMN warranty_status VARCHAR(50) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_records' AND column_name='maintenance_details')=0,
 'ALTER TABLE service_records ADD COLUMN maintenance_details TEXT NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_records' AND column_name='status')=0,
 'ALTER TABLE service_records ADD COLUMN status VARCHAR(30) NOT NULL DEFAULT ''COMPLETED''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_records' AND column_name='created_at')=0,
 'ALTER TABLE service_records ADD COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS test_drives (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NULL,
 model_slug VARCHAR(120) NOT NULL,
 model_name VARCHAR(150) NOT NULL,
 customer_name VARCHAR(100) NOT NULL,
 email VARCHAR(150) NOT NULL,
 phone VARCHAR(25) NOT NULL,
 preferred_date DATE NOT NULL,
 preferred_time TIME NOT NULL,
 notes VARCHAR(1000) NULL,
 status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_test_drive_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE SET NULL,
 INDEX idx_test_drives_date (preferred_date),
 INDEX idx_test_drives_status (status)
);
-- Older databases may already contain a simpler test_drives table. Add only missing fields.
-- If a legacy test-drive table has an optional vehicle link, keep it nullable because
-- bookings are made against the public model catalogue rather than an owner's garage.
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='owner_id')=1,
 'ALTER TABLE test_drives MODIFY COLUMN owner_id BIGINT NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='vehicle_id')=1,
 'ALTER TABLE test_drives MODIFY COLUMN vehicle_id BIGINT NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='owner_id')=0,
 'ALTER TABLE test_drives ADD COLUMN owner_id BIGINT NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='model_slug')=0,
 'ALTER TABLE test_drives ADD COLUMN model_slug VARCHAR(120) NOT NULL DEFAULT ''unknown''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='model_name')=0,
 'ALTER TABLE test_drives ADD COLUMN model_name VARCHAR(150) NOT NULL DEFAULT ''Unknown model''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='customer_name')=0,
 'ALTER TABLE test_drives ADD COLUMN customer_name VARCHAR(100) NOT NULL DEFAULT ''Unknown''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='email')=0,
 'ALTER TABLE test_drives ADD COLUMN email VARCHAR(150) NOT NULL DEFAULT ''unknown@example.invalid''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='phone')=0,
 'ALTER TABLE test_drives ADD COLUMN phone VARCHAR(25) NOT NULL DEFAULT ''Not provided''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='preferred_date')=0,
 'ALTER TABLE test_drives ADD COLUMN preferred_date DATE NOT NULL DEFAULT ''2000-01-01''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='preferred_time')=0,
 'ALTER TABLE test_drives ADD COLUMN preferred_time TIME NOT NULL DEFAULT ''00:00:00''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='notes')=0,
 'ALTER TABLE test_drives ADD COLUMN notes VARCHAR(1000) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='status')=0,
 'ALTER TABLE test_drives ADD COLUMN status VARCHAR(30) NOT NULL DEFAULT ''PENDING''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='test_drives' AND column_name='created_at')=0,
 'ALTER TABLE test_drives ADD COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS vehicle_documents (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 vehicle_id BIGINT NOT NULL,
 document_type VARCHAR(40) NOT NULL,
 original_filename VARCHAR(255) NOT NULL,
 stored_filename VARCHAR(255) NOT NULL,
 file_path VARCHAR(1000) NOT NULL,
 content_type VARCHAR(120) NOT NULL,
 file_size BIGINT NOT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_document_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
 CONSTRAINT fk_document_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
 INDEX idx_documents_owner (owner_id),
 INDEX idx_documents_vehicle (vehicle_id)
);
