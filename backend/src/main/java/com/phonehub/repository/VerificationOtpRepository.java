package com.phonehub.repository;

import com.phonehub.entity.VerificationOtp;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VerificationOtpRepository extends JpaRepository<VerificationOtp, Long> {

    Optional<VerificationOtp> findTop1ByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(
            String email, VerificationOtp.OtpPurpose purpose);

    Optional<VerificationOtp> findTop1ByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(
            String email, VerificationOtp.OtpPurpose purpose);

    List<VerificationOtp> findByEmailIgnoreCaseAndPurposeAndUsedFalse(
            String email, VerificationOtp.OtpPurpose purpose);
}
