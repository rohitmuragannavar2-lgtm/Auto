-- Run in DBeaver after the application has started.
USE minorproject;
SHOW TABLES;
DESCRIBE owners;
DESCRIBE vehicles;
DESCRIBE service_requests;
DESCRIBE appointments;
DESCRIBE service_records;
DESCRIBE test_drives;
DESCRIBE vehicle_documents;
SELECT installed_rank, version, description, success
FROM flyway_schema_history ORDER BY installed_rank;
