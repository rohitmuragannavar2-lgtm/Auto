package com.autosphere.controller;

import com.autosphere.model.Owner;
import com.autosphere.model.ServiceRequest;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.ServiceRequestRepository;
import com.autosphere.service.NotificationHelper;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.Principal;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api")
public class PickupTrackingController {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final double WORKSHOP_LAT = 12.9716;
    private static final double WORKSHOP_LNG = 77.5946;

    private final ServiceRequestRepository requests;
    private final OwnerRepository owners;
    private final NotificationHelper notifications;
    private final JdbcTemplate database;
    private final Path proofStorageDir;

    public PickupTrackingController(
            ServiceRequestRepository requests,
            OwnerRepository owners,
            NotificationHelper notifications,
            JdbcTemplate database,
            @Value("${app.storage.directory:./uploads}") String storageDirectory
    ) {
        this.requests = requests;
        this.owners = owners;
        this.notifications = notifications;
        this.database = database;
        this.proofStorageDir = Paths.get(storageDirectory, "pickup-proofs").toAbsolutePath().normalize();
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

    private String generateSixDigitPasskey() {
        return String.format("%06d", 100000 + RANDOM.nextInt(900000));
    }

    @PostMapping("/admin/service-requests/{id}/assign-pickup")
    public Map<String, Object> assignAuthorizedPerson(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            Principal principal
    ) {
        Owner actor = getAccount(principal);
        if (!isAdminOrService(actor)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin or Service access required");
        }

        ServiceRequest sr = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service request not found"));

        String personName = String.valueOf(body.getOrDefault("authorizedPersonName", "")).trim();
        String personPhone = String.valueOf(body.getOrDefault("authorizedPersonPhone", "")).trim();
        String proofType = String.valueOf(body.getOrDefault("authorizedPersonProofType", "Driving License")).trim();
        String proofNumber = String.valueOf(body.getOrDefault("authorizedPersonProofNumber", "")).trim();

        if (personName.isEmpty() || personPhone.isEmpty() || proofNumber.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Authorized person name, contact number, and ID proof number are required"
            );
        }

        String requestedCustomerKey = body.get("customerPasskey") == null
                ? ""
                : String.valueOf(body.get("customerPasskey")).trim();
        String requestedDriverKey = body.get("driverPasskey") == null
                ? ""
                : String.valueOf(body.get("driverPasskey")).trim();

        String generatedKey = generateSixDigitPasskey();
        String customerPasskey = requestedCustomerKey.isEmpty() ? generatedKey : requestedCustomerKey;
        String driverPasskey = requestedDriverKey.isEmpty() ? customerPasskey : requestedDriverKey;

        sr.setAuthorizedPersonName(personName);
        sr.setAuthorizedPersonPhone(personPhone);
        sr.setAuthorizedPersonProofType(proofType);
        sr.setAuthorizedPersonProofNumber(proofNumber);
        sr.setCustomerPasskey(customerPasskey);
        sr.setDriverPasskey(driverPasskey);
        sr.setPickupPasskeyVerified(false);
        sr.setDropPasskeyVerified(false);

        if (sr.getPickupLat() == null || sr.getPickupLng() == null) {
            sr.setPickupLat(WORKSHOP_LAT + 0.032);
            sr.setPickupLng(WORKSHOP_LNG + 0.028);
        }
        if (sr.getDropLat() == null || sr.getDropLng() == null) {
            sr.setDropLat(sr.getPickupLat());
            sr.setDropLng(sr.getPickupLng());
        }
        sr.setCurrentLat(WORKSHOP_LAT);
        sr.setCurrentLng(WORKSHOP_LNG);
        sr.setTrackingStage("DRIVER_ASSIGNED");
        sr.setEtaMinutes(25);

        if ("PENDING".equals(sr.getStatus())) {
            sr.setStatus("APPROVED");
        }

        ServiceRequest saved = requests.save(sr);

        notifications.notifyUser(
                sr.getOwnerId(),
                sr.getVehicleId(),
                "PICKUP",
                "Pickup/Drop driver assigned & passkey issued",
                "Authorized person: " + personName + " (" + personPhone + "), Proof: " + proofType + " " + proofNumber
                        + ". Your handover passkey is " + customerPasskey
                        + ". Match this passkey with the driver's passkey before handing over your vehicle."
        );

        notifications.notifyWorkshopTeam(
                sr.getVehicleId(),
                "PICKUP",
                "Dispatch ready for Request #" + id,
                "Driver " + personName + " (" + personPhone + ") assigned with Driver Passkey " + driverPasskey + "."
        );

        return Map.of(
                "message", "Authorized pickup person assigned and passkeys issued",
                "serviceRequest", saved
        );
    }

