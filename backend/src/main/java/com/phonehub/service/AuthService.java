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
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class AuthService {

    private static final int OTP_EXPIRE_MINUTES = 10;
    private static final int RESEND_COOLDOWN_SECONDS = 60;
    private static final int MAX_OTP_ATTEMPTS = 5;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final CustomUserDetailsService userDetailsService;
    private final UserService userService;
    private final VerificationOtpRepository otpRepository;
    private final EmailService emailService;
    private final SecureRandom secureRandom = new SecureRandom();

    @Autowired
    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthenticationManager authenticationManager,
            CustomUserDetailsService userDetailsService,
            UserService userService,
            VerificationOtpRepository otpRepository,
            EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authenticationManager = authenticationManager;
        this.userDetailsService = userDetailsService;
        this.userService = userService;
        this.otpRepository = otpRepository;
        this.emailService = emailService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = normalizeEmail(request.getEmail());
        Optional<User> existingOpt = userRepository.findByEmail(normalizedEmail);

        User user;
        if (existingOpt.isPresent()) {
            User existing = existingOpt.get();
            if (existing.isEmailVerified()) {
                throw new BadRequestException("Email đã được sử dụng. Vui lòng chọn email khác.");
            }
            // Refresh unverified pending account details so user can complete verification smoothly
            existing.setFullName(request.getFullName().trim());
            existing.setPassword(passwordEncoder.encode(request.getPassword()));
            existing.setPhone(request.getPhone() != null ? request.getPhone().trim() : null);
            existing.setAddress(request.getAddress() != null ? request.getAddress().trim() : null);
            user = userRepository.save(existing);
        } else {
            user = new User();
            user.setFullName(request.getFullName().trim());
            user.setEmail(normalizedEmail);
            user.setPassword(passwordEncoder.encode(request.getPassword()));
            user.setPhone(request.getPhone() != null ? request.getPhone().trim() : null);
            user.setAddress(request.getAddress() != null ? request.getAddress().trim() : null);
            user.setRole(Role.ROLE_USER);
            user.setEnabled(true);
            user.setEmailVerified(false);
            user = userRepository.save(user);
        }

        String devOtp = issueAndSendOtp(user, VerificationOtp.OtpPurpose.EMAIL_VERIFY);

        AuthResponse response = new AuthResponse();
        response.setToken(null);
        response.setUser(userService.toDto(user));
        response.setRequiresVerification(true);
        response.setMessage("Đăng ký thành công! Vui lòng nhập mã OTP 6 số đã gửi tới Gmail của bạn.");
        response.setDevOtp(devOtp);
        return response;
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public AuthResponse verifyEmail(VerifyEmailRequest request) {
        String normalizedEmail = normalizeEmail(request.getEmail());
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("Không tìm thấy tài khoản với email này"));

        if (user.isEmailVerified()) {
            throw new BadRequestException("Email này đã được xác thực. Bạn có thể đăng nhập ngay.");
        }

        verifyOtpOrThrow(normalizedEmail, request.getOtp(), VerificationOtp.OtpPurpose.EMAIL_VERIFY);

        user.setEmailVerified(true);
        User saved = userRepository.save(user);
        UserDetails userDetails = userDetailsService.loadUserByUsername(saved.getEmail());
        String token = jwtService.generateToken(userDetails, saved.getRole().name());

        AuthResponse response = new AuthResponse(token, userService.toDto(saved));
        response.setMessage("Xác thực Gmail thành công!");
        return response;
    }

    @Transactional
    public Map<String, Object> resendVerificationOtp(String email) {
        String normalizedEmail = normalizeEmail(email);
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("Không tìm thấy tài khoản với email này"));

        if (user.isEmailVerified()) {
            throw new BadRequestException("Email này đã được xác thực. Bạn có thể đăng nhập ngay.");
        }

        String devOtp = issueAndSendOtp(user, VerificationOtp.OtpPurpose.EMAIL_VERIFY);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Đã gửi lại mã OTP xác thực tới " + normalizedEmail);
        body.put("cooldownSeconds", RESEND_COOLDOWN_SECONDS);
        if (devOtp != null) {
            body.put("devOtp", devOtp);
        }
        return body;
    }

    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = normalizeEmail(request.getEmail());
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.getPassword())
        );

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("Email hoặc mật khẩu không chính xác"));

        if (!user.isEmailVerified()) {
            throw new EmailNotVerifiedException(
                    user.getEmail(),
                    "Tài khoản chưa xác thực Gmail. Vui lòng nhập mã OTP xác thực trước khi đăng nhập."
            );
        }

        UserDetails userDetails = userDetailsService.loadUserByUsername(user.getEmail());
        String token = jwtService.generateToken(userDetails, user.getRole().name());
        UserDto userDto = userService.toDto(user);

        return new AuthResponse(token, userDto);
    }

    @Transactional
    public Map<String, Object> forgotPassword(String email) {
        String normalizedEmail = normalizeEmail(email);
        String devOtp = null;

        Optional<User> userOpt = userRepository.findByEmail(normalizedEmail);
        if (userOpt.isPresent()) {
            devOtp = issueAndSendOtp(userOpt.get(), VerificationOtp.OtpPurpose.PASSWORD_RESET);
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Nếu email tồn tại trong hệ thống, mã OTP đặt lại mật khẩu đã được gửi về Gmail của bạn.");
        body.put("cooldownSeconds", RESEND_COOLDOWN_SECONDS);
        if (devOtp != null) {
            body.put("devOtp", devOtp);
        }
        return body;
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public Map<String, Object> resetPassword(ResetPasswordRequest request) {
        String normalizedEmail = normalizeEmail(request.getEmail());
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("Mã OTP không hợp lệ hoặc đã hết hạn"));

        verifyOtpOrThrow(normalizedEmail, request.getOtp(), VerificationOtp.OtpPurpose.PASSWORD_RESET);

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        user.setEmailVerified(true);
        userRepository.save(user);

        return Map.of("message", "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.");
    }

    private String issueAndSendOtp(User user, VerificationOtp.OtpPurpose purpose) {
        LocalDateTime now = LocalDateTime.now();

        otpRepository.findTop1ByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(user.getEmail(), purpose)
                .ifPresent(latest -> {
                    LocalDateTime allowedAt = latest.getCreatedAt().plusSeconds(RESEND_COOLDOWN_SECONDS);
                    if (allowedAt.isAfter(now)) {
                        long remaining = Math.max(1, Duration.between(now, allowedAt).getSeconds());
                        throw new BadRequestException("Vui lòng đợi " + remaining + " giây trước khi gửi lại mã OTP.");
                    }
                });

        List<VerificationOtp> oldUnused = otpRepository.findByEmailIgnoreCaseAndPurposeAndUsedFalse(user.getEmail(), purpose);
        if (!oldUnused.isEmpty()) {
            for (VerificationOtp old : oldUnused) {
                old.setUsed(true);
            }
            otpRepository.saveAll(oldUnused);
        }

        String rawOtp = String.format("%06d", secureRandom.nextInt(1_000_000));
        VerificationOtp entity = new VerificationOtp();
        entity.setEmail(user.getEmail());
        entity.setOtpHash(passwordEncoder.encode(rawOtp));
        entity.setPurpose(purpose);
        entity.setExpiresAt(now.plusMinutes(OTP_EXPIRE_MINUTES));
        entity.setAttempts(0);
        entity.setUsed(false);
        entity.setCreatedAt(now);
        otpRepository.save(entity);

        boolean sentBySmtp = emailService.sendOtpEmail(user.getEmail(), user.getFullName(), rawOtp, purpose);
        return sentBySmtp ? null : rawOtp;
    }

    private void verifyOtpOrThrow(String normalizedEmail, String rawOtp, VerificationOtp.OtpPurpose purpose) {
        VerificationOtp otp = otpRepository
                .findTop1ByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(normalizedEmail, purpose)
                .orElseThrow(() -> new BadRequestException(
                        "Mã OTP không tồn tại hoặc đã được sử dụng. Vui lòng yêu cầu mã mới."));

        if (otp.getExpiresAt().isBefore(LocalDateTime.now())) {
            otp.setUsed(true);
            otpRepository.save(otp);
            throw new BadRequestException("Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.");
        }

        if (otp.getAttempts() >= MAX_OTP_ATTEMPTS) {
            otp.setUsed(true);
            otpRepository.save(otp);
            throw new BadRequestException("Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu mã mới.");
        }

        if (!passwordEncoder.matches(rawOtp.trim(), otp.getOtpHash())) {
            int nextAttempts = otp.getAttempts() + 1;
            otp.setAttempts(nextAttempts);
            if (nextAttempts >= MAX_OTP_ATTEMPTS) {
                otp.setUsed(true);
            }
            otpRepository.save(otp);
            int remaining = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
            if (remaining == 0) {
                throw new BadRequestException("Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu mã mới.");
            }
            throw new BadRequestException("Mã OTP không chính xác (còn " + remaining + " lần thử).");
        }

        otp.setUsed(true);
        otpRepository.save(otp);
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }
}
