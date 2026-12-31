package com.phonehub.service;

import com.phonehub.dto.UserAddressDto;
import com.phonehub.dto.UserAddressRequest;
import com.phonehub.entity.User;
import com.phonehub.entity.UserAddress;
import com.phonehub.exception.ResourceNotFoundException;
import com.phonehub.repository.UserAddressRepository;
import com.phonehub.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UserAddressService {

    private final UserAddressRepository addressRepository;
    private final UserRepository userRepository;
    private final UserService userService;

    public UserAddressService(
            UserAddressRepository addressRepository,
            UserRepository userRepository,
            UserService userService
    ) {
        this.addressRepository = addressRepository;
        this.userRepository = userRepository;
        this.userService = userService;
    }

    @Transactional(readOnly = true)
    public List<UserAddressDto> getMyAddresses(String email) {
        User user = userService.getEntityByEmail(email);
        return addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(user.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public UserAddressDto createAddress(String email, UserAddressRequest req) {
        User user = userService.getEntityByEmail(email);
        long existingCount = addressRepository.countByUserId(user.getId());
        boolean makeDefault = req.isDefault() || existingCount == 0;

        if (makeDefault) {
            clearDefaultFlag(user.getId());
        }

        UserAddress addr = new UserAddress();
        addr.setUser(user);
        addr.setLabel(cleanLabel(req.getLabel()));
        addr.setRecipientName(req.getRecipientName().trim());
        addr.setPhone(req.getPhone().trim());
        addr.setAddressLine(req.getAddressLine().trim());
        addr.setDefault(makeDefault);

        UserAddress saved = addressRepository.save(addr);
        if (makeDefault) {
            syncUserDefaultAddress(user, saved);
        }
        return toDto(saved);
    }

    @Transactional
    public UserAddressDto updateAddress(String email, Long id, UserAddressRequest req) {
        User user = userService.getEntityByEmail(email);
        UserAddress addr = addressRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa chỉ #" + id));

        if (req.isDefault() && !addr.isDefault()) {
            clearDefaultFlag(user.getId());
            addr.setDefault(true);
        }

        addr.setLabel(cleanLabel(req.getLabel()));
        addr.setRecipientName(req.getRecipientName().trim());
        addr.setPhone(req.getPhone().trim());
        addr.setAddressLine(req.getAddressLine().trim());

        UserAddress saved = addressRepository.save(addr);
        if (saved.isDefault()) {
            syncUserDefaultAddress(user, saved);
        }
        return toDto(saved);
    }

    @Transactional
    public UserAddressDto setDefault(String email, Long id) {
        User user = userService.getEntityByEmail(email);
        UserAddress addr = addressRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa chỉ #" + id));

        clearDefaultFlag(user.getId());
        addr.setDefault(true);
        UserAddress saved = addressRepository.save(addr);
        syncUserDefaultAddress(user, saved);
        return toDto(saved);
    }

    @Transactional
    public void deleteAddress(String email, Long id) {
        User user = userService.getEntityByEmail(email);
        UserAddress addr = addressRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa chỉ #" + id));

        boolean wasDefault = addr.isDefault();
        addressRepository.delete(addr);

        if (wasDefault) {
            List<UserAddress> remaining = addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(user.getId());
            if (!remaining.isEmpty()) {
                UserAddress next = remaining.get(0);
                next.setDefault(true);
                addressRepository.save(next);
                syncUserDefaultAddress(user, next);
            }
        }
    }

    private void clearDefaultFlag(Long userId) {
        List<UserAddress> all = addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(userId);
        for (UserAddress a : all) {
            if (a.isDefault()) {
                a.setDefault(false);
                addressRepository.save(a);
            }
        }
    }

    private void syncUserDefaultAddress(User user, UserAddress defaultAddr) {
        user.setAddress(defaultAddr.getAddressLine());
        if (defaultAddr.getPhone() != null && !defaultAddr.getPhone().isBlank()) {
            user.setPhone(defaultAddr.getPhone());
        }
        userRepository.save(user);
    }

    private String cleanLabel(String label) {
        return (label != null && !label.isBlank()) ? label.trim() : "Nhà riêng";
    }

    public UserAddressDto toDto(UserAddress a) {
        return new UserAddressDto(
                a.getId(),
                a.getLabel(),
                a.getRecipientName(),
                a.getPhone(),
                a.getAddressLine(),
                a.isDefault(),
                a.getCreatedAt()
        );
    }
}
