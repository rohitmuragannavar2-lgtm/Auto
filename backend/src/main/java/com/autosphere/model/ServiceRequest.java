
package com.autosphere.model;

import jakarta.persistence.*;

import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "service_requests")
@Getter
@Setter
@NoArgsConstructor
public class ServiceRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    @Column(name = "vehicle_id", nullable = false)
    private Long vehicleId;

    @Column(name = "service_type", nullable = false, length = 100)
    private String serviceType;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "preferred_date")
    private LocalDate preferredDate;

    @Column(nullable = false, length = 30)
    private String status = "PENDING";

    @Column(name = "admin_note", length = 500)
    private String adminNote;

    @Column(name = "pickup_required", nullable = false)
    private Boolean pickupRequired = false;

    @Column(name = "drop_required", nullable = false)
    private Boolean dropRequired = false;

    @Column(name = "pickup_address", length = 500)
    private String pickupAddress;

    @Column(name = "drop_address", length = 500)
    private String dropAddress;

    @Column(name = "pickup_lat")
    private Double pickupLat;

    @Column(name = "pickup_lng")
    private Double pickupLng;

    @Column(name = "drop_lat")
    private Double dropLat;

    @Column(name = "drop_lng")
    private Double dropLng;

    @Column(name = "current_lat")
    private Double currentLat;

    @Column(name = "current_lng")
    private Double currentLng;

    @Column(name = "tracking_stage", nullable = false, length = 40)
    private String trackingStage = "BOOKED";

    @Column(name = "eta_minutes")
    private Integer etaMinutes;

    @Column(name = "authorized_person_name", length = 120)
    private String authorizedPersonName;

    @Column(name = "authorized_person_phone", length = 30)
    private String authorizedPersonPhone;

    @Column(name = "authorized_person_proof_type", length = 60)
    private String authorizedPersonProofType;

    @Column(name = "authorized_person_proof_number", length = 80)
    private String authorizedPersonProofNumber;

    @Column(name = "authorized_person_proof_doc", length = 500)
    private String authorizedPersonProofDoc;

    @Column(name = "customer_passkey", length = 20)
    private String customerPasskey;

    @Column(name = "driver_passkey", length = 20)
    private String driverPasskey;

    @Column(name = "pickup_passkey_verified", nullable = false)
    private Boolean pickupPasskeyVerified = false;

    @Column(name = "drop_passkey_verified", nullable = false)
    private Boolean dropPasskeyVerified = false;

    @Column(name = "handover_verified_at")
    private LocalDateTime handoverVerifiedAt;

    @Column(name = "estimated_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal estimatedTotal = BigDecimal.ZERO;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
