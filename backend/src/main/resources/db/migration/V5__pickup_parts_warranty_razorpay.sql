-- Operations expansion: pickup & drop tracking, dual passkey verification,
-- visual parts catalog with warranty tracking & claims, and Razorpay billing metadata.

-- 1. Extend service_catalog_items with image_url
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_catalog_items' AND column_name='image_url')=0,
  'ALTER TABLE service_catalog_items ADD COLUMN image_url VARCHAR(500) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. Extend service_requests with pickup/drop, GPS tracking, authorized person proof & dual passkeys
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='pickup_required')=0,
  'ALTER TABLE service_requests ADD COLUMN pickup_required BOOLEAN NOT NULL DEFAULT FALSE','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='drop_required')=0,
  'ALTER TABLE service_requests ADD COLUMN drop_required BOOLEAN NOT NULL DEFAULT FALSE','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='pickup_address')=0,
  'ALTER TABLE service_requests ADD COLUMN pickup_address VARCHAR(500) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='drop_address')=0,
  'ALTER TABLE service_requests ADD COLUMN drop_address VARCHAR(500) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='pickup_lat')=0,
  'ALTER TABLE service_requests ADD COLUMN pickup_lat DOUBLE NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='pickup_lng')=0,
  'ALTER TABLE service_requests ADD COLUMN pickup_lng DOUBLE NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='drop_lat')=0,
  'ALTER TABLE service_requests ADD COLUMN drop_lat DOUBLE NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='drop_lng')=0,
  'ALTER TABLE service_requests ADD COLUMN drop_lng DOUBLE NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='current_lat')=0,
  'ALTER TABLE service_requests ADD COLUMN current_lat DOUBLE NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='current_lng')=0,
  'ALTER TABLE service_requests ADD COLUMN current_lng DOUBLE NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='tracking_stage')=0,
  'ALTER TABLE service_requests ADD COLUMN tracking_stage VARCHAR(40) NOT NULL DEFAULT ''BOOKED''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='eta_minutes')=0,
  'ALTER TABLE service_requests ADD COLUMN eta_minutes INT NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='authorized_person_name')=0,
  'ALTER TABLE service_requests ADD COLUMN authorized_person_name VARCHAR(120) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='authorized_person_phone')=0,
  'ALTER TABLE service_requests ADD COLUMN authorized_person_phone VARCHAR(30) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='authorized_person_proof_type')=0,
  'ALTER TABLE service_requests ADD COLUMN authorized_person_proof_type VARCHAR(60) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='authorized_person_proof_number')=0,
  'ALTER TABLE service_requests ADD COLUMN authorized_person_proof_number VARCHAR(80) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='authorized_person_proof_doc')=0,
  'ALTER TABLE service_requests ADD COLUMN authorized_person_proof_doc VARCHAR(500) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='customer_passkey')=0,
  'ALTER TABLE service_requests ADD COLUMN customer_passkey VARCHAR(20) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='driver_passkey')=0,
  'ALTER TABLE service_requests ADD COLUMN driver_passkey VARCHAR(20) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='pickup_passkey_verified')=0,
  'ALTER TABLE service_requests ADD COLUMN pickup_passkey_verified BOOLEAN NOT NULL DEFAULT FALSE','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='drop_passkey_verified')=0,
  'ALTER TABLE service_requests ADD COLUMN drop_passkey_verified BOOLEAN NOT NULL DEFAULT FALSE','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='handover_verified_at')=0,
  'ALTER TABLE service_requests ADD COLUMN handover_verified_at DATETIME(6) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_requests' AND column_name='estimated_total')=0,
  'ALTER TABLE service_requests ADD COLUMN estimated_total DECIMAL(12,2) NOT NULL DEFAULT 0','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3. Extend service_job_items with warranty claim and replacement tracking
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_job_items' AND column_name='item_status')=0,
  'ALTER TABLE service_job_items ADD COLUMN item_status VARCHAR(30) NOT NULL DEFAULT ''REQUESTED''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_job_items' AND column_name='warranty_claim_reason')=0,
  'ALTER TABLE service_job_items ADD COLUMN warranty_claim_reason VARCHAR(500) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_job_items' AND column_name='warranty_claimed_at')=0,
  'ALTER TABLE service_job_items ADD COLUMN warranty_claimed_at DATETIME(6) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_job_items' AND column_name='warranty_resolved_at')=0,
  'ALTER TABLE service_job_items ADD COLUMN warranty_resolved_at DATETIME(6) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_job_items' AND column_name='warranty_resolution_note')=0,
  'ALTER TABLE service_job_items ADD COLUMN warranty_resolution_note VARCHAR(500) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_job_items' AND column_name='is_free_replacement')=0,
  'ALTER TABLE service_job_items ADD COLUMN is_free_replacement BOOLEAN NOT NULL DEFAULT FALSE','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 4. Extend service_invoices with Razorpay metadata
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_invoices' AND column_name='razorpay_order_id')=0,
  'ALTER TABLE service_invoices ADD COLUMN razorpay_order_id VARCHAR(80) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_invoices' AND column_name='razorpay_payment_id')=0,
  'ALTER TABLE service_invoices ADD COLUMN razorpay_payment_id VARCHAR(80) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='service_invoices' AND column_name='razorpay_signature')=0,
  'ALTER TABLE service_invoices ADD COLUMN razorpay_signature VARCHAR(200) NULL','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 5. Update existing V3 catalog items with images & realistic warranty days
