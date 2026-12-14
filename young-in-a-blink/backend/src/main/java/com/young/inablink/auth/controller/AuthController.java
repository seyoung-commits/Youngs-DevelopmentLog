package com.young.inablink.auth.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.young.inablink.auth.dto.RegistrationRequest;
import com.young.inablink.auth.dto.UserProfile;
import com.young.inablink.auth.service.AuthService;

@RestController
@RequestMapping("/api/auth")
@Profile({"mysql", "local"})
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    // Do not include rejected password values in error details or validation logs.
    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public void invalidRegistration() {
    }

    @GetMapping("/csrf")
    public CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserProfile register(@Valid @RequestBody RegistrationRequest request) {
        return auth.register(request);
    }

    public record NicknameRequest(@NotBlank @Size(max = 40) @Pattern(regexp = "[^\\p{Cc}]+") String nickname) {}

    @PostMapping("/nickname")
    public UserProfile rename(Authentication authentication, @Valid @RequestBody NicknameRequest request) {
        return auth.rename(authentication.getName(), request.nickname());
    }

    @GetMapping("/me")
    public UserProfile me(Authentication authentication) {
        return auth.profile(authentication.getName());
    }
}
