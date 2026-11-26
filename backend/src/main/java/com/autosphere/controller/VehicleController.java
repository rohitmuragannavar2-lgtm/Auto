
package com.autosphere.controller;

import com.autosphere.model.*;
import com.autosphere.repository.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/vehicles")
public class VehicleController {

    private final VehicleRepository vehicles;
    private final OwnerRepository owners;
    private final ServiceRecordRepository records;

    public VehicleController(
            VehicleRepository vehicles,
            OwnerRepository owners,
            ServiceRecordRepository records) {

        this.vehicles = vehicles;
        this.owners = owners;
        this.records = records;
    }

    public record VehicleInput(
            @NotBlank String make,
            @NotBlank String modelName,
            Integer modelYear,
            @NotBlank String registrationNumber,
            String vin,
            String colour,
            String fuelType,
            String transmission,
            @Min(0) Integer mileageKm,
            LocalDate purchaseDate,
            LocalDate nextServiceDate,
            String warrantyStatus
    ) {}

    private Owner owner(Principal principal) {

        return owners.findByEmail(principal.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    // GET ALL VEHICLES
    // ADMIN AND SERVICE: All vehicles
    // OWNER: Own vehicles
    @GetMapping
    public List<Vehicle> mine(Principal principal) {

        Owner user = owner(principal);

        if (isAdmin(user) || isService(user)) {
            return vehicles.findAll();
        }

        return vehicles.findByOwnerId(user.getId());
    }

    // GET VEHICLE BY ID
    @GetMapping("/{id}")
    public Vehicle get(
            @PathVariable Long id,
            Principal principal) {

        Vehicle vehicle = findVehicle(id);

        checkAccess(vehicle, principal);

        return vehicle;
    }

    // GET VEHICLE SERVICE HISTORY
    @GetMapping("/{id}/history")
    public List<ServiceRecord> history(
            @PathVariable Long id,
            Principal principal) {

        Vehicle vehicle = findVehicle(id);

        checkAccess(vehicle, principal);

        return records.findAll()
                .stream()
                .filter(record ->
                        record.getVehicleId().equals(id))
                .toList();
    }

    // ADD VEHICLE
    @PostMapping
    public ResponseEntity<Vehicle> add(
            @Valid @RequestBody VehicleInput input,
            Principal principal) {

        Owner user = owner(principal);

        if (!isOwner(user)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only vehicle owners can add vehicles"
            );
        }

        Vehicle vehicle = map(input);

        vehicle.setOwnerId(user.getId());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(vehicles.save(vehicle));
    }

    // UPDATE VEHICLE
    @PutMapping("/{id}")
    public Vehicle update(
            @PathVariable Long id,
            @Valid @RequestBody VehicleInput input,
            Principal principal) {

        Owner user = owner(principal);

        Vehicle existing = findVehicle(id);

        checkAccess(existing, principal);

        if (!isAdmin(user) && !isOwner(user)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot update this vehicle"
            );
        }

        Vehicle updated = map(input);

        updated.setId(id);
        updated.setOwnerId(existing.getOwnerId());

        return vehicles.save(updated);
    }

    // DELETE VEHICLE
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            Principal principal) {

        Owner user = owner(principal);

        Vehicle vehicle = findVehicle(id);

        checkAccess(vehicle, principal);

        if (!isAdmin(user) && !isOwner(user)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot delete this vehicle"
            );
        }

        vehicles.delete(vehicle);

        return ResponseEntity.noContent().build();
    }

    private Vehicle findVehicle(Long id) {

        return vehicles.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vehicle not found"
                ));
    }

    private boolean isAdmin(Owner user) {
        return "ADMIN".equalsIgnoreCase(user.getRole());
    }

    private boolean isService(Owner user) {
        return "SERVICE".equalsIgnoreCase(user.getRole());
    }

    private boolean isOwner(Owner user) {
        return "OWNER".equalsIgnoreCase(user.getRole());
    }

    private void checkAccess(Vehicle vehicle, Principal principal) {

        Owner user = owner(principal);

        if (!isAdmin(user)
                && !isService(user)
                && !vehicle.getOwnerId().equals(user.getId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied"
            );
        }
    }

    private Vehicle map(VehicleInput input) {

        Vehicle vehicle = new Vehicle();

        vehicle.setMake(input.make());
        vehicle.setModelName(input.modelName());
        vehicle.setModelYear(input.modelYear());

        vehicle.setRegistrationNumber(
                input.registrationNumber()
                        .trim()
                        .toUpperCase()
        );

        vehicle.setVin(
                input.vin() == null || input.vin().isBlank()
                        ? null
                        : input.vin().trim().toUpperCase()
        );

        vehicle.setColour(input.colour());
        vehicle.setFuelType(input.fuelType());
        vehicle.setTransmission(input.transmission());

        vehicle.setMileageKm(
                input.mileageKm() == null
                        ? 0
                        : input.mileageKm()
        );

        vehicle.setPurchaseDate(input.purchaseDate());
        vehicle.setNextServiceDate(input.nextServiceDate());
        vehicle.setWarrantyStatus(input.warrantyStatus());

        return vehicle;
    }
}
