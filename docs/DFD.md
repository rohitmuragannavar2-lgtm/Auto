# Data Flow Diagram
```mermaid
flowchart TD
 Owner[Vehicle Owner] --> UI[React Owner Portal]
 Admin[Administrator] --> UI2[React Admin Portal]
 UI --> API[Spring Boot REST API]
 UI2 --> API
 API --> Auth[JWT / Role / Ownership Validation]
 Auth --> Logic[Service Layer]
 Logic --> DB[(MySQL minorproject)]
 Logic --> FS[(Private document folder)]
 DB --> Logic
 FS --> Logic
 Logic --> API
 API --> UI
 API --> UI2
```
