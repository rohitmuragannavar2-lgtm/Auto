package com.autosphere.controller;

import com.autosphere.model.Owner;
import com.autosphere.model.ServiceRequest;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.ServiceRequestRepository;
import com.autosphere.service.NotificationHelper;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.security.Principal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class ServiceCatalogAndWarrantyController {

    private final JdbcTemplate database;
    private final OwnerRepository owners;
    private final ServiceRequestRepository requests;
    private final NotificationHelper notifications;

    public ServiceCatalogAndWarrantyController(
            JdbcTemplate database,
            OwnerRepository owners,
            ServiceRequestRepository requests,
            NotificationHelper notifications
    ) {
        this.database = database;
        this.owners = owners;
        this.requests = requests;
        this.notifications = notifications;
    }

    private Owner getAccount(Principal principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Login required");
        }
        return owners.findByEmail(principal.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
    }

    private boolean isAdminOrService(Owner user) {
        String role = String.valueOf(user.getRole()).toUpperCase(Locale.ROOT);
        return "ADMIN".equals(role) || "SERVICE".equals(role);
    }

    private void requireAdmin(Owner user) {
        if (!"ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required");
        }
    }

    @GetMapping("/catalog")
    public List<Map<String, Object>> catalog(
            @RequestParam(required = false) String make,
            @RequestParam(required = false) String modelName,
            @RequestParam(required = false) String category
    ) {
        StringBuilder sql = new StringBuilder(
                """
                SELECT id,
                       make,
                       model_name AS modelName,
                       category,
                       item_name AS itemName,
                       description,
                       unit_price AS unitPrice,
                       warranty_days AS warrantyDays,
                       warranty_km AS warrantyKm,
                       image_url AS imageUrl,
                       active
                FROM service_catalog_items
                WHERE active = TRUE
                """
        );
        List<Object> params = new ArrayList<>();

        if (make != null && !make.isBlank()) {
            sql.append(" AND (UPPER(make) = 'ALL' OR UPPER(make) = UPPER(?))");
            params.add(make.trim());
        }
        if (modelName != null && !modelName.isBlank()) {
            sql.append(" AND (UPPER(model_name) = 'ALL' OR UPPER(model_name) = UPPER(?))");
            params.add(modelName.trim());
        }
        if (category != null && !category.isBlank()) {
            sql.append(" AND UPPER(category) = UPPER(?)");
            params.add(category.trim());
        }

        sql.append(" ORDER BY CASE WHEN make = 'ALL' THEN 0 ELSE 1 END, category, item_name");
        return database.queryForList(sql.toString(), params.toArray());
    }

    @PostMapping("/admin/catalog")
    public Map<String, Object> createCatalogItem(
            @RequestBody Map<String, Object> body,
            Principal principal
    ) {
        requireAdmin(getAccount(principal));

        String itemName = String.valueOf(body.getOrDefault("itemName", "")).trim();
        if (itemName.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "itemName is required");
        }
        String category = String.valueOf(body.getOrDefault("category", "PART")).toUpperCase(Locale.ROOT);
        String make = String.valueOf(body.getOrDefault("make", "ALL")).trim();
        String modelName = String.valueOf(body.getOrDefault("modelName", "ALL")).trim();
        String description = String.valueOf(body.getOrDefault("description", "")).trim();
        String imageUrl = String.valueOf(body.getOrDefault("imageUrl", "/parts/periodic-service.svg")).trim();
        BigDecimal unitPrice = new BigDecimal(String.valueOf(body.getOrDefault("unitPrice", "0")));
        int warrantyDays = Integer.parseInt(String.valueOf(body.getOrDefault("warrantyDays", "365")));
        Object kmObj = body.get("warrantyKm");
        Integer warrantyKm = (kmObj == null || String.valueOf(kmObj).isBlank())
                ? null
                : Integer.valueOf(String.valueOf(kmObj));

        database.update(
                """
                INSERT INTO service_catalog_items
                    (make, model_name, category, item_name, description, unit_price, warranty_days, warranty_km, image_url)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                make, modelName, category, itemName, description, unitPrice, warrantyDays, warrantyKm, imageUrl
        );
        Long id = database.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        return Map.of("id", id, "itemName", itemName, "message", "Catalog item added");
    }

    @GetMapping("/service-requests/{id}/items")
    public List<Map<String, Object>> getRequestItems(
            @PathVariable Long id,
            Principal principal
    ) {
        Owner user = getAccount(principal);
        ServiceRequest sr = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service request not found"));

        if (!isAdminOrService(user) && !sr.getOwnerId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }

        return database.queryForList(
                """
                SELECT sji.id,
                       sji.service_request_id AS serviceRequestId,
                       sji.catalog_item_id AS catalogItemId,
                       sci.item_name AS itemName,
                       sci.category,
                       sci.description,
                       sci.image_url AS imageUrl,
                       sji.quantity,
                       sji.unit_price_at_time AS unitPriceAtTime,
                       (sji.quantity * sji.unit_price_at_time) AS lineTotal,
                       sji.warranty_days AS warrantyDays,
                       sji.warranty_km AS warrantyKm,
                       sji.installed_at AS installedAt,
                       sji.warranty_expires_at AS warrantyExpiresAt,
                       sji.item_status AS itemStatus,
                       sji.warranty_claim_reason AS warrantyClaimReason,
                       sji.warranty_claimed_at AS warrantyClaimedAt,
                       sji.warranty_resolved_at AS warrantyResolvedAt,
                       sji.warranty_resolution_note AS warrantyResolutionNote,
                       sji.is_free_replacement AS isFreeReplacement,
                       sji.created_at AS createdAt
                FROM service_job_items sji
                JOIN service_catalog_items sci ON sci.id = sji.catalog_item_id
                WHERE sji.service_request_id = ?
                ORDER BY sji.id ASC
                """,
                id
        );
    }

    @PostMapping("/service-requests/{id}/items")
    @Transactional
    public Map<String, Object> addItemsToRequest(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            Principal principal
    ) {
        Owner user = getAccount(principal);
        ServiceRequest sr = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service request not found"));

        if (!isAdminOrService(user) && !sr.getOwnerId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }

        Object rawItems = body.get("items");
        if (!(rawItems instanceof List<?> items) || items.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide at least one item");
        }

        for (Object raw : items) {
            if (!(raw instanceof Map<?, ?> itemMap)) continue;
            Long catalogItemId = Long.valueOf(String.valueOf(itemMap.get("catalogItemId")));
            int quantity = itemMap.get("quantity") == null
                    ? 1
                    : Math.max(1, Integer.parseInt(String.valueOf(itemMap.get("quantity"))));

            Map<String, Object> cat = database.queryForMap(
                    "SELECT id, unit_price, warranty_days, warranty_km FROM service_catalog_items WHERE id = ?",
                    catalogItemId
            );

            database.update(
                    """
                    INSERT INTO service_job_items (
                        service_request_id, catalog_item_id, quantity, unit_price_at_time,
                        warranty_days, warranty_km, item_status, added_by
                    )
                    VALUES (?, ?, ?, ?, ?, ?, 'REQUESTED', ?)
                    """,
                    id,
                    catalogItemId,
                    quantity,
                    cat.get("unit_price"),
                    cat.get("warranty_days"),
                    cat.get("warranty_km"),
                    user.getId()
            );
        }

        BigDecimal estimatedTotal = recalculateEstimatedTotal(id);

        notifications.notifyWorkshopTeam(
                sr.getVehicleId(),
                "PARTS",
                "Parts added to service request #" + id,
                "Service items updated on request #" + id + ". Estimated parts/service total: ₹" + estimatedTotal
        );

        return Map.of(
                "serviceRequestId", id,
                "estimatedTotal", estimatedTotal,
                "items", getRequestItems(id, principal)
        );
    }

    @PutMapping("/service-requests/{requestId}/items/{itemId}/attach")
    @Transactional
    public Map<String, Object> attachPartAndStartWarranty(
            @PathVariable Long requestId,
            @PathVariable Long itemId,
            Principal principal
    ) {
        Owner user = getAccount(principal);
        if (!isAdminOrService(user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin or Service Staff access required");
        }

        ServiceRequest sr = requests.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service request not found"));

        Map<String, Object> row;
        try {
            row = database.queryForMap(
                    """
                    SELECT sji.id, sji.warranty_days, sci.item_name
                    FROM service_job_items sji
                    JOIN service_catalog_items sci ON sci.id = sji.catalog_item_id
                    WHERE sji.id = ? AND sji.service_request_id = ?
                    """,
                    itemId,
                    requestId
            );
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Service item not found");
        }

        int warrantyDays = row.get("warranty_days") == null ? 0 : ((Number) row.get("warranty_days")).intValue();
        LocalDate installedDate = LocalDate.now();
        LocalDate expiryDate = warrantyDays > 0 ? installedDate.plusDays(warrantyDays) : installedDate;

        database.update(
                """
                UPDATE service_job_items
                SET installed_at = ?,
                    warranty_expires_at = ?,
                    item_status = 'ATTACHED'
                WHERE id = ? AND service_request_id = ?
                """,
                Date.valueOf(installedDate),
                Date.valueOf(expiryDate),
                itemId,
                requestId
        );

        if ("PENDING".equals(sr.getStatus()) || "APPROVED".equals(sr.getStatus())) {
            sr.setStatus("IN_SERVICE");
            sr.setTrackingStage("IN_SERVICE");
            requests.save(sr);
        }

        String partName = String.valueOf(row.get("item_name"));
        String warrantyInfo = warrantyDays > 0
                ? " Warranty started on " + installedDate + " and is valid until " + expiryDate + "."
                : " Part attached on " + installedDate + ".";

        notifications.notifyUser(
                sr.getOwnerId(),
                sr.getVehicleId(),
                "WARRANTY",
                "Part installed: " + partName,
                partName + " has been attached to your vehicle on request #" + requestId + "." + warrantyInfo
        );
        notifications.notifyRole(
                "ADMIN",
                sr.getVehicleId(),
                "PARTS",
                "Part attached on #" + requestId,
                partName + " marked installed by " + user.getName() + "." + warrantyInfo
        );

        return Map.of(
                "id", itemId,
                "itemStatus", "ATTACHED",
                "installedAt", installedDate.toString(),
                "warrantyExpiresAt", expiryDate.toString(),
                "message", "Part installed and warranty activated"
        );
    }

    @GetMapping("/warranty/claims")
    public List<Map<String, Object>> listWarrantyItems(Principal principal) {
        Owner user = getAccount(principal);

        String baseSql =
                """
                SELECT sji.id,
                       sji.service_request_id AS serviceRequestId,
                       sr.owner_id AS ownerId,
                       o.name AS ownerName,
                       o.email AS ownerEmail,
                       sr.vehicle_id AS vehicleId,
                       CONCAT(v.make, ' ', v.model_name, ' (', v.registration_number, ')') AS vehicleLabel,
                       sji.catalog_item_id AS catalogItemId,
                       sci.item_name AS itemName,
                       sci.category,
                       sci.image_url AS imageUrl,
                       sji.quantity,
                       sji.unit_price_at_time AS unitPriceAtTime,
                       sji.warranty_days AS warrantyDays,
                       sji.warranty_km AS warrantyKm,
                       sji.installed_at AS installedAt,
                       sji.warranty_expires_at AS warrantyExpiresAt,
                       sji.item_status AS itemStatus,
                       sji.warranty_claim_reason AS warrantyClaimReason,
                       sji.warranty_claimed_at AS warrantyClaimedAt,
                       sji.warranty_resolved_at AS warrantyResolvedAt,
                       sji.warranty_resolution_note AS warrantyResolutionNote,
                       sji.is_free_replacement AS isFreeReplacement
                FROM service_job_items sji
                JOIN service_requests sr ON sr.id = sji.service_request_id
                JOIN owners o ON o.id = sr.owner_id
                JOIN vehicles v ON v.id = sr.vehicle_id
                JOIN service_catalog_items sci ON sci.id = sji.catalog_item_id
                WHERE sji.installed_at IS NOT NULL
                """;

        if (isAdminOrService(user)) {
            return database.queryForList(
                    baseSql + " ORDER BY CASE WHEN sji.item_status = 'WARRANTY_CLAIMED' THEN 0 ELSE 1 END, sji.id DESC"
            );
        }

        return database.queryForList(
                baseSql + " AND sr.owner_id = ? ORDER BY sji.id DESC",
                user.getId()
        );
    }

    @PostMapping("/warranty/claims/{itemId}")
    @Transactional
    public Map<String, Object> submitWarrantyClaim(
            @PathVariable Long itemId,
            @RequestBody Map<String, Object> body,
            Principal principal
    ) {
        Owner user = getAccount(principal);
        String reason = String.valueOf(body.getOrDefault("reason", "")).trim();
        if (reason.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please describe the issue for the warranty claim");
        }

        Map<String, Object> row;
        try {
            row = database.queryForMap(
                    """
                    SELECT sji.*, sr.owner_id, sr.vehicle_id, sci.item_name
                    FROM service_job_items sji
                    JOIN service_requests sr ON sr.id = sji.service_request_id
                    JOIN service_catalog_items sci ON sci.id = sji.catalog_item_id
                    WHERE sji.id = ?
                    """,
                    itemId
            );
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Installed item not found");
        }

        Long itemOwnerId = ((Number) row.get("owner_id")).longValue();
        if (!itemOwnerId.equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only claim warranty for your own vehicle items");
        }

        if (row.get("installed_at") == null || row.get("warranty_expires_at") == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Warranty starts only after the part is installed by service");
        }

        LocalDate expiry = ((Date) row.get("warranty_expires_at")).toLocalDate();
        if (LocalDate.now().isAfter(expiry)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Warranty expired on " + expiry);
        }

        String currentStatus = String.valueOf(row.get("item_status"));
        if ("WARRANTY_CLAIMED".equals(currentStatus)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A warranty claim is already pending for this item");
        }
        if ("REPLACED_FREE".equals(currentStatus)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This item has already been replaced under warranty");
        }

        database.update(
                """
                UPDATE service_job_items
                SET item_status = 'WARRANTY_CLAIMED',
                    warranty_claim_reason = ?,
                    warranty_claimed_at = CURRENT_TIMESTAMP(6)
                WHERE id = ?
                """,
                reason,
                itemId
        );

        Long vehicleId = ((Number) row.get("vehicle_id")).longValue();
        Long requestId = ((Number) row.get("service_request_id")).longValue();
        String itemName = String.valueOf(row.get("item_name"));

        notifications.notifyWorkshopTeam(
                vehicleId,
                "WARRANTY",
                "New warranty claim: " + itemName,
                user.getName() + " submitted a warranty claim for " + itemName + " (Request #" + requestId + "). Reason: " + reason
        );
        notifications.notifyUser(
                user.getId(),
                vehicleId,
                "WARRANTY",
                "Warranty claim submitted",
                "Your warranty claim for " + itemName + " has been sent to AutoSphere Admin for verification."
        );

        return Map.of(
                "id", itemId,
                "itemStatus", "WARRANTY_CLAIMED",
                "message", "Warranty claim submitted to Admin"
        );
    }

    @PutMapping("/admin/warranty/claims/{itemId}/resolve")
    @Transactional
    public Map<String, Object> resolveWarrantyClaim(
            @PathVariable Long itemId,
            @RequestBody Map<String, Object> body,
            Principal principal
    ) {
        Owner admin = getAccount(principal);
        requireAdmin(admin);

        String decision = String.valueOf(body.getOrDefault("decision", "")).toUpperCase(Locale.ROOT);
        String note = String.valueOf(body.getOrDefault("note", "")).trim();

        Map<String, Object> row;
        try {
            row = database.queryForMap(
                    """
                    SELECT sji.*, sr.owner_id, sr.vehicle_id, sci.item_name
                    FROM service_job_items sji
                    JOIN service_requests sr ON sr.id = sji.service_request_id
                    JOIN service_catalog_items sci ON sci.id = sji.catalog_item_id
                    WHERE sji.id = ?
                    """,
                    itemId
            );
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Warranty item not found");
        }

        if (!"WARRANTY_CLAIMED".equals(String.valueOf(row.get("item_status")))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only pending warranty claims can be resolved");
        }

        Long ownerId = ((Number) row.get("owner_id")).longValue();
        Long vehicleId = ((Number) row.get("vehicle_id")).longValue();
        Long requestId = ((Number) row.get("service_request_id")).longValue();
        Long catalogItemId = ((Number) row.get("catalog_item_id")).longValue();
        int quantity = ((Number) row.get("quantity")).intValue();
        int warrantyDays = row.get("warranty_days") == null ? 0 : ((Number) row.get("warranty_days")).intValue();
        Object warrantyKm = row.get("warranty_km");
        String itemName = String.valueOf(row.get("item_name"));

        if ("APPROVE_FREE_REPLACEMENT".equals(decision)) {
            String resolutionNote = note.isEmpty() ? "Verified under active warranty. Replaced free of charge." : note;

            database.update(
                    """
                    UPDATE service_job_items
                    SET item_status = 'REPLACED_FREE',
                        warranty_resolved_at = CURRENT_TIMESTAMP(6),
                        warranty_resolution_note = ?
                    WHERE id = ?
                    """,
                    resolutionNote,
                    itemId
            );

            LocalDate today = LocalDate.now();
            LocalDate newExpiry = warrantyDays > 0 ? today.plusDays(warrantyDays) : today;

            database.update(
                    """
                    INSERT INTO service_job_items (
                        service_request_id, catalog_item_id, quantity, unit_price_at_time,
                        warranty_days, warranty_km, installed_at, warranty_expires_at,
                        item_status, is_free_replacement, warranty_resolution_note, added_by
                    )
                    VALUES (?, ?, ?, 0.00, ?, ?, ?, ?, 'ATTACHED', TRUE, ?, ?)
                    """,
                    requestId,
                    catalogItemId,
                    quantity,
                    warrantyDays,
                    warrantyKm,
                    Date.valueOf(today),
                    Date.valueOf(newExpiry),
                    "Free warranty replacement for item #" + itemId,
                    admin.getId()
            );

            notifications.notifyUser(
                    ownerId,
                    vehicleId,
                    "WARRANTY",
                    "Warranty approved: Free replacement",
                    "Admin verified your warranty claim for " + itemName + " and approved a free replacement (₹0.00). New warranty valid until " + newExpiry + "."
            );
            notifications.notifyRole(
                    "SERVICE",
                    vehicleId,
                    "WARRANTY",
                    "Free warranty replacement authorized",
                    "Install free replacement " + itemName + " for service request #" + requestId + "."
            );

            return Map.of(
                    "id", itemId,
                    "itemStatus", "REPLACED_FREE",
                    "message", "Warranty claim approved and free replacement issued"
            );
        } else if ("REJECT".equals(decision)) {
            String resolutionNote = note.isEmpty() ? "Warranty claim did not meet coverage criteria." : note;

            database.update(
                    """
                    UPDATE service_job_items
                    SET item_status = 'WARRANTY_REJECTED',
                        warranty_resolved_at = CURRENT_TIMESTAMP(6),
                        warranty_resolution_note = ?
                    WHERE id = ?
                    """,
                    resolutionNote,
                    itemId
            );

            notifications.notifyUser(
                    ownerId,
                    vehicleId,
                    "WARRANTY",
                    "Warranty claim update",
                    "Your warranty claim for " + itemName + " was declined: " + resolutionNote
            );

            return Map.of(
                    "id", itemId,
                    "itemStatus", "WARRANTY_REJECTED",
                    "message", "Warranty claim updated"
            );
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Decision must be APPROVE_FREE_REPLACEMENT or REJECT");
        }
    }

    public BigDecimal recalculateEstimatedTotal(Long serviceRequestId) {
        BigDecimal total = database.queryForObject(
                """
                SELECT COALESCE(SUM(quantity * unit_price_at_time), 0)
                FROM service_job_items
                WHERE service_request_id = ? AND is_free_replacement = FALSE
                """,
                BigDecimal.class,
                serviceRequestId
        );
        BigDecimal safeTotal = total == null ? BigDecimal.ZERO : total;
        database.update(
                "UPDATE service_requests SET estimated_total = ? WHERE id = ?",
                safeTotal,
                serviceRequestId
        );
        return safeTotal;
    }

    @PostMapping("/service-requests/{id}/submit-to-admin")
    @Transactional
    public Map<String, Object> submitServiceDataToAdmin(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body,
            Principal principal
    ) {
        Owner actor = getAccount(principal);
        if (!isAdminOrService(actor)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Service staff or Admin access required");
        }

        ServiceRequest sr = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service request not found"));

        BigDecimal total = recalculateEstimatedTotal(id);
        List<Map<String, Object>> items = getRequestItems(id, principal);

        boolean markCompleted = body != null && Boolean.TRUE.equals(body.get("markCompleted"));
        if (markCompleted) {
            sr.setStatus("COMPLETED");
            if (!Boolean.TRUE.equals(sr.getDropRequired())) {
                sr.setTrackingStage("DELIVERED");
            }
            requests.save(sr);
        }

        String summary = items.isEmpty()
                ? "No extra catalog parts added."
                : items.stream()
                        .map(it -> it.get("itemName") + " ×" + it.get("quantity")
                                + " (₹" + (Boolean.TRUE.equals(it.get("isFreeReplacement")) ? "0.00" : it.get("lineTotal")) + ")")
                        .collect(java.util.stream.Collectors.joining(", "));

        notifications.notifyRole(
                "ADMIN",
                sr.getVehicleId(),
                "BILLING_READY",
                "Service parts & report ready (#" + id + ")",
                actor.getName() + " submitted parts & service data for Request #" + id
                        + ". Items: " + summary + ". Total parts/service: ₹" + total + ". Ready for billing."
        );

        notifications.notifyUser(
                sr.getOwnerId(),
                sr.getVehicleId(),
                "SERVICE_STATUS",
                "Service parts & inspection submitted (#" + id + ")",
                "Workshop submitted your service & parts summary (₹" + total + ") to Admin for final billing."
        );

        return Map.of(
                "serviceRequestId", id,
                "estimatedTotal", total,
                "itemCount", items.size(),
                "message", "Parts and service data sent to Admin for billing"
        );
    }
}
