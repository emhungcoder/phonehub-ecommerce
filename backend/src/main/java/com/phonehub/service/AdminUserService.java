package com.phonehub.service;

import com.phonehub.dto.AdminUserDto;
import com.phonehub.dto.CreateStaffRequest;
import com.phonehub.entity.MembershipTier;
import com.phonehub.entity.Role;
import com.phonehub.entity.User;
import com.phonehub.exception.BadRequestException;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.OrderRepository;
import com.phonehub.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
public class AdminUserService {

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final PasswordEncoder passwordEncoder;
    private final ActivityLogService activityLogService;

    public AdminUserService(
            UserRepository userRepository,
            OrderRepository orderRepository,
            PasswordEncoder passwordEncoder,
            ActivityLogService activityLogService
    ) {
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
        this.passwordEncoder = passwordEncoder;
        this.activityLogService = activityLogService;
    }

    @Transactional(readOnly = true)
    public List<AdminUserDto> getAllUsers(String roleFilter, String keyword) {
        String kw = keyword != null ? keyword.trim().toLowerCase(Locale.ROOT) : "";
        Map<Long, Long> orderCountByUser = new HashMap<>();
        orderRepository.findAll().forEach(o -> {
            if (o.getUser() != null) {
                orderCountByUser.merge(o.getUser().getId(), 1L, Long::sum);
            }
        });

        return userRepository.findAll().stream()
                .filter(u -> {
                    if (roleFilter == null || roleFilter.isBlank() || "ALL".equalsIgnoreCase(roleFilter)) {
                        return true;
                    }
                    if ("ROLE_SUPER_ADMIN".equalsIgnoreCase(roleFilter)) {
                        return u.getRole().isSuperAdmin();
                    }
                    return u.getRole().name().equalsIgnoreCase(roleFilter);
                })
                .filter(u -> kw.isEmpty()
                        || u.getFullName().toLowerCase(Locale.ROOT).contains(kw)
                        || u.getEmail().toLowerCase(Locale.ROOT).contains(kw)
                        || (u.getPhone() != null && u.getPhone().toLowerCase(Locale.ROOT).contains(kw)))
                .sorted(Comparator.comparing(User::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(u -> toDto(u, orderCountByUser.getOrDefault(u.getId(), 0L)))
                .toList();
    }

    @Transactional
    public AdminUserDto createStaff(CreateStaffRequest req) {
        String email = req.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(email)) {
            throw new BadRequestException("Email '" + email + "' đã tồn tại trên hệ thống");
        }
        Role role = req.getRole() != null ? req.getRole() : Role.ROLE_STAFF;
        if (role == Role.ROLE_ADMIN) {
            role = Role.ROLE_SUPER_ADMIN;
        }

        User user = new User();
        user.setFullName(req.getFullName().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setPhone(req.getPhone() != null ? req.getPhone().trim() : null);
        user.setRole(role);
        user.setEnabled(true);

        User saved = userRepository.save(user);
        if (activityLogService != null) {
            activityLogService.logCurrent(
                    "CREATE_STAFF",
                    "USER",
                    String.valueOf(saved.getId()),
                    "Tạo tài khoản " + saved.getRole().name() + " cho " + saved.getEmail(),
                    "Họ tên: " + saved.getFullName()
            );
        }
        return toDto(saved, 0L);
    }

    @Transactional
    public AdminUserDto updateRole(Long userId, Role nextRole, String currentActorEmail) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản #" + userId));
        if (target.getEmail().equalsIgnoreCase(currentActorEmail)) {
            throw new BadRequestException("Không thể tự thay đổi vai trò của chính mình");
        }
        Role normalized = nextRole == Role.ROLE_ADMIN ? Role.ROLE_SUPER_ADMIN : nextRole;
        Role oldRole = target.getRole();
        target.setRole(normalized);
        User saved = userRepository.save(target);

        if (activityLogService != null) {
            activityLogService.logCurrent(
                    "UPDATE_USER_ROLE",
                    "USER",
                    String.valueOf(saved.getId()),
                    "Đổi vai trò " + saved.getEmail() + ": " + oldRole + " -> " + normalized,
                    null
            );
        }
        long orders = orderRepository.findByUserIdOrderByCreatedAtDesc(saved.getId()).size();
        return toDto(saved, orders);
    }

    @Transactional
    public AdminUserDto toggleEnabled(Long userId, String currentActorEmail) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản #" + userId));
        if (target.getEmail().equalsIgnoreCase(currentActorEmail)) {
            throw new BadRequestException("Không thể tự khóa tài khoản của chính mình");
        }
        target.setEnabled(!target.isEnabled());
        User saved = userRepository.save(target);

        if (activityLogService != null) {
            activityLogService.logCurrent(
                    "TOGGLE_USER_STATUS",
                    "USER",
                    String.valueOf(saved.getId()),
                    (saved.isEnabled() ? "Mở khóa" : "Khóa") + " tài khoản " + saved.getEmail(),
                    null
            );
        }
        long orders = orderRepository.findByUserIdOrderByCreatedAtDesc(saved.getId()).size();
        return toDto(saved, orders);
    }

    private AdminUserDto toDto(User u, long orderCount) {
        MembershipTier tier = u.getMembershipTier() != null ? u.getMembershipTier() : MembershipTier.MEMBER;
        return new AdminUserDto(
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                u.getPhone(),
                u.getRole().name(),
                u.isEnabled(),
                tier.name(),
                tier.getDisplayName(),
                u.getLoyaltyPoints() != null ? u.getLoyaltyPoints() : 0,
                u.getTotalSpent() != null ? u.getTotalSpent() : BigDecimal.ZERO,
                orderCount,
                u.getCreatedAt()
        );
    }
}