    @PostMapping("/admin/service-requests/{id}/proof-upload")
    public Map<String, Object> uploadProofDocument(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file,
            Principal principal
    ) {
        Owner actor = getAccount(principal);
        if (!isAdminOrService(actor)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin or Service access required");
        }

        ServiceRequest sr = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service request not found"));

        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Proof file is empty");
        }

        try {
            Files.createDirectories(proofStorageDir);
            String original = file.getOriginalFilename() == null ? "proof.png" : file.getOriginalFilename();
            String ext = original.contains(".") ? original.substring(original.lastIndexOf('.')) : ".png";
            String filename = "proof-req-" + id + "-" + System.currentTimeMillis() + ext;
            Path target = proofStorageDir.resolve(filename).normalize();
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            sr.setAuthorizedPersonProofDoc(filename);
            requests.save(sr);
            return Map.of("filename", filename, "message", "ID proof uploaded");
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not store ID proof document");
        }
    }

    @GetMapping("/service-requests/{id}/proof-document")
    public ResponseEntity<Resource> getProofDocument(
            @PathVariable Long id,
            Principal principal
    ) {
        Owner actor = getAccount(principal);
        ServiceRequest sr = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service request not found"));

        if (!isAdminOrService(actor) && !sr.getOwnerId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }

        if (sr.getAuthorizedPersonProofDoc() == null || sr.getAuthorizedPersonProofDoc().isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No proof document uploaded");
        }

        try {
            Path filePath = proofStorageDir.resolve(sr.getAuthorizedPersonProofDoc()).normalize();
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists()) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Proof file not found");
            }
            String contentType = Files.probeContentType(filePath);
            if (contentType == null) contentType = MediaType.APPLICATION_OCTET_STREAM_VALUE;

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + sr.getAuthorizedPersonProofDoc() + "\"")
                    .body(resource);
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not read proof document");
        }
    }

    @PutMapping("/service-requests/{id}/tracking")
    public ServiceRequest updateTracking(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            Principal principal
    ) {
        Owner actor = getAccount(principal);
        if (!isAdminOrService(actor)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin or Service access required");
        }

        ServiceRequest sr = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service request not found"));

        String stage = String.valueOf(body.getOrDefault("trackingStage", sr.getTrackingStage())).toUpperCase(Locale.ROOT);
        sr.setTrackingStage(stage);

        if (body.get("currentLat") != null) {
            sr.setCurrentLat(Double.valueOf(String.valueOf(body.get("currentLat"))));
        }
        if (body.get("currentLng") != null) {
            sr.setCurrentLng(Double.valueOf(String.valueOf(body.get("currentLng"))));
        }
        if (body.get("etaMinutes") != null) {
            sr.setEtaMinutes(Integer.valueOf(String.valueOf(body.get("etaMinutes"))));
        }

        if ("AT_WORKSHOP".equals(stage) || "IN_SERVICE".equals(stage)) {
            sr.setCurrentLat(WORKSHOP_LAT);
            sr.setCurrentLng(WORKSHOP_LNG);
            sr.setEtaMinutes(0);
            sr.setStatus("IN_SERVICE");
        } else if ("DELIVERED".equals(stage)) {
            if (sr.getDropLat() != null && sr.getDropLng() != null) {
                sr.setCurrentLat(sr.getDropLat());
                sr.setCurrentLng(sr.getDropLng());
            }
            sr.setEtaMinutes(0);
            sr.setStatus("COMPLETED");
        } else if ("EN_ROUTE_PICKUP".equals(stage) && sr.getPickupLat() != null && sr.getPickupLng() != null) {
            sr.setCurrentLat((WORKSHOP_LAT + sr.getPickupLat()) / 2.0);
            sr.setCurrentLng((WORKSHOP_LNG + sr.getPickupLng()) / 2.0);
            if (sr.getEtaMinutes() == null || sr.getEtaMinutes() == 0) sr.setEtaMinutes(12);
        } else if ("EN_ROUTE_DROP".equals(stage) && sr.getDropLat() != null && sr.getDropLng() != null) {
            sr.setCurrentLat((WORKSHOP_LAT + sr.getDropLat()) / 2.0);
            sr.setCurrentLng((WORKSHOP_LNG + sr.getDropLng()) / 2.0);
            if (sr.getEtaMinutes() == null || sr.getEtaMinutes() == 0) sr.setEtaMinutes(15);
        }

        ServiceRequest saved = requests.save(sr);

        notifications.notifyUser(
                sr.getOwnerId(),
                sr.getVehicleId(),
                "TRACKING",
                "Live vehicle tracking update",
                "Request #" + id + " stage updated to " + stage.replace('_', ' ')
                        + (sr.getEtaMinutes() != null && sr.getEtaMinutes() > 0 ? " (ETA: " + sr.getEtaMinutes() + " min)." : ".")
        );

        return saved;
    }

    @PostMapping("/service-requests/{id}/verify-passkey")
    public Map<String, Object> verifyHandoverPasskey(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            Principal principal
    ) {
        Owner actor = getAccount(principal);
        ServiceRequest sr = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service request not found"));

        if (!isAdminOrService(actor) && !sr.getOwnerId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }

        String enteredDriverPasskey = String.valueOf(body.getOrDefault("passkey", "")).trim();
        String handoverType = String.valueOf(body.getOrDefault("handoverType", "PICKUP")).toUpperCase(Locale.ROOT);

        if (sr.getCustomerPasskey() == null || sr.getDriverPasskey() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Passkeys have not been issued yet by Admin");
        }

        if (enteredDriverPasskey.isEmpty()
                || !enteredDriverPasskey.equals(sr.getDriverPasskey())
                || !enteredDriverPasskey.equals(sr.getCustomerPasskey())) {

            notifications.notifyUser(
                    sr.getOwnerId(),
                    sr.getVehicleId(),
                    "SECURITY",
                    "Passkey mismatch alert",
                    "Entered passkey did not match on Request #" + id + ". Hold vehicle handover and verify with Admin."
            );
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Passkeys do not match. Do not hand over your vehicle."
            );
        }

        if ("DROP".equals(handoverType)) {
            sr.setDropPasskeyVerified(true);
            sr.setTrackingStage("DELIVERED");
            sr.setEtaMinutes(0);
            sr.setStatus("COMPLETED");
            if (sr.getDropLat() != null && sr.getDropLng() != null) {
                sr.setCurrentLat(sr.getDropLat());
                sr.setCurrentLng(sr.getDropLng());
            }
        } else {
            sr.setPickupPasskeyVerified(true);
            sr.setTrackingStage("HANDOVER_VERIFIED");
            sr.setEtaMinutes(18);
            if ("PENDING".equals(sr.getStatus()) || "APPROVED".equals(sr.getStatus())) {
                sr.setStatus("IN_SERVICE");
            }
        }
        sr.setHandoverVerifiedAt(LocalDateTime.now());
        ServiceRequest saved = requests.save(sr);

        String label = "DROP".equals(handoverType) ? "Drop delivery" : "Pickup handover";
        notifications.notifyUser(
                sr.getOwnerId(),
                sr.getVehicleId(),
                "HANDOVER",
                label + " passkey verified",
                "Both passkeys matched! " + label + " confirmed with " + sr.getAuthorizedPersonName() + " for Request #" + id + "."
        );
        notifications.notifyWorkshopTeam(
                sr.getVehicleId(),
                "HANDOVER",
                label + " verified on #" + id,
                "Customer & authorized person passkeys matched for Request #" + id + "."
        );

        return Map.of(
                "verified", true,
                "handoverType", handoverType,
                "message", "Passkeys matched! Vehicle " + ("DROP".equals(handoverType) ? "delivery" : "pickup handover") + " confirmed.",
                "serviceRequest", saved
        );
    }

    @GetMapping("/analytics/charts")
    public Map<String, Object> serviceAnalyticsCharts(Principal principal) {
        Owner user = getAccount(principal);
        boolean isTeam = isAdminOrService(user);

        List<Map<String, Object>> statusCounts;
        List<Map<String, Object>> monthlyTrend;
        List<Map<String, Object>> categoryBreakdown;

        if (isTeam) {
            statusCounts = database.queryForList(
                    """
                    SELECT status, COUNT(*) AS count
                    FROM service_requests
                    GROUP BY status
                    ORDER BY count DESC
                    """
            );
            monthlyTrend = database.queryForList(
                    """
                    SELECT DATE_FORMAT(sr.created_at, '%Y-%m') AS month,
                           COUNT(DISTINCT sr.id) AS serviceCount,
                           COALESCE(SUM(si.total_amount), 0) AS billingAmount
                    FROM service_requests sr
                    LEFT JOIN service_invoices si ON si.service_request_id = sr.id
                    GROUP BY DATE_FORMAT(sr.created_at, '%Y-%m')
                    ORDER BY month ASC
                    LIMIT 6
                    """
            );
            categoryBreakdown = database.queryForList(
                    """
                    SELECT COALESCE(sci.category, 'SERVICE') AS category,
                           COUNT(*) AS itemCount,
                           COALESCE(SUM(sji.quantity * sji.unit_price_at_time), 0) AS totalValue
                    FROM service_job_items sji
                    JOIN service_catalog_items sci ON sci.id = sji.catalog_item_id
                    GROUP BY sci.category
                    """
            );
        } else {
            Long ownerId = user.getId();
            statusCounts = database.queryForList(
                    """
                    SELECT status, COUNT(*) AS count
                    FROM service_requests
                    WHERE owner_id = ?
                    GROUP BY status
                    ORDER BY count DESC
                    """,
                    ownerId
            );
            monthlyTrend = database.queryForList(
                    """
                    SELECT DATE_FORMAT(sr.created_at, '%Y-%m') AS month,
                           COUNT(DISTINCT sr.id) AS serviceCount,
                           COALESCE(SUM(si.total_amount), 0) AS billingAmount
                    FROM service_requests sr
                    LEFT JOIN service_invoices si ON si.service_request_id = sr.id
                    WHERE sr.owner_id = ?
                    GROUP BY DATE_FORMAT(sr.created_at, '%Y-%m')
                    ORDER BY month ASC
                    LIMIT 6
                    """,
                    ownerId
            );
            categoryBreakdown = database.queryForList(
                    """
                    SELECT COALESCE(sci.category, 'SERVICE') AS category,
                           COUNT(*) AS itemCount,
                           COALESCE(SUM(sji.quantity * sji.unit_price_at_time), 0) AS totalValue
                    FROM service_job_items sji
                    JOIN service_requests sr ON sr.id = sji.service_request_id
                    JOIN service_catalog_items sci ON sci.id = sji.catalog_item_id
                    WHERE sr.owner_id = ?
                    GROUP BY sci.category
                    """,
                    ownerId
            );
        }

        // Also include service-type distribution so Chart 3 is always rich even before parts are added
        List<Map<String, Object>> serviceTypeBreakdown = isTeam
                ? database.queryForList(
                        """
                        SELECT service_type AS label, COUNT(*) AS count
                        FROM service_requests
                        GROUP BY service_type
                        ORDER BY count DESC
                        LIMIT 6
                        """
                )
                : database.queryForList(
                        """
                        SELECT service_type AS label, COUNT(*) AS count
                        FROM service_requests
                        WHERE owner_id = ?
                        GROUP BY service_type
                        ORDER BY count DESC
                        LIMIT 6
                        """,
                        user.getId()
                );

        return Map.of(
                "statusBreakdown", statusCounts,
                "monthlyTrend", monthlyTrend,
                "categoryBreakdown", categoryBreakdown,
                "serviceTypeBreakdown", serviceTypeBreakdown
        );
    }
}
