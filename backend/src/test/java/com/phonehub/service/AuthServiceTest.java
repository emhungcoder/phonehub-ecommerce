package com.phonehub.service;

import com.phonehub.dto.*;
import com.phonehub.entity.Role;
import com.phonehub.entity.User;
import com.phonehub.entity.VerificationOtp;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.EmailNotVerifiedException;
import com.phonehub.repository.UserRepository;
import com.phonehub.repository.VerificationOtpRepository;
import com.phonehub.security.CustomUserDetailsService;
import com.phonehub.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private JwtService jwtService;
    @Mock private AuthenticationManager authenticationManager;
    @Mock private CustomUserDetailsService userDetailsService;
    @Mock private VerificationOtpRepository otpRepository;
    @Mock private EmailService emailService;

    private PasswordEncoder passwordEncoder;
    private UserService userService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        userService = new UserService(userRepository, passwordEncoder);
        authService = new AuthService(
                userRepository,
                passwordEncoder,
                jwtService,
                authenticationManager,
                userDetailsService,
                userService,
                otpRepository,
                emailService
        );
    }

    @Test
    void registerRequiresEmailVerificationLoginBlockedUntilVerifiedAndVerifyReturnsJwt() {
        RegisterRequest reg = new RegisterRequest();
        reg.setFullName("Nguyễn Văn Test");
        reg.setEmail("test@gmail.com");
        reg.setPassword("Secret@123");

        when(userRepository.findByEmail("test@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            if (u.getId() == null) u.setId(50L);
            return u;
        });
        when(otpRepository.findTop1ByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(
                "test@gmail.com", VerificationOtp.OtpPurpose.EMAIL_VERIFY))
                .thenReturn(Optional.empty());
        when(otpRepository.findByEmailIgnoreCaseAndPurposeAndUsedFalse(
                "test@gmail.com", VerificationOtp.OtpPurpose.EMAIL_VERIFY))
                .thenReturn(List.of());
        when(emailService.sendOtpEmail(eq("test@gmail.com"), anyString(), anyString(),
                eq(VerificationOtp.OtpPurpose.EMAIL_VERIFY)))
                .thenReturn(false);

        AuthResponse regResp = authService.register(reg);

        assertTrue(regResp.isRequiresVerification());
        assertNull(regResp.getToken());
        assertNotNull(regResp.getDevOtp());
        assertTrue(regResp.getDevOtp().matches("^\\d{6}$"));
        assertFalse(regResp.getUser().isEmailVerified());

        ArgumentCaptor<VerificationOtp> otpCaptor = ArgumentCaptor.forClass(VerificationOtp.class);
        verify(otpRepository).save(otpCaptor.capture());
        VerificationOtp savedOtp = otpCaptor.getValue();
        assertNotEquals(regResp.getDevOtp(), savedOtp.getOtpHash());
        assertTrue(passwordEncoder.matches(regResp.getDevOtp(), savedOtp.getOtpHash()));

        // Login blocked while emailVerified == false
        User savedUser = new User("Nguyễn Văn Test", "test@gmail.com",
                passwordEncoder.encode("Secret@123"), null, null, Role.ROLE_USER);
        savedUser.setId(50L);
        savedUser.setEmailVerified(false);
        when(userRepository.findByEmail("test@gmail.com")).thenReturn(Optional.of(savedUser));

        LoginRequest loginReq = new LoginRequest();
        loginReq.setEmail("test@gmail.com");
        loginReq.setPassword("Secret@123");
        assertThrows(EmailNotVerifiedException.class, () -> authService.login(loginReq));

        // Verify OTP unlocks account & returns JWT
        when(otpRepository.findTop1ByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(
                "test@gmail.com", VerificationOtp.OtpPurpose.EMAIL_VERIFY))
                .thenReturn(Optional.of(savedOtp));
        UserDetails details = new org.springframework.security.core.userdetails.User(
                "test@gmail.com", savedUser.getPassword(), true, true, true, true,
                List.of(new SimpleGrantedAuthority("ROLE_USER")));
        when(userDetailsService.loadUserByUsername("test@gmail.com")).thenReturn(details);
        when(jwtService.generateToken(details, "ROLE_USER")).thenReturn("jwt-token-xyz");

        AuthResponse verifyResp = authService.verifyEmail(
                new VerifyEmailRequest("test@gmail.com", regResp.getDevOtp()));
        assertEquals("jwt-token-xyz", verifyResp.getToken());
        assertTrue(savedUser.isEmailVerified());
        assertTrue(savedOtp.isUsed());
    }

    @Test
    void wrongOtpLocksAfterFiveAttemptsAndResendEnforcesCooldown() {
        User user = new User("Minh", "minh@gmail.com", "hash", null, null, Role.ROLE_USER);
        user.setEmailVerified(false);

        VerificationOtp otp = new VerificationOtp();
        otp.setEmail("minh@gmail.com");
        otp.setPurpose(VerificationOtp.OtpPurpose.EMAIL_VERIFY);
        otp.setOtpHash(passwordEncoder.encode("123456"));
        otp.setExpiresAt(LocalDateTime.now().plusMinutes(10));
        otp.setAttempts(0);
        otp.setUsed(false);
        otp.setCreatedAt(LocalDateTime.now());

        when(userRepository.findByEmail("minh@gmail.com")).thenReturn(Optional.of(user));
        when(otpRepository.findTop1ByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(
                "minh@gmail.com", VerificationOtp.OtpPurpose.EMAIL_VERIFY))
                .thenReturn(Optional.of(otp));

        for (int i = 1; i <= 5; i++) {
            assertThrows(BadRequestException.class, () ->
                    authService.verifyEmail(new VerifyEmailRequest("minh@gmail.com", "999999")));
            assertEquals(i, otp.getAttempts());
        }
        assertTrue(otp.isUsed());

        // Cooldown blocks immediate resend
        when(otpRepository.findTop1ByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(
                "minh@gmail.com", VerificationOtp.OtpPurpose.EMAIL_VERIFY))
                .thenReturn(Optional.of(otp));
        assertThrows(BadRequestException.class,
                () -> authService.resendVerificationOtp("minh@gmail.com"));
    }

    @Test
    void forgotPasswordAndResetPasswordUpdatesPasswordAndInvalidatesOtp() {
        User user = new User("An", "an@gmail.com", passwordEncoder.encode("OldPass@1"), null, null, Role.ROLE_USER);
        user.setId(77L);
        user.setEmailVerified(false);

        when(userRepository.findByEmail("an@gmail.com")).thenReturn(Optional.of(user));
        when(otpRepository.findTop1ByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(
                "an@gmail.com", VerificationOtp.OtpPurpose.PASSWORD_RESET))
                .thenReturn(Optional.empty());
        when(otpRepository.findByEmailIgnoreCaseAndPurposeAndUsedFalse(
                "an@gmail.com", VerificationOtp.OtpPurpose.PASSWORD_RESET))
                .thenReturn(List.of());
        when(emailService.sendOtpEmail(eq("an@gmail.com"), anyString(), anyString(),
                eq(VerificationOtp.OtpPurpose.PASSWORD_RESET)))
                .thenReturn(false);

        Map<String, Object> forgotResp = authService.forgotPassword("an@gmail.com");
        String devOtp = (String) forgotResp.get("devOtp");
        assertNotNull(devOtp);

        ArgumentCaptor<VerificationOtp> otpCaptor = ArgumentCaptor.forClass(VerificationOtp.class);
        verify(otpRepository).save(otpCaptor.capture());
        VerificationOtp savedOtp = otpCaptor.getValue();

        when(otpRepository.findTop1ByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(
                "an@gmail.com", VerificationOtp.OtpPurpose.PASSWORD_RESET))
                .thenReturn(Optional.of(savedOtp));

        authService.resetPassword(new ResetPasswordRequest("an@gmail.com", devOtp, "NewPass@2"));

        assertTrue(passwordEncoder.matches("NewPass@2", user.getPassword()));
        assertTrue(user.isEmailVerified());
        assertTrue(savedOtp.isUsed());

        // Reusing OTP must fail
        when(otpRepository.findTop1ByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(
                "an@gmail.com", VerificationOtp.OtpPurpose.PASSWORD_RESET))
                .thenReturn(Optional.empty());
        assertThrows(BadRequestException.class, () ->
                authService.resetPassword(new ResetPasswordRequest("an@gmail.com", devOtp, "ThirdPass@3")));
    }
}
