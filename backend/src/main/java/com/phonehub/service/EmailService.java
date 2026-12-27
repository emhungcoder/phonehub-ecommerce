package com.phonehub.service;

import com.phonehub.entity.VerificationOtp;
import com.phonehub.exception.BadRequestException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;

    @Value("${app.mail.enabled:false}")
    private boolean mailEnabled;

    @Value("${app.mail.from:no-reply@phonehub.vn}")
    private String mailFrom;

    public EmailService(ObjectProvider<JavaMailSender> mailSenderProvider) {
        this.mailSenderProvider = mailSenderProvider;
    }

    public boolean isMailEnabled() {
        return mailEnabled;
    }

    /**
     * Gửi mã OTP 6 số qua SMTP Gmail khi app.mail.enabled=true.
     * Khi app.mail.enabled=false (môi trường dev/demo), ghi log và trả về false để AuthService hỗ trợ test.
     */
    public boolean sendOtpEmail(String toEmail, String fullName, String otpCode, VerificationOtp.OtpPurpose purpose) {
        String recipientName = (fullName != null && !fullName.isBlank()) ? fullName.trim() : "Quý khách";
        String subject;
        String body;

        if (purpose == VerificationOtp.OtpPurpose.EMAIL_VERIFY) {
            subject = "[PhoneHub] Mã OTP xác thực Gmail của bạn";
            body = "Xin chào " + recipientName + ",\n\n"
                    + "Cảm ơn bạn đã đăng ký tài khoản PhoneHub.\n"
                    + "Mã OTP xác thực Gmail của bạn là: " + otpCode + "\n\n"
                    + "Mã có hiệu lực trong vòng 10 phút và chỉ sử dụng 1 lần. "
                    + "Vui lòng không chia sẻ mã này cho bất kỳ ai.\n\n"
                    + "Trân trọng,\nPhoneHub Store";
        } else {
            subject = "[PhoneHub] Mã OTP đặt lại mật khẩu";
            body = "Xin chào " + recipientName + ",\n\n"
                    + "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản " + toEmail + ".\n"
                    + "Mã OTP đặt lại mật khẩu của bạn là: " + otpCode + "\n\n"
                    + "Mã có hiệu lực trong vòng 10 phút. Nếu bạn không thực hiện yêu cầu này, "
                    + "hãy bỏ qua email này.\n\n"
                    + "Trân trọng,\nPhoneHub Store";
        }

        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailEnabled && mailSender != null) {
            try {
                SimpleMailMessage mail = new SimpleMailMessage();
                mail.setFrom(mailFrom);
                mail.setTo(toEmail);
                mail.setSubject(subject);
                mail.setText(body);
                mailSender.send(mail);
                log.info("Sent {} OTP email to {}", purpose, toEmail);
                return true;
            } catch (Exception ex) {
                log.error("Failed to send {} OTP email to {}: {}", purpose, toEmail, ex.getMessage());
                throw new BadRequestException(
                        "Không thể gửi email xác thực lúc này. Vui lòng kiểm tra cấu hình SMTP hoặc thử lại sau.");
            }
        }

        log.info("[DEV OTP EMAIL] Purpose: {} | To: {} | OTP: {}", purpose, toEmail, otpCode);
        return false;
    }
}
