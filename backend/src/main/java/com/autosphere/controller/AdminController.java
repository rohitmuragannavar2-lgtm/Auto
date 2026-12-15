
package com.autosphere.controller;

import com.autosphere.model.*;
import com.autosphere.repository.*;
import com.autosphere.service.NotificationHelper;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final OwnerRepository owners;
    private final VehicleRepository vehicles;
    private final ServiceRequestRepository requests;
    private final AppointmentRepository appointments;
    private final ServiceRecordRepository records;
    private final VehicleDocumentRepository documents;
    private final TestDriveRepository testDrives;
    private final NotificationHelper notifications;

    public AdminController(
            OwnerRepository owners,
            VehicleRepository vehicles,
            ServiceRequestRepository requests,
            AppointmentRepository appointments,
            ServiceRecordRepository records,
            VehicleDocumentRepository documents,
            TestDriveRepository testDrives,
            NotificationHelper notifications) {

        this.owners = owners;
        this.vehicles = vehicles;
        this.requests = requests;
        this.appointments = appointments;
        this.records = records;
        this.documents = documents;
        this.testDrives = testDrives;
        this.notifications = notifications;
    }

    // ADMIN DASHBOARD STATISTICS
    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {

        return Map.of(
                "owners", owners.countByRole("OWNER"),
                "vehicles", vehicles.count(),
                "serviceRequests", requests.count(),
                "pendingRequests", requests.countByStatus("PENDING"),
                "approvedRequests", requests.countByStatus("APPROVED"),
                "completedServices", requests.countByStatus("COMPLETED"),
                "appointments", appointments.count(),
                "upcomingAppointments",
                appointments.countByAppointmentDateGreaterThanEqual(
                        java.time.LocalDate.now()
                ),
                "testDrives", testDrives.count()
        );
    }

    // OWNER DTO
    public record OwnerView(
            Long id,
            String name,
            String email,
            String phone,
            java.time.LocalDateTime createdAt
    ) {}

    // GET ALL OWNERS
    @GetMapping("/owners")
    public List<OwnerView> owners() {

        return owners.findAll()
                .stream()
                .filter(owner ->
                        "OWNER".equals(owner.getRole()))
                .map(owner -> new OwnerView(
                        owner.getId(),
                        owner.getName(),
                        owner.getEmail(),
                        owner.getPhone(),
                        owner.getCreatedAt()
                ))
                .toList();
    }

    // GET ALL VEHICLES
    @GetMapping("/vehicles")
    public List<Vehicle> vehicles() {
        return vehicles.findAll();
    }

    // UPDATE SERVICE REQUEST
    @PutMapping("/service-requests/{id}")
    public ServiceRequest updateRequest(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {

        ServiceRequest request = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Service request not found"
                ));

        String status = body.get("status");

        if (status == null || !List.of(
                "PENDING",
                "APPROVED",
                "IN_SERVICE",
                "COMPLETED",
                "REJECTED",
                "CANCELLED"
        ).contains(status)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid service request status"
            );
        }

        request.setStatus(status);

        if ("IN_SERVICE".equals(status)) {
            request.setTrackingStage("IN_SERVICE");
        } else if ("COMPLETED".equals(status) && !Boolean.TRUE.equals(request.getDropRequired())) {
            request.setTrackingStage("DELIVERED");
        }

        if (body.containsKey("adminNote")) {
            request.setAdminNote(body.get("adminNote"));
        }

        ServiceRequest saved = requests.save(request);

        notifications.notifyUser(
                saved.getOwnerId(),
                saved.getVehicleId(),
                "SERVICE_STATUS",
                "Service request #" + saved.getId() + " " + status.replace('_', ' '),
                "Admin updated your service request #" + saved.getId() + " status to " + status.replace('_', ' ')
                        + (saved.getAdminNote() != null && !saved.getAdminNote().isBlank() ? ". Note: " + saved.getAdminNote() : ".")
        );

        return saved;
    }

    // UPDATE APPOINTMENT
    @PutMapping("/appointments/{id}")
    public Appointment updateAppointment(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {

        Appointment appointment = appointments.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Appointment not found"
                ));

        String status = body.get("status");

        if (status == null || !List.of(
                "PENDING",
                "CONFIRMED",
                "COMPLETED",
                "CANCELLED"
        ).contains(status)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid appointment status"
            );
        }

        appointment.setStatus(status);

        if (body.containsKey("appointmentDate")) {
            appointment.setAppointmentDate(
                    java.time.LocalDate.parse(
                            body.get("appointmentDate")
                    )
            );
        }

        if (body.containsKey("appointmentTime")) {
            appointment.setAppointmentTime(
                    java.time.LocalTime.parse(
                            body.get("appointmentTime")
                    )
            );
        }

        return appointments.save(appointment);
    }

    // GET ALL SERVICE REQUESTS
    @GetMapping("/service-requests")
    public List<ServiceRequest> requests() {
        return requests.findAll();
    }

    // GET ALL APPOINTMENTS
    @GetMapping("/appointments")
    public List<Appointment> appointments() {
        return appointments.findAll();
    }

    // GET ALL SERVICE RECORDS
    @GetMapping("/service-records")
    public List<ServiceRecord> serviceRecords() {
        return records.findAll();
    }

    // GET ALL DOCUMENTS
    @GetMapping("/documents")
    public List<VehicleDocument> docs() {
        return documents.findAll();
    }

    // GET ALL TEST DRIVES
    @GetMapping("/test-drives")
    public List<TestDrive> testDrives() {
        return testDrives.findAll();
    }

    // UPDATE TEST DRIVE
    @PutMapping("/test-drives/{id}")
    public TestDrive updateTestDrive(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {

        TestDrive testDrive = testDrives.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Test drive not found"
                ));

        String status = body.get("status");

        if (status == null || !List.of(
                "PENDING",
                "CONFIRMED",
                "COMPLETED",
                "CANCELLED"
        ).contains(status)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid test drive status"
            );
        }

        testDrive.setStatus(status);

        return testDrives.save(testDrive);
    }
}
