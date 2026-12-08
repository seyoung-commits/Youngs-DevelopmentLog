package com.young.inablink.auth.service;

import java.util.Locale;

import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.young.inablink.auth.domain.UserAccount;
import com.young.inablink.auth.dto.RegistrationRequest;
import com.young.inablink.auth.dto.UserProfile;
import com.young.inablink.auth.repository.UserAccountRepository;

@Service
@Profile("mysql")
public class AuthService implements UserDetailsService {

    private final UserAccountRepository accounts;
    private final PasswordEncoder passwords;

    public AuthService(UserAccountRepository accounts, PasswordEncoder passwords) {
        this.accounts = accounts;
        this.passwords = passwords;
    }

    public UserProfile register(RegistrationRequest request) {
        String loginId = request.loginId().toLowerCase(Locale.ROOT);
        UserAccount account = new UserAccount(loginId, request.nickname().strip(), passwords.encode(request.password()));
        try {
            return toProfile(accounts.saveAndFlush(account));
        } catch (DataIntegrityViolationException exception) {
            if (accounts.findByLoginId(loginId).isPresent()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This login ID is already in use.", exception);
            }
            throw exception;
        }
    }

    @Override
    public UserDetails loadUserByUsername(String loginId) {
        UserAccount account = accounts.findByLoginId(loginId.toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new UsernameNotFoundException("Account not found."));
        return User.withUsername(account.getLoginId())
                .password(account.getPasswordHash())
                .roles("PLAYER")
                .build();
    }

    public UserProfile profile(String loginId) {
        return accounts.findByLoginId(loginId)
                .map(this::toProfile)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found."));
    }

    private UserProfile toProfile(UserAccount account) {
        return new UserProfile(account.getId(), account.getLoginId(), account.getNickname());
    }
}
