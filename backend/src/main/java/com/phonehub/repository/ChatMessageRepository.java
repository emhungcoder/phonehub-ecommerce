package com.phonehub.repository;

import com.phonehub.entity.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findByRoomIdOrderByCreatedAtAsc(String roomId);

    @Query("SELECT DISTINCT c.roomId FROM ChatMessage c")
    List<String> findDistinctRoomIds();

    ChatMessage findTop1ByRoomIdOrderByCreatedAtDesc(String roomId);

    long countByRoomIdAndSenderRoleAndReadByAdminFalse(String roomId, String senderRole);

    long countByRoomIdAndSenderRoleAndReadByCustomerFalse(String roomId, String senderRole);

    long countBySenderRoleAndReadByAdminFalse(String senderRole);

    @Modifying
    @Query("UPDATE ChatMessage c SET c.readByAdmin = true WHERE c.roomId = :roomId AND c.readByAdmin = false")
    void markRoomAsReadByAdmin(@Param("roomId") String roomId);

    @Modifying
    @Query("UPDATE ChatMessage c SET c.readByCustomer = true WHERE c.roomId = :roomId AND c.readByCustomer = false")
    void markRoomAsReadByCustomer(@Param("roomId") String roomId);
}
