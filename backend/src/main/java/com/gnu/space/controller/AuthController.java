package com.gnu.space.controller;

import com.gnu.space.dto.AuthRequest;
import com.gnu.space.dto.AuthResponse;
import com.gnu.space.security.JwtService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Auth", description = "JWT ??")
public class AuthController {

    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    @Value("${gnuspace.auth.mobile-username:mobile}")
    private String mobileUsername;

    @Value("${gnuspace.auth.mobile-password-hash:}")
    private String mobilePasswordHash;

    @PostMapping("/login")
    @Operation(summary = "??? ???")
    public AuthResponse login(@RequestBody AuthRequest request) {
        String expectedHash = mobilePasswordHash;
        if (expectedHash.isBlank()) {
            if (!"mobile".equals(request.username()) || !"mobile123".equals(request.password())) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "?? ??");
            }
        } else if (!mobileUsername.equals(request.username())
                || !passwordEncoder.matches(request.password(), expectedHash)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "?? ??");
        }

        String token = jwtService.generateToken(request.username());
        return new AuthResponse(token, "Bearer");
    }
}
