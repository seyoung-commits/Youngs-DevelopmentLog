package com.young.inablink.auth.controller;

import jakarta.validation.Valid;

import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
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
@Profile("mysql")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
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

    @GetMapping("/me")
    public UserProfile me(Authentication authentication) {
        return auth.profile(authentication.getName());
    }
}