UPDATE service_catalog_items SET image_url = '/parts/engine-oil.svg', warranty_days = 180, warranty_km = 10000 WHERE item_name = 'Engine oil (synthetic)' AND (image_url IS NULL OR image_url = '');
UPDATE service_catalog_items SET image_url = '/parts/oil-filter.svg', warranty_days = 180, warranty_km = 10000 WHERE item_name = 'Oil filter' AND (image_url IS NULL OR image_url = '');
UPDATE service_catalog_items SET image_url = '/parts/periodic-service.svg', warranty_days = 90, warranty_km = 5000 WHERE item_name = 'Periodic service labour' AND (image_url IS NULL OR image_url = '');

-- 6. Seed universal visual parts & service catalog items
INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','All-Season Radial Tyre','High-grip tubeless radial tyre with sidewall reinforcement & balancing',6500,730,40000,'/parts/tyre.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='All-Season Radial Tyre');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','12V AGM Car Battery','Maintenance-free high-cranking automotive battery with 2-year warranty',5800,730,50000,'/parts/battery.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='12V AGM Car Battery');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','Ceramic Front Brake Pads','Low-dust ceramic brake pad set for responsive stopping power',3200,365,25000,'/parts/brake-pads.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='Ceramic Front Brake Pads');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','Fully Synthetic Engine Oil (5W-30)','4L full synthetic engine oil for thermal protection and mileage',2800,180,10000,'/parts/engine-oil.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='Fully Synthetic Engine Oil (5W-30)');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','OEM Oil Filter Cartridge','High-efficiency pleated oil filter for contaminant protection',550,180,10000,'/parts/oil-filter.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='OEM Oil Filter Cartridge');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','High-Flow Engine Air Filter','Multi-layer intake air filter for cleaner combustion',850,365,15000,'/parts/air-filter.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='High-Flow Engine Air Filter');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','Activated Carbon AC Cabin Filter','HEPA-grade cabin filter blocking dust, pollen, and odors',950,365,15000,'/parts/ac-filter.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='Activated Carbon AC Cabin Filter');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','Iridium Spark Plug Set (4 pcs)','Laser-iridium spark plugs for smooth ignition and fuel economy',2400,365,30000,'/parts/spark-plug.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='Iridium Spark Plug Set (4 pcs)');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','Clutch Plate & Pressure Kit','Heavy-duty clutch disc and pressure plate assembly',8900,365,35000,'/parts/clutch-kit.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='Clutch Plate & Pressure Kit');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','PART','LED Projector Headlight Unit','High-lumen LED headlamp module with weather-sealed housing',4600,365,NULL,'/parts/headlight.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='LED Projector Headlight Unit');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','CONSUMABLE','Silicone Wiper Blade Pair','Streak-free aerodynamic front wiper blades',900,180,NULL,'/parts/wiper-blades.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='Silicone Wiper Blade Pair');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','CONSUMABLE','Long-Life Engine Coolant (4L)','Anti-boil, anti-corrosion radiator coolant concentrate',1100,180,20000,'/parts/coolant.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='Long-Life Engine Coolant (4L)');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','LABOUR','3D Wheel Alignment & Balancing','Computerized 4-wheel laser alignment and weight balancing',1400,90,5000,'/parts/wheel-alignment.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='3D Wheel Alignment & Balancing');

INSERT INTO service_catalog_items(make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
SELECT 'ALL','ALL','LABOUR','AC Gas Refill & Cooling Service','Refrigerant recovery, vacuum leak check, and R134a top-up',2200,180,NULL,'/parts/ac-service.svg'
WHERE NOT EXISTS (SELECT 1 FROM service_catalog_items WHERE make='ALL' AND model_name='ALL' AND item_name='AC Gas Refill & Cooling Service');
