
package com.autosphere.controller;

import com.autosphere.model.Owner;
import com.autosphere.model.Vehicle;
import com.autosphere.model.ServiceRecord;

import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.VehicleRepository;
import com.autosphere.repository.ServiceRecordRepository;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
public class ServiceRecordController {

    private final ServiceRecordRepository records;
    private final OwnerRepository owners;
    private final VehicleRepository vehicles;

    public ServiceRecordController(
            ServiceRecordRepository records,
            OwnerRepository owners,
            VehicleRepository vehicles) {
        this.records = records;
        this.owners = owners;
        this.vehicles = vehicles;
    }

    public record Input(
            @NotNull Long vehicleId,
            @NotNull LocalDate serviceDate,
            @NotBlank @Size(max = 500) String description,
            String maintenanceDetails,
            String partsReplaced,
            String remarks,
            String status
    ) {}

    // GET SERVICE RECORDS
    @GetMapping("/service-records")
    public List<ServiceRecord> list(Principal principal) {

        Owner user = getOwner(principal);

        if (isAdmin(user) || isService(user)) {
            return records.findAll();
        }

        return records.findByOwnerIdOrderByServiceDateDesc(user.getId());
    }

    // GET ONE SERVICE RECORD
    @GetMapping("/service-records/{id}")
    public ServiceRecord get(
            @PathVariable Long id,
            Principal principal) {

        Owner user = getOwner(principal);

        ServiceRecord record = records.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Service record not found"));

        checkAccess(record.getOwnerId(), user);

        return record;
    }

    // ADMIN CREATES SERVICE RECORD
    @PostMapping("/admin/service-records")
    public ServiceRecord adminCreate(
            @Valid @RequestBody Input input,
            Principal principal) {

        requireAdmin(getOwner(principal));

        return saveNewRecord(input);
    }

    // SERVICE STAFF CREATES SERVICE RECORD
    @PostMapping("/service-records/service")
    public ServiceRecord serviceCreate(
            @Valid @RequestBody Input input,
            Principal principal) {

        requireService(getOwner(principal));

        return saveNewRecord(input);
    }

    // ADMIN UPDATES SERVICE RECORD
    @PutMapping("/admin/service-records/{id}")
    public ServiceRecord adminUpdate(
            @PathVariable Long id,
            @Valid @RequestBody Input input,
            Principal principal) {

        requireAdmin(getOwner(principal));

        return updateRecord(id, input);
    }

    // SERVICE STAFF UPDATES SERVICE RECORD
    @PutMapping("/service-records/service/{id}")
    public ServiceRecord serviceUpdate(
            @PathVariable Long id,
            @Valid @RequestBody Input input,
            Principal principal) {

        requireService(getOwner(principal));

        return updateRecord(id, input);
    }

    private ServiceRecord saveNewRecord(Input input) {

        validateDate(input.serviceDate());

        Vehicle vehicle = vehicles.findById(input.vehicleId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vehicle not found"));

        ServiceRecord record = new ServiceRecord();

        record.setVehicleId(vehicle.getId());
        record.setOwnerId(vehicle.getOwnerId());
        record.setServiceDate(input.serviceDate());
        record.setDescription(input.description());
        record.setMaintenanceDetails(input.maintenanceDetails());
        record.setPartsReplaced(input.partsReplaced());
        record.setRemarks(input.remarks());
        record.setStatus(
                input.status() == null || input.status().isBlank()
                        ? "COMPLETED"
                        : validateStatus(input.status())
        );

        return records.save(record);
    }

    private ServiceRecord updateRecord(Long id, Input input) {

        validateDate(input.serviceDate());

        ServiceRecord record = records.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Service record not found"));

        Vehicle vehicle = vehicles.findById(input.vehicleId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vehicle not found"));

        record.setOwnerId(vehicle.getOwnerId());
        record.setVehicleId(vehicle.getId());
        record.setServiceDate(input.serviceDate());
        record.setDescription(input.description());
        record.setMaintenanceDetails(input.maintenanceDetails());
        record.setPartsReplaced(input.partsReplaced());
        record.setRemarks(input.remarks());

        if (input.status() != null && !input.status().isBlank()) {
            record.setStatus(validateStatus(input.status()));
        }

        return records.save(record);
    }

    private Owner getOwner(Principal principal) {

        if (principal == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Login required");
        }

        return owners.findByEmail(principal.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Account not found"));
    }

    private boolean isAdmin(Owner owner) {
        return "ADMIN".equalsIgnoreCase(owner.getRole());
    }

    private boolean isService(Owner owner) {
        return "SERVICE".equalsIgnoreCase(owner.getRole());
    }

    private void requireAdmin(Owner owner) {

        if (!isAdmin(owner)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Admin access required");
        }
    }

    private void requireService(Owner owner) {

        if (!isService(owner)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Service staff access required");
        }
    }

    private void checkAccess(Long recordOwnerId, Owner user) {

        if (!isAdmin(user) && !isService(user)
                && !user.getId().equals(recordOwnerId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied");
        }
    }

    private String validateStatus(String status) {

        String value = status.toUpperCase();

        if (!List.of("PENDING", "IN_PROGRESS", "COMPLETED")
                .contains(value)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid service record status");
        }

        return value;
    }

    private void validateDate(LocalDate date) {

        if (date.isAfter(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Service date cannot be in the future");
        }
    }
}
