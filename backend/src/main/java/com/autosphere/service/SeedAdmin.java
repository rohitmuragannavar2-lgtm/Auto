
package com.autosphere.service;

import com.autosphere.model.Owner;
import com.autosphere.repository.OwnerRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class SeedAdmin {

    @Bean
    public CommandLineRunner createDefaultAccounts(
            OwnerRepository repo,
            PasswordEncoder encoder,

            @Value("${app.admin.name}") String adminName,
            @Value("${app.admin.email}") String adminEmail,
            @Value("${app.admin.password}") String adminPassword,

            @Value("${app.service.name:Service Staff}") String serviceName,
            @Value("${app.service.email:service@autosphere.local}") String serviceEmail,
            @Value("${app.service.password:Service@12345}") String servicePassword
    ) {

        return args -> {

            createOrUpdateAccount(
                    repo, encoder,
                    adminName, adminEmail, adminPassword,
                    "ADMIN"
            );

            createOrUpdateAccount(
                    repo, encoder,
                    serviceName, serviceEmail, servicePassword,
                    "SERVICE"
            );
        };
    }

    private void createOrUpdateAccount(
            OwnerRepository repo,
            PasswordEncoder encoder,
            String name,
            String email,
            String password,
            String role
    ) {

        if (email == null || email.isBlank()
                || password == null || password.isBlank()) {
            throw new IllegalStateException(
                    role + " email and password cannot be empty"
            );
        }

        String normalizedEmail = email.trim().toLowerCase();

        Owner account = repo.findByEmail(normalizedEmail)
                .orElseGet(Owner::new);

        account.setName(name.trim());
        account.setEmail(normalizedEmail);
        account.setPasswordHash(encoder.encode(password));
        account.setRole(role);

        repo.save(account);

        System.out.println(
                role + " account created/updated: " + normalizedEmail
        );
    }
}
