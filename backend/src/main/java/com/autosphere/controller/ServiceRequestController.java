
package com.autosphere.controller;

import com.autosphere.model.Owner;
import com.autosphere.model.Vehicle;
import com.autosphere.model.ServiceRequest;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.VehicleRepository;
import com.autosphere.repository.ServiceRequestRepository;
import com.autosphere.service.NotificationHelper;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/service-requests")
public class ServiceRequestController {

    private final ServiceRequestRepository requests;
    private final OwnerRepository owners;
    private final VehicleRepository vehicles;
    private final JdbcTemplate database;
    private final NotificationHelper notifications;

    public ServiceRequestController(
            ServiceRequestRepository requests,
            OwnerRepository owners,
            VehicleRepository vehicles,
            JdbcTemplate database,
            NotificationHelper notifications) {
        this.requests = requests;
        this.owners = owners;
        this.vehicles = vehicles;
        this.database = database;
        this.notifications = notifications;
    }

    public record ItemSelection(
            @NotNull Long catalogItemId,
            Integer quantity
    ) {}

    public record Input(
            @NotNull Long vehicleId,
            @NotBlank String serviceType,
            String description,
            LocalDate preferredDate,
            Boolean pickupRequired,
            Boolean dropRequired,
            String pickupAddress,
            String dropAddress,
            Double pickupLat,
            Double pickupLng,
            Double dropLat,
            Double dropLng,
            List<ItemSelection> selectedItems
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

        List<ServiceRequest> list = requests.findByOwnerIdOrderByCreatedAtDesc(owner.getId());
        list.forEach(r -> r.setDriverPasskey(null));
        return list;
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

        if (!isAdmin(owner) && !isService(owner)) {
            request.setDriverPasskey(null);
        }

        return request;
    }

    @PostMapping
    @Transactional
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

        boolean pickup = Boolean.TRUE.equals(input.pickupRequired());
        boolean drop = Boolean.TRUE.equals(input.dropRequired());

        if (pickup && (input.pickupAddress() == null || input.pickupAddress().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pickup address is required when pickup is enabled");
        }
        if (drop && (input.dropAddress() == null || input.dropAddress().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Drop address is required when drop is enabled");
        }

        ServiceRequest request = new ServiceRequest();
        request.setOwnerId(owner.getId());
        request.setVehicleId(vehicle.getId());
        request.setServiceType(input.serviceType());
        request.setDescription(input.description());
        request.setPreferredDate(input.preferredDate());
        request.setStatus("PENDING");
        request.setPickupRequired(pickup);
        request.setDropRequired(drop);
        request.setPickupAddress(input.pickupAddress());
        request.setDropAddress(input.dropAddress());
        request.setPickupLat(input.pickupLat() != null ? input.pickupLat() : (pickup ? 13.0036 : null));
        request.setPickupLng(input.pickupLng() != null ? input.pickupLng() : (pickup ? 77.6226 : null));
        request.setDropLat(input.dropLat() != null ? input.dropLat() : (drop ? 13.0036 : null));
        request.setDropLng(input.dropLng() != null ? input.dropLng() : (drop ? 77.6226 : null));
        request.setCurrentLat(12.9716);
        request.setCurrentLng(77.5946);
        request.setTrackingStage("BOOKED");

        ServiceRequest saved = requests.save(request);

        BigDecimal estimatedTotal = BigDecimal.ZERO;
        if (input.selectedItems() != null && !input.selectedItems().isEmpty()) {
            for (ItemSelection selection : input.selectedItems()) {
                int qty = selection.quantity() == null ? 1 : Math.max(1, selection.quantity());
                Map<String, Object> cat = database.queryForMap(
                        "SELECT id, unit_price, warranty_days, warranty_km FROM service_catalog_items WHERE id = ?",
                        selection.catalogItemId()
                );
                BigDecimal unitPrice = new BigDecimal(String.valueOf(cat.get("unit_price")));
                estimatedTotal = estimatedTotal.add(unitPrice.multiply(BigDecimal.valueOf(qty)));

                database.update(
                        """
                        INSERT INTO service_job_items (
                            service_request_id, catalog_item_id, quantity, unit_price_at_time,
                            warranty_days, warranty_km, item_status, added_by
                        )
                        VALUES (?, ?, ?, ?, ?, ?, 'REQUESTED', ?)
                        """,
                        saved.getId(),
                        selection.catalogItemId(),
                        qty,
                        unitPrice,
                        cat.get("warranty_days"),
                        cat.get("warranty_km"),
                        owner.getId()
                );
            }
            saved.setEstimatedTotal(estimatedTotal);
            saved = requests.save(saved);
        }

        String pickupText = pickup || drop
                ? " Pickup/Drop requested (" + (pickup ? "Pickup" : "") + (pickup && drop ? " & " : "") + (drop ? "Drop" : "") + ")."
                : "";
        String partsText = estimatedTotal.signum() > 0 ? " Selected parts/services estimate: ₹" + estimatedTotal + "." : "";

        notifications.notifyWorkshopTeam(
                vehicle.getId(),
                "SERVICE_BOOKING",
                "New service request #" + saved.getId(),
                owner.getName() + " booked " + input.serviceType() + " for "
                        + vehicle.getMake() + " " + vehicle.getModelName()
                        + " (" + vehicle.getRegistrationNumber() + ")." + pickupText + partsText
        );
        notifications.notifyUser(
                owner.getId(),
                vehicle.getId(),
                "SERVICE_BOOKING",
                "Service booking received (#" + saved.getId() + ")",
                "Your " + input.serviceType() + " booking is submitted." + pickupText + partsText
        );

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(saved);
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
        if ("IN_SERVICE".equals(newStatus)) {
            request.setTrackingStage("IN_SERVICE");
        } else if ("COMPLETED".equals(newStatus) && !Boolean.TRUE.equals(request.getDropRequired())) {
            request.setTrackingStage("DELIVERED");
        }

        ServiceRequest saved = requests.save(request);

        notifications.notifyUser(
                saved.getOwnerId(),
                saved.getVehicleId(),
                "SERVICE_STATUS",
                "Workshop update on Request #" + saved.getId(),
                "Service staff updated your vehicle status to " + newStatus.replace('_', ' ') + "."
        );
        notifications.notifyRole(
                "ADMIN",
                saved.getVehicleId(),
                "SERVICE_STATUS",
                "Service status updated (#" + saved.getId() + ")",
                owner.getName() + " updated Request #" + saved.getId() + " to " + newStatus.replace('_', ' ') + "."
        );

        return saved;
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
