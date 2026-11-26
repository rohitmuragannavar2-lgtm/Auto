# AutoSphere Operations Expansion (V3)

This additive Flyway migration introduces the persistence layer for the requested one-service-centre modules. Existing V1/V2 data is retained.

## Tables introduced

| Table | Purpose | Primary access intent |
|---|---|---|
| `service_catalog_items` | Vehicle/model-specific labour and part catalogue with editable admin price and warranty terms | Admin manages; Service selects |
| `service_job_items` | Items selected for a service request, quantity, price snapshot and item warranty | Service records; Admin bills |
| `inventory_items` | Stock quantity, reorder level and SKU | Admin manages; Service checks/uses |
| `service_appointments` | Dated service slots and booking status | Owner requests; Admin schedules |
| `service_progress_updates` | Timestamped progress timeline | Service updates; Owner views |
| `vehicle_inspections` | Before/after inspection notes, odometer and photo references | Service creates; Owner views |
| `service_feedback` | Customer rating, review and admin response | Owner submits; Admin responds |
| `owner_notifications` | Service due, booking, warranty and invoice notification records | System/Admin creates; Owner reads |
| `audit_events` | Who changed what and when, including JSON old/new values | Admin review |

## Starter price catalogue

The migration seeds sample Tata Nexon, BMW and Mercedes-Benz items to demonstrate model-specific price bands. These are illustrative project values, not actual dealer quotes. Admin must verify and configure actual prices before issuing customer quotations.

## Apply the migration

The project uses Flyway at `backend/src/main/resources/db/migration`. Start the backend normally:

```bash
cd backend
mvn spring-boot:run
```

Flyway should apply `V3__operations_modules.sql` after V1 and V2. Verify with:

```sql
SELECT version, description, success
FROM flyway_schema_history
ORDER BY installed_rank;

SHOW TABLES;
```

## Important implementation boundary

V3 supplies the database schema and seed catalogue for these modules. It does not by itself create the REST controllers, role-checked workflows, dashboard screens, notification scheduler, stock deduction logic, invoice integration, or audit-writing hooks. Those application-layer pieces must be implemented and tested before describing these modules as fully operational. Existing service request, service record, authentication, vehicle and test-drive flows remain in the project.
