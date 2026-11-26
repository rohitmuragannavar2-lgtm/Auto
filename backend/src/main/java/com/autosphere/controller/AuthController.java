
package com.autosphere.controller;

import com.autosphere.dto.AuthDtos.*;
import com.autosphere.model.Owner;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.security.JwtService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final OwnerRepository owners;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    public AuthController(
            OwnerRepository owners,
            PasswordEncoder encoder,
            JwtService jwt) {

        this.owners = owners;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    // REGISTER
    @PostMapping("/register")
    public ResponseEntity<?> register(
            @Valid @RequestBody Register request) {

        String email = request.email().trim().toLowerCase();

        if (owners.existsByEmail(email)) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body("Email is already registered");
        }

        Owner owner = new Owner();

        owner.setName(request.name());
        owner.setEmail(email);
        owner.setPasswordHash(encoder.encode(request.password()));
        owner.setPhone(request.phone());
        owner.setRole("OWNER");

        Owner savedOwner = owners.save(owner);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(createResponse(savedOwner));
    }

    // LOGIN
    @PostMapping("/login")
    public ResponseEntity<?> login(
            @Valid @RequestBody Login request) {

        String email = request.email().trim().toLowerCase();

        Owner owner = owners.findByEmail(email).orElse(null);

        if (owner == null ||
                !encoder.matches(
                        request.password(),
                        owner.getPasswordHash())) {

            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .body("Invalid email or password");
        }

        return ResponseEntity.ok(createResponse(owner));
    }

    // LOGOUT
    @PostMapping("/logout")
    public ResponseEntity<?> logout() {

        return ResponseEntity.ok(
                Map.of("message",
                        "Signed out. Discard the client token.")
        );
    }

    // AUTH RESPONSE
    private AuthResponse createResponse(Owner owner) {

        String token = jwt.generate(
                owner.getEmail(),
                owner.getRole()
        );

        return new AuthResponse(
                token,
                owner.getRole(),
                owner.getName(),
                owner.getEmail(),
                owner.getId()
        );
    }
}
