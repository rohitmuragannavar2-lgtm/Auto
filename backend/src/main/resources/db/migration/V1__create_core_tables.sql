CREATE TABLE owners (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 email VARCHAR(150) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 phone VARCHAR(20),
 role VARCHAR(20) NOT NULL DEFAULT 'OWNER',
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
);
CREATE TABLE vehicles (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 make VARCHAR(80) NOT NULL,
 model_name VARCHAR(100) NOT NULL,
 model_year INT,
 registration_number VARCHAR(30) NOT NULL UNIQUE,
 vin VARCHAR(50) UNIQUE,
 colour VARCHAR(40),
 fuel_type VARCHAR(30),
 transmission VARCHAR(30),
 mileage_km INT NOT NULL DEFAULT 0,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_vehicle_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
 INDEX idx_vehicles_owner (owner_id)
);
CREATE TABLE service_requests (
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
CREATE TABLE appointments (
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
CREATE TABLE service_records (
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
