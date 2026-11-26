# Service Request Activity
```mermaid
flowchart TD
 A([Start]) --> B[Owner signs in]
 B --> C[Select registered vehicle]
 C --> D[Enter service type and issue]
 D --> E{Valid and owned vehicle?}
 E -- No --> F[Show validation error] --> D
 E -- Yes --> G[Save request as PENDING]
 G --> H[Admin reviews request]
 H --> I{Decision}
 I -- Reject --> J[REJECTED]
 I -- Approve --> K[APPROVED]
 K --> L[Vehicle enters workshop]
 L --> M[IN_SERVICE]
 M --> N[Complete work and create service record]
 N --> O[COMPLETED]
 J --> P([End])
 O --> P
```
