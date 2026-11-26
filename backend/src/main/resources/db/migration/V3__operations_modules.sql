-- AutoSphere operations expansion. Additive migration; existing data is preserved.
CREATE TABLE IF NOT EXISTS service_catalog_items (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 make VARCHAR(80) NOT NULL DEFAULT 'ALL',
 model_name VARCHAR(100) NOT NULL DEFAULT 'ALL',
 category VARCHAR(40) NOT NULL,
 item_name VARCHAR(140) NOT NULL,
 description VARCHAR(500),
 unit_price DECIMAL(12,2) NOT NULL DEFAULT 0,
 warranty_days INT NOT NULL DEFAULT 0,
 warranty_km INT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
 INDEX idx_catalog_vehicle (make, model_name), INDEX idx_catalog_active (active)
);
CREATE TABLE IF NOT EXISTS inventory_items (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 catalog_item_id BIGINT NULL,
 sku VARCHAR(80) NOT NULL UNIQUE,
 item_name VARCHAR(140) NOT NULL,
 quantity_on_hand INT NOT NULL DEFAULT 0,
 reorder_level INT NOT NULL DEFAULT 5,
 unit_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
 updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_inventory_catalog FOREIGN KEY (catalog_item_id) REFERENCES service_catalog_items(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS service_appointments (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 vehicle_id BIGINT NOT NULL,
 appointment_date DATE NOT NULL,
 appointment_time TIME NOT NULL,
 service_type VARCHAR(100) NOT NULL,
 status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
 notes VARCHAR(1000),
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_sa_owner FOREIGN KEY (owner_id) REFERENCES owners(id),
 CONSTRAINT fk_sa_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
 INDEX idx_sa_schedule (appointment_date, appointment_time), INDEX idx_sa_owner (owner_id)
);
CREATE TABLE IF NOT EXISTS service_progress_updates (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 service_request_id BIGINT NOT NULL,
 stage VARCHAR(40) NOT NULL,
 message VARCHAR(500),
 updated_by BIGINT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_progress_request FOREIGN KEY (service_request_id) REFERENCES service_requests(id) ON DELETE CASCADE,
 CONSTRAINT fk_progress_user FOREIGN KEY (updated_by) REFERENCES owners(id) ON DELETE SET NULL,
 INDEX idx_progress_request (service_request_id, created_at)
);
CREATE TABLE IF NOT EXISTS vehicle_inspections (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 service_request_id BIGINT NOT NULL,
 vehicle_id BIGINT NOT NULL,
 inspection_phase VARCHAR(20) NOT NULL,
 odometer_km INT,
 exterior_condition TEXT,
 interior_condition TEXT,
 mechanical_notes TEXT,
 photo_urls TEXT,
 inspected_by BIGINT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_inspection_request FOREIGN KEY (service_request_id) REFERENCES service_requests(id) ON DELETE CASCADE,
 CONSTRAINT fk_inspection_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
 CONSTRAINT fk_inspection_staff FOREIGN KEY (inspected_by) REFERENCES owners(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS service_feedback (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 service_record_id BIGINT NULL,
 rating TINYINT NOT NULL,
 review VARCHAR(1500),
 admin_response VARCHAR(1500),
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_feedback_owner FOREIGN KEY (owner_id) REFERENCES owners(id),
 CONSTRAINT fk_feedback_record FOREIGN KEY (service_record_id) REFERENCES service_records(id) ON DELETE SET NULL,
 CONSTRAINT chk_feedback_rating CHECK (rating BETWEEN 1 AND 5)
);
CREATE TABLE IF NOT EXISTS owner_notifications (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 vehicle_id BIGINT NULL,
 notification_type VARCHAR(40) NOT NULL,
 title VARCHAR(160) NOT NULL,
 message VARCHAR(1000) NOT NULL,
 due_at DATETIME(6) NULL,
 read_at DATETIME(6) NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_notification_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
 CONSTRAINT fk_notification_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL,
 INDEX idx_notifications_owner (owner_id, read_at, created_at)
);
CREATE TABLE IF NOT EXISTS audit_events (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 actor_id BIGINT NULL,
 action VARCHAR(80) NOT NULL,
 entity_type VARCHAR(80) NOT NULL,
 entity_id BIGINT NULL,
 old_value JSON NULL,
 new_value JSON NULL,
 ip_address VARCHAR(64),
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES owners(id) ON DELETE SET NULL,
 INDEX idx_audit_entity (entity_type, entity_id), INDEX idx_audit_created (created_at)
);
CREATE TABLE IF NOT EXISTS service_job_items (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 service_request_id BIGINT NOT NULL,
 catalog_item_id BIGINT NOT NULL,
 quantity INT NOT NULL DEFAULT 1,
 unit_price_at_time DECIMAL(12,2) NOT NULL,
 warranty_days INT NOT NULL DEFAULT 0,
 warranty_km INT NULL,
 installed_at DATE NULL,
 warranty_expires_at DATE NULL,
 added_by BIGINT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_job_request FOREIGN KEY (service_request_id) REFERENCES service_requests(id) ON DELETE CASCADE,
 CONSTRAINT fk_job_catalog FOREIGN KEY (catalog_item_id) REFERENCES service_catalog_items(id),
 CONSTRAINT fk_job_staff FOREIGN KEY (added_by) REFERENCES owners(id) ON DELETE SET NULL
);
-- Seed a starter catalogue. Prices are illustrative estimates, not manufacturer/dealer quotes.
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km)
SELECT 'Tata','Nexon','PART','Engine oil (synthetic)','Vehicle-specific engine oil',2800,0,NULL WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='Tata' AND model_name='Nexon' AND item_name='Engine oil (synthetic)');
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km)
SELECT 'Tata','Nexon','PART','Oil filter','Engine oil filter',450,0,NULL WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='Tata' AND model_name='Nexon' AND item_name='Oil filter');
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km)
SELECT 'Tata','Nexon','LABOUR','Periodic service labour','Standard periodic service labour',1200,0,NULL WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='Tata' AND model_name='Nexon' AND item_name='Periodic service labour');
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km)
SELECT 'BMW','ALL','PART','Engine oil (synthetic)','Premium vehicle-specific engine oil',6500,0,NULL WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='BMW' AND model_name='ALL' AND item_name='Engine oil (synthetic)');
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km)
SELECT 'BMW','ALL','PART','Oil filter','Premium engine oil filter',1800,0,NULL WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='BMW' AND model_name='ALL' AND item_name='Oil filter');
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km)
SELECT 'BMW','ALL','LABOUR','Periodic service labour','Premium vehicle periodic service labour',4500,0,NULL WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='BMW' AND model_name='ALL' AND item_name='Periodic service labour');
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km)
SELECT 'Mercedes-Benz','ALL','PART','Engine oil (synthetic)','Premium vehicle-specific engine oil',6800,0,NULL WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='Mercedes-Benz' AND model_name='ALL' AND item_name='Engine oil (synthetic)');
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km)
SELECT 'Mercedes-Benz','ALL','PART','Oil filter','Premium engine oil filter',1950,0,NULL WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='Mercedes-Benz' AND model_name='ALL' AND item_name='Oil filter');
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km)
SELECT 'Mercedes-Benz','ALL','LABOUR','Periodic service labour','Premium vehicle periodic service labour',4800,0,NULL WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='Mercedes-Benz' AND model_name='ALL' AND item_name='Periodic service labour');
