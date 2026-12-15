package com.autosphere.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class NotificationHelper {

    private final JdbcTemplate database;

    public NotificationHelper(JdbcTemplate database) {
        this.database = database;
    }

    public void notifyUser(Long userId, Long vehicleId, String type, String title, String message) {
        if (userId == null) {
            return;
        }
        database.update(
                """
                INSERT INTO owner_notifications (owner_id, vehicle_id, notification_type, title, message)
                VALUES (?, ?, ?, ?, ?)
                """,
                userId,
                vehicleId,
                type,
                truncate(title, 160),
                truncate(message, 1000)
        );
    }

    public void notifyRole(String role, Long vehicleId, String type, String title, String message) {
        List<Long> userIds = database.query(
                "SELECT id FROM owners WHERE UPPER(role) = UPPER(?)",
                (rs, rowNum) -> rs.getLong("id"),
                role
        );
        for (Long userId : userIds) {
            notifyUser(userId, vehicleId, type, title, message);
        }
    }

    public void notifyWorkshopTeam(Long vehicleId, String type, String title, String message) {
        notifyRole("ADMIN", vehicleId, type, title, message);
        notifyRole("SERVICE", vehicleId, type, title, message);
    }

    private String truncate(String value, int maxLen) {
        if (value == null) return "";
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }
}
