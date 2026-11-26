# Class Diagram
```mermaid
classDiagram
 class Owner {Long id; String name; String email; String passwordHash; String phone; String role}
 class Vehicle {Long id; Long ownerId; String make; String modelName; String registrationNumber; String vin; Integer mileageKm}
 class ServiceRequest {Long id; Long ownerId; Long vehicleId; String serviceType; String description; String status}
 class Appointment {Long id; Long ownerId; Long vehicleId; LocalDate appointmentDate; LocalTime appointmentTime; String status}
 class ServiceRecord {Long id; Long ownerId; Long vehicleId; LocalDate serviceDate; String description; String partsReplaced}
 class VehicleDocument {Long id; Long ownerId; Long vehicleId; String documentType; String filePath}
 class TestDrive {Long id; Long ownerId; String modelSlug; String customerName; LocalDate preferredDate; String status}
 Owner "1" --> "*" Vehicle
 Owner "1" --> "*" ServiceRequest
 Vehicle "1" --> "*" ServiceRequest
 Owner "1" --> "*" Appointment
 Vehicle "1" --> "*" Appointment
 Vehicle "1" --> "*" ServiceRecord
 Vehicle "1" --> "*" VehicleDocument
 Owner "0..1" --> "*" TestDrive
```
