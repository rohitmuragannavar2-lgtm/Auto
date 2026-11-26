-- Billing is completed by Admin. Service staff do not collect payments.
CREATE TABLE IF NOT EXISTS service_invoices (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 invoice_number VARCHAR(40) NOT NULL UNIQUE,
 service_request_id BIGINT NOT NULL,
 owner_id BIGINT NOT NULL,
 subtotal DECIMAL(12,2) NOT NULL,
 cgst_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
 sgst_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
 igst_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
 discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
 total_amount DECIMAL(12,2) NOT NULL,
 amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
 payment_method VARCHAR(30),
 payment_reference VARCHAR(120),
 payment_status VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
 paid_at DATETIME(6) NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 CONSTRAINT fk_invoice_request FOREIGN KEY (service_request_id) REFERENCES service_requests(id),
 CONSTRAINT fk_invoice_owner FOREIGN KEY (owner_id) REFERENCES owners(id),
 INDEX idx_invoice_owner (owner_id, created_at)
);
CREATE TABLE IF NOT EXISTS service_invoice_items (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 invoice_id BIGINT NOT NULL,
 description VARCHAR(255) NOT NULL,
 category VARCHAR(30) NOT NULL,
 quantity INT NOT NULL DEFAULT 1,
 unit_price DECIMAL(12,2) NOT NULL,
 line_total DECIMAL(12,2) NOT NULL,
 CONSTRAINT fk_invoice_item_invoice FOREIGN KEY (invoice_id) REFERENCES service_invoices(id) ON DELETE CASCADE
);
