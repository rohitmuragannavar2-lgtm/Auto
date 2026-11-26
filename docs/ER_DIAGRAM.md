# AutoSphere ER Diagram
```mermaid
erDiagram
 OWNERS ||--o{ VEHICLES : owns
 OWNERS ||--o{ SERVICE_REQUESTS : submits
 VEHICLES ||--o{ SERVICE_REQUESTS : receives
 OWNERS ||--o{ APPOINTMENTS : books
 VEHICLES ||--o{ APPOINTMENTS : scheduled_for
 OWNERS ||--o{ SERVICE_RECORDS : has
 VEHICLES ||--o{ SERVICE_RECORDS : history
 OWNERS ||--o{ VEHICLE_DOCUMENTS : uploads
 VEHICLES ||--o{ VEHICLE_DOCUMENTS : stores
 OWNERS o|--o{ TEST_DRIVES : may_book
 OWNERS { bigint id PK string name string email UK string password_hash string phone string role datetime created_at }
 VEHICLES { bigint id PK bigint owner_id FK string make string model_name string registration_number UK string vin UK date purchase_date int mileage_km }
 SERVICE_REQUESTS { bigint id PK bigint owner_id FK bigint vehicle_id FK string service_type text description date preferred_date string status }
 APPOINTMENTS { bigint id PK bigint owner_id FK bigint vehicle_id FK date appointment_date time appointment_time string status }
 SERVICE_RECORDS { bigint id PK bigint owner_id FK bigint vehicle_id FK date service_date string description text maintenance_details string parts_replaced string remarks }
 VEHICLE_DOCUMENTS { bigint id PK bigint owner_id FK bigint vehicle_id FK string document_type string original_filename string stored_filename string file_path bigint file_size }
 TEST_DRIVES { bigint id PK bigint owner_id FK string model_slug string model_name string customer_name string email string phone date preferred_date time preferred_time string status }
```
