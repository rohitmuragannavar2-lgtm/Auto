
package com.autosphere.controller;

import com.autosphere.model.Appointment;
import com.autosphere.model.Owner;
import com.autosphere.model.ServiceRequest;
import com.autosphere.model.Vehicle;

import com.autosphere.repository.AppointmentRepository;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.ServiceRequestRepository;
import com.autosphere.repository.VehicleRepository;
import com.autosphere.service.NotificationHelper;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final AppointmentRepository appointments;
    private final OwnerRepository owners;
    private final VehicleRepository vehicles;
    private final ServiceRequestRepository serviceRequests;
    private final NotificationHelper notifications;

    public AppointmentController(
            AppointmentRepository appointments,
            OwnerRepository owners,
            VehicleRepository vehicles,
            ServiceRequestRepository serviceRequests,
            NotificationHelper notifications) {

        this.appointments = appointments;
        this.owners = owners;
        this.vehicles = vehicles;
        this.serviceRequests = serviceRequests;
        this.notifications = notifications;
    }

    public record Input(
            @NotNull Long vehicleId,
            @NotNull LocalDate appointmentDate,
            @NotNull LocalTime appointmentTime,
            @NotBlank String serviceType,
            Boolean pickupRequired,
            Boolean dropRequired,
            String pickupAddress,
            String dropAddress
    ) {}

    private Owner getOwner(Principal principal) {
        return owners.findByEmail(principal.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Owner not found"
                ));
    }

    // GET ALL APPOINTMENTS
    @GetMapping
    public List<Appointment> getAll(Principal principal) {

        Owner owner = getOwner(principal);

        if ("ADMIN".equals(owner.getRole())) {
            return appointments.findAll();
        }

        return appointments.findByOwnerIdOrderByAppointmentDateDesc(
                owner.getId()
        );
    }

    // GET APPOINTMENT BY ID
    @GetMapping("/{id}")
    public Appointment getById(
            @PathVariable Long id,
            Principal principal) {

        Owner owner = getOwner(principal);

        Appointment appointment = appointments.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Appointment not found"
                ));

        if (!"ADMIN".equals(owner.getRole())
                && !appointment.getOwnerId().equals(owner.getId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied"
            );
        }

        return appointment;
    }

    // AVAILABLE TIME SLOTS
    @GetMapping("/slots")
    public List<String> getSlots() {

        return List.of(
                "09:00",
                "10:00",
                "11:00",
                "12:00",
                "14:00",
                "15:00",
                "16:00",
                "17:00"
        );
    }

    // CREATE APPOINTMENT
    @PostMapping
    public ResponseEntity<Appointment> create(
            @Valid @RequestBody Input input,
            Principal principal) {

        Owner owner = getOwner(principal);

        if (input.appointmentDate().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Appointment date must be today or later"
            );
        }

        Vehicle vehicle = vehicles.findById(input.vehicleId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vehicle not found"
                ));

        if (!vehicle.getOwnerId().equals(owner.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Vehicle does not belong to you"
            );
        }

        boolean slotTaken =
                appointments.existsByAppointmentDateAndAppointmentTimeAndStatusNot(
                        input.appointmentDate(),
                        input.appointmentTime(),
                        "CANCELLED"
                );

        if (slotTaken) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "That appointment slot is already booked"
            );
        }

        boolean pickup = Boolean.TRUE.equals(input.pickupRequired());
        boolean drop = Boolean.TRUE.equals(input.dropRequired());

        if (pickup && (input.pickupAddress() == null || input.pickupAddress().isBlank())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Pickup address is required when pickup is selected"
            );
        }
        if (drop && (input.dropAddress() == null || input.dropAddress().isBlank())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Drop address is required when drop is selected"
            );
        }

        Appointment appointment = new Appointment();

        appointment.setOwnerId(owner.getId());
        appointment.setVehicleId(vehicle.getId());
        appointment.setAppointmentDate(input.appointmentDate());
        appointment.setAppointmentTime(input.appointmentTime());
        appointment.setServiceType(input.serviceType());

        Appointment saved = appointments.save(appointment);

        if (pickup || drop) {
            ServiceRequest sr = new ServiceRequest();
            sr.setOwnerId(owner.getId());
            sr.setVehicleId(vehicle.getId());
            sr.setServiceType(input.serviceType());
            sr.setDescription("Scheduled via Service Appointment #" + saved.getId()
                    + " on " + input.appointmentDate() + " at " + input.appointmentTime());
            sr.setPreferredDate(input.appointmentDate());
            sr.setStatus("PENDING");
            sr.setPickupRequired(pickup);
            sr.setDropRequired(drop);
            sr.setPickupAddress(pickup ? input.pickupAddress().trim() : null);
            sr.setDropAddress(drop ? input.dropAddress().trim() : null);
            sr.setPickupLat(pickup ? 13.0036 : null);
            sr.setPickupLng(pickup ? 77.6226 : null);
            sr.setDropLat(drop ? 13.0036 : null);
            sr.setDropLng(drop ? 77.6226 : null);
            sr.setCurrentLat(12.9716);
            sr.setCurrentLng(77.5946);
            sr.setTrackingStage("BOOKED");
            ServiceRequest savedSr = serviceRequests.save(sr);

            notifications.notifyWorkshopTeam(
                    vehicle.getId(),
                    "PICKUP",
                    "New appointment with pickup/drop (#" + savedSr.getId() + ")",
                    owner.getName() + " booked " + input.serviceType() + " on " + input.appointmentDate()
                            + " with " + (pickup ? "Pickup (" + input.pickupAddress() + ")" : "")
                            + (pickup && drop ? " & " : "")
                            + (drop ? "Drop (" + input.dropAddress() + ")" : "")
                            + ". Assign authorized person and issue passkeys."
            );
            notifications.notifyUser(
                    owner.getId(),
                    vehicle.getId(),
                    "PICKUP",
                    "Appointment & pickup/drop booked (#" + savedSr.getId() + ")",
                    "Your service appointment and vehicle pickup/drop request are confirmed. Admin will assign your driver and issue your handover passkey shortly."
            );
        } else {
            notifications.notifyWorkshopTeam(
                    vehicle.getId(),
                    "APPOINTMENT",
                    "New service appointment (#" + saved.getId() + ")",
                    owner.getName() + " scheduled " + input.serviceType() + " for "
                            + input.appointmentDate() + " at " + input.appointmentTime() + "."
            );
            notifications.notifyUser(
                    owner.getId(),
                    vehicle.getId(),
                    "APPOINTMENT",
                    "Service appointment requested (#" + saved.getId() + ")",
                    "Your " + input.serviceType() + " appointment for " + input.appointmentDate() + " at " + input.appointmentTime() + " is pending confirmation."
            );
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // UPDATE APPOINTMENT
    @PutMapping("/{id}")
    public Appointment update(
            @PathVariable Long id,
            @Valid @RequestBody Input input,
            Principal principal) {

        Owner owner = getOwner(principal);

        Appointment appointment = getById(id, principal);

        if (!"ADMIN".equals(owner.getRole())
                && !appointment.getOwnerId().equals(owner.getId())) {

            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }

        if (input.appointmentDate().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Appointment date must be today or later"
            );
        }

        boolean slotTaken =
                appointments.existsByAppointmentDateAndAppointmentTimeAndStatusNotAndIdNot(
                        input.appointmentDate(),
                        input.appointmentTime(),
                        "CANCELLED",
                        id
                );

        if (slotTaken) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "That appointment slot is already booked"
            );
        }

        appointment.setAppointmentDate(input.appointmentDate());
        appointment.setAppointmentTime(input.appointmentTime());
        appointment.setServiceType(input.serviceType());

        return appointments.save(appointment);
    }

    // CANCEL APPOINTMENT
    @PutMapping("/{id}/cancel")
    public Appointment cancel(
            @PathVariable Long id,
            Principal principal) {

        Owner owner = getOwner(principal);

        Appointment appointment = getById(id, principal);

        if (!"PENDING".equals(appointment.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only pending appointments can be cancelled"
            );
        }

        appointment.setStatus("CANCELLED");

        return appointments.save(appointment);
    }
}
