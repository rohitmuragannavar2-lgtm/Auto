# Service Request Sequence
```mermaid
sequenceDiagram
 actor Owner
 participant UI as React UI
 participant API as Spring REST API
 participant Sec as JWT / Ownership Check
 participant Svc as Service Layer
 participant DB as MySQL
 Owner->>UI: Submit service request
 UI->>API: POST /api/service-requests + JWT
 API->>Sec: Validate token and owner
 Sec-->>API: Authenticated owner
 API->>Svc: Validate vehicle ownership and date
 Svc->>DB: Insert request (PENDING)
 DB-->>Svc: Request ID
 Svc-->>API: Saved request
 API-->>UI: 201 Created
 UI-->>Owner: Show request status
```
