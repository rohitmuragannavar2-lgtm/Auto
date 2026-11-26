package com.autosphere.controller;

import java.security.Principal;
import java.time.LocalDateTime;
import java.util.List;

import com.autosphere.model.Owner;
import com.autosphere.model.Vehicle;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.VehicleRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/owners")
public class OwnerController {

    private final OwnerRepository ownerRepository;
    private final VehicleRepository vehicleRepository;

    public OwnerController(
            OwnerRepository ownerRepository,
            VehicleRepository vehicleRepository
    ) {
        this.ownerRepository = ownerRepository;
        this.vehicleRepository = vehicleRepository;
    }

    public record ProfileInput(
            @NotBlank @Size(max = 100) String name,
            @Size(max = 20) String phone
    ) {
    }

    public record OwnerView(
            Long id,
            String name,
            String email,
            String phone,
            String role,
            LocalDateTime createdAt
    ) {
    }

    @GetMapping("/me")
    public OwnerView me(Principal principal) {
        return view(authenticatedOwner(principal));
    }

    @PutMapping("/me")
    public OwnerView update(
            @Valid @RequestBody ProfileInput input,
            Principal principal
    ) {
        Owner owner = authenticatedOwner(principal);
        owner.setName(input.name());
        owner.setPhone(input.phone());
        return view(ownerRepository.save(owner));
    }

    @GetMapping("/{id}")
    public OwnerView get(
            @PathVariable Long id,
            Principal principal
    ) {
        Owner currentOwner = authenticatedOwner(principal);
        verifyOwnerAccess(currentOwner, id);

        Owner requestedOwner = ownerRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Owner not found."
                ));

        return view(requestedOwner);
    }

    @GetMapping("/{id}/vehicles")
    public List<Vehicle> vehicles(
            @PathVariable Long id,
            Principal principal
    ) {
        Owner currentOwner = authenticatedOwner(principal);
        verifyOwnerAccess(currentOwner, id);
        return vehicleRepository.findByOwnerId(id);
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

    private void verifyOwnerAccess(Owner currentOwner, Long requestedOwnerId) {
        boolean isAdmin = "ADMIN".equals(currentOwner.getRole());
        boolean isOwnProfile = currentOwner.getId().equals(requestedOwnerId);

        if (!isAdmin && !isOwnProfile) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    private OwnerView view(Owner owner) {
        return new OwnerView(
                owner.getId(),
                owner.getName(),
                owner.getEmail(),
                owner.getPhone(),
                owner.getRole(),
                owner.getCreatedAt()
        );
    }
}
