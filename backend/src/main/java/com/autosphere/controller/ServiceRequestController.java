
package com.autosphere.controller;

import com.autosphere.model.Owner;
import com.autosphere.model.Vehicle;
import com.autosphere.model.ServiceRequest;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.VehicleRepository;
import com.autosphere.repository.ServiceRequestRepository;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/service-requests")
public class ServiceRequestController {

    private final ServiceRequestRepository requests;
    private final OwnerRepository owners;
    private final VehicleRepository vehicles;

    public ServiceRequestController(
            ServiceRequestRepository requests,
            OwnerRepository owners,
            VehicleRepository vehicles) {
        this.requests = requests;
        this.owners = owners;
        this.vehicles = vehicles;
    }

    public record Input(
            @NotNull Long vehicleId,
            @NotBlank String serviceType,
            String description,
            LocalDate preferredDate
    ) {}

    public record StatusInput(@NotBlank String status) {}

    private Owner getOwner(Principal principal) {
        if (principal == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Login required");
        }

        return owners.findByEmail(principal.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Account not found"));
    }

    private boolean isAdmin(Owner owner) {
        return "ADMIN".equalsIgnoreCase(owner.getRole());
    }

    private boolean isService(Owner owner) {
        return "SERVICE".equalsIgnoreCase(owner.getRole());
    }

    @GetMapping
    public List<ServiceRequest> getAll(Principal principal) {
        Owner owner = getOwner(principal);

        if (isAdmin(owner) || isService(owner)) {
            return requests.findAll();
        }

        return requests.findByOwnerIdOrderByCreatedAtDesc(owner.getId());
    }

    @GetMapping("/{id}")
    public ServiceRequest getById(
            @PathVariable Long id,
            Principal principal) {

        Owner owner = getOwner(principal);

        ServiceRequest request = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Request not found"));

        if (!isAdmin(owner) && !isService(owner)
                && !request.getOwnerId().equals(owner.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Access denied");
        }

        return request;
    }

    @PostMapping
    public ResponseEntity<ServiceRequest> create(
            @Valid @RequestBody Input input,
            Principal principal) {

        Owner owner = getOwner(principal);

        if (!"OWNER".equalsIgnoreCase(owner.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only customers can create service requests");
        }

        validateDate(input.preferredDate());

        Vehicle vehicle = vehicles.findById(input.vehicleId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Vehicle not found"));

        if (!owner.getId().equals(vehicle.getOwnerId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Vehicle does not belong to you");
        }

        ServiceRequest request = new ServiceRequest();
        request.setOwnerId(owner.getId());
        request.setVehicleId(vehicle.getId());
        request.setServiceType(input.serviceType());
        request.setDescription(input.description());
        request.setPreferredDate(input.preferredDate());
        request.setStatus("PENDING");

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(requests.save(request));
    }

    // Customer can edit only their own pending request.
    @PutMapping("/{id}")
    public ServiceRequest update(
            @PathVariable Long id,
            @Valid @RequestBody Input input,
            Principal principal) {

        Owner owner = getOwner(principal);
        ServiceRequest request = getById(id, principal);

        if (!"OWNER".equalsIgnoreCase(owner.getRole())
                || !request.getOwnerId().equals(owner.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Access denied");
        }

        if (!"PENDING".equals(request.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only pending requests can be updated");
        }

        validateDate(input.preferredDate());

        Vehicle vehicle = vehicles.findById(input.vehicleId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Vehicle not found"));

        if (!owner.getId().equals(vehicle.getOwnerId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Vehicle does not belong to you");
        }

        request.setVehicleId(vehicle.getId());
        request.setServiceType(input.serviceType());
        request.setDescription(input.description());
        request.setPreferredDate(input.preferredDate());

        return requests.save(request);
    }

    // Admin can update any status.
    @PutMapping("/admin/{id}")
    public ServiceRequest adminUpdate(
            @PathVariable Long id,
            @RequestBody StatusInput input,
            Principal principal) {

        Owner owner = getOwner(principal);
        requireAdmin(owner);

        ServiceRequest request = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Request not found"));

        request.setStatus(validateStatus(input.status()));

        return requests.save(request);
    }

    // Service staff can update work status.
    @PutMapping("/service/{id}/status")
    public ServiceRequest serviceUpdateStatus(
            @PathVariable Long id,
            @Valid @RequestBody StatusInput input,
            Principal principal) {

        Owner owner = getOwner(principal);
        requireService(owner);

        ServiceRequest request = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Request not found"));

        String newStatus = validateStatus(input.status());

        if (!List.of("APPROVED", "IN_SERVICE", "COMPLETED")
                .contains(request.getStatus())
                || !List.of("IN_SERVICE", "COMPLETED")
                .contains(newStatus)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Service staff can only move approved work to IN_SERVICE or COMPLETED");
        }

        request.setStatus(newStatus);

        return requests.save(request);
    }

    @PutMapping("/{id}/cancel")
    public ServiceRequest cancel(
            @PathVariable Long id,
            Principal principal) {

        Owner owner = getOwner(principal);
        ServiceRequest request = getById(id, principal);

        if (!"OWNER".equalsIgnoreCase(owner.getRole())
                || !request.getOwnerId().equals(owner.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Access denied");
        }

        if (!"PENDING".equals(request.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only pending requests can be cancelled");
        }

        request.setStatus("CANCELLED");

        return requests.save(request);
    }

    private void requireAdmin(Owner owner) {
        if (!isAdmin(owner)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Admin access required");
        }
    }

    private void requireService(Owner owner) {
        if (!isService(owner)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Service access required");
        }
    }

    private String validateStatus(String status) {
        if (status == null || !List.of(
                "PENDING", "APPROVED", "IN_SERVICE",
                "COMPLETED", "REJECTED", "CANCELLED"
        ).contains(status.toUpperCase())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid status");
        }

        return status.toUpperCase();
    }

    private void validateDate(LocalDate date) {
        if (date != null && date.isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Date cannot be in the past");
        }
    }
}
