package com.autosphere.controller;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import com.autosphere.model.Owner;
import com.autosphere.model.TestDrive;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.TestDriveRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/test-drives")
public class TestDriveController {

    private static final Map<String, String> MODELS = Map.ofEntries(
            Map.entry("toyota-camry", "Toyota Camry"),
            Map.entry("honda-city", "Honda City"),
            Map.entry("hyundai-creta", "Hyundai Creta"),
            Map.entry("kia-seltos", "Kia Seltos"),
            Map.entry("tata-nexon-ev", "Tata Nexon EV"),
            Map.entry("mahindra-xuv700", "Mahindra XUV700"),
            Map.entry("maruti-grand-vitara", "Maruti Suzuki Grand Vitara"),
            Map.entry("volkswagen-virtus", "Volkswagen Virtus"),
            Map.entry("skoda-kushaq", "Skoda Kushaq"),
            Map.entry("mercedes-c-class", "Mercedes-Benz C-Class")
    );

    private final TestDriveRepository testDriveRepository;
    private final OwnerRepository ownerRepository;

    public TestDriveController(
            TestDriveRepository testDriveRepository,
            OwnerRepository ownerRepository
    ) {
        this.testDriveRepository = testDriveRepository;
        this.ownerRepository = ownerRepository;
    }

    public record Input(
            @NotBlank String modelSlug,
            @NotBlank String customerName,
            @Email @NotBlank String email,
            @NotBlank String phone,
            @NotNull LocalDate preferredDate,
            @NotNull java.time.LocalTime preferredTime,
            @Size(max = 1000) String notes
    ) {
    }

    @PostMapping
    public ResponseEntity<?> create(
            @Valid @RequestBody Input input,
            Principal principal
    ) {
        if (input.preferredDate().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Choose today or a future date."
            );
        }

        String modelName = MODELS.get(input.modelSlug());
        if (modelName == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unknown model."
            );
        }

        TestDrive testDrive = new TestDrive();
        if (principal != null) {
            ownerRepository.findByEmail(principal.getName())
                    .ifPresent(owner -> testDrive.setOwnerId(owner.getId()));
        }

        testDrive.setModelSlug(input.modelSlug());
        testDrive.setModelName(modelName);
        testDrive.setCustomerName(input.customerName());
        testDrive.setEmail(input.email());
        testDrive.setPhone(input.phone());
        testDrive.setPreferredDate(input.preferredDate());
        testDrive.setPreferredTime(input.preferredTime());
        testDrive.setNotes(input.notes());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(testDriveRepository.save(testDrive));
    }

    @PutMapping("/{id}/cancel")
    public TestDrive cancel(
            @PathVariable Long id,
            Principal principal
    ) {
        Owner owner = authenticatedOwner(principal);
        TestDrive testDrive = findTestDrive(id);
        verifyAccess(owner, testDrive);

        testDrive.setStatus("CANCELLED");
        return testDriveRepository.save(testDrive);
    }

    @GetMapping("/{id}")
    public TestDrive get(
            @PathVariable Long id,
            Principal principal
    ) {
        Owner owner = authenticatedOwner(principal);
        TestDrive testDrive = findTestDrive(id);
        verifyAccess(owner, testDrive);
        return testDrive;
    }

    @GetMapping
    public List<TestDrive> list(Principal principal) {
        Owner owner = authenticatedOwner(principal);

        if ("ADMIN".equals(owner.getRole())) {
            return testDriveRepository.findAll();
        }

        return testDriveRepository.findByOwnerIdOrderByCreatedAtDesc(
                owner.getId()
        );
    }

    private Owner authenticatedOwner(Principal principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }

        return ownerRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED
                ));
    }

    private TestDrive findTestDrive(Long id) {
        return testDriveRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Test-drive request not found."
                ));
    }

    private void verifyAccess(Owner owner, TestDrive testDrive) {
        boolean isAdmin = "ADMIN".equals(owner.getRole());
        boolean isOwner = Objects.equals(testDrive.getOwnerId(), owner.getId());

        if (!isAdmin && !isOwner) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
