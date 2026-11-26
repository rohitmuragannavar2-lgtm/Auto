# System Architecture
```mermaid
flowchart TD
 A[React + Vite UI] --> B[Axios API Client]
 B --> C[Spring Security JWT Filter]
 C --> D[REST Controllers]
 D --> E[Service / Business Logic]
 E --> F[Spring Data JPA Repositories]
 F --> G[(MySQL: minorproject)]
 H[Flyway Migrations] --> G
 I[Local Private Document Storage] <--> D
```
