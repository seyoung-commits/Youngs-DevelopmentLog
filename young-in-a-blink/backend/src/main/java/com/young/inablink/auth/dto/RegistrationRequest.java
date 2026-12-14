package com.young.inablink.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegistrationRequest(
        @NotBlank @Pattern(regexp = "[a-zA-Z0-9_]{3,50}") String loginId,
        @NotBlank @Size(max = 40) @Pattern(regexp = "[^\\p{Cc}]+") String nickname,
        @NotBlank @Size(min = 8, max = 128) String password
) {
    @Override
    public String toString() {
        return "RegistrationRequest[redacted]";
    }
}
