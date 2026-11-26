
package com.autosphere.controller;

import com.autosphere.model.Appointment;
import com.autosphere.model.Owner;
import com.autosphere.model.Vehicle;

import com.autosphere.repository.AppointmentRepository;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.VehicleRepository;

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

    public AppointmentController(
            AppointmentRepository appointments,
            OwnerRepository owners,
            VehicleRepository vehicles) {

        this.appointments = appointments;
        this.owners = owners;
        this.vehicles = vehicles;
    }

    public record Input(
            @NotNull Long vehicleId,
            @NotNull LocalDate appointmentDate,
            @NotNull LocalTime appointmentTime,
            @NotBlank String serviceType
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

        Appointment appointment = new Appointment();

        appointment.setOwnerId(owner.getId());
        appointment.setVehicleId(vehicle.getId());
        appointment.setAppointmentDate(input.appointmentDate());
        appointment.setAppointmentTime(input.appointmentTime());
        appointment.setServiceType(input.serviceType());

        Appointment saved = appointments.save(appointment);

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
