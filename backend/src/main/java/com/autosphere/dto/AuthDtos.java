
package com.autosphere.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {

    public record Register(

            @NotBlank(message = "Name is required")
            @Size(max = 100, message = "Name cannot exceed 100 characters")
            String name,

            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            @Size(max = 150, message = "Email cannot exceed 150 characters")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 72,
                    message = "Password must contain 8 to 72 characters")
            String password,

            @Size(max = 20, message = "Phone cannot exceed 20 characters")
            String phone

    ) {}

    public record Login(

            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            @Size(max = 150)
            String email,

            @NotBlank(message = "Password is required")
            @Size(max = 72)
            String password

    ) {}

    public record AuthResponse(
            String token,
            String role,
            String name,
            String email,
            Long id
    ) {}
}
