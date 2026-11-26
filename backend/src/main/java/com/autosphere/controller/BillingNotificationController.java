package com.autosphere.controller;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class BillingNotificationController {

    private final JdbcTemplate database;

    public BillingNotificationController(JdbcTemplate database) {
        this.database = database;
    }

    private Long currentOwnerId(String email) {
        List<Long> ownerIds = database.query(
                "SELECT id FROM owners WHERE email = ? AND role = 'OWNER'",
                (resultSet, rowNumber) -> resultSet.getLong("id"),
                email
        );

        if (ownerIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }

        return ownerIds.get(0);
    }

    @GetMapping("/notifications")
    public List<Map<String, Object>> myNotifications(Principal principal) {
        Long ownerId = currentOwnerId(principal.getName());

        return database.queryForList(
                """
                SELECT id,
                       vehicle_id AS vehicleId,
                       notification_type AS type,
                       title,
                       message,
                       due_at AS dueAt,
                       read_at AS readAt,
                       created_at AS createdAt
                FROM owner_notifications
                WHERE owner_id = ?
                ORDER BY created_at DESC
                """,
                ownerId
        );
    }

    @PutMapping("/notifications/{id}/read")
    public Map<String, Object> markRead(
            @PathVariable Long id,
            Principal principal
    ) {
        Long ownerId = currentOwnerId(principal.getName());
        int updatedRows = database.update(
                """
                UPDATE owner_notifications
                SET read_at = CURRENT_TIMESTAMP(6)
                WHERE id = ? AND owner_id = ?
                """,
                id,
                ownerId
        );

        if (updatedRows == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }

        return Map.of("message", "Notification marked as read");
    }

    @GetMapping("/invoices")
    public List<Map<String, Object>> myInvoices(Principal principal) {
        Long ownerId = currentOwnerId(principal.getName());

        return database.queryForList(
                """
                SELECT id,
                       invoice_number AS invoiceNumber,
                       service_request_id AS serviceRequestId,
                       subtotal,
                       cgst_amount AS cgstAmount,
                       sgst_amount AS sgstAmount,
                       igst_amount AS igstAmount,
                       discount_amount AS discountAmount,
                       total_amount AS totalAmount,
                       amount_paid AS amountPaid,
                       payment_method AS paymentMethod,
                       payment_status AS paymentStatus,
                       paid_at AS paidAt,
                       created_at AS createdAt
                FROM service_invoices
                WHERE owner_id = ?
                ORDER BY created_at DESC
                """,
                ownerId
        );
    }

    @GetMapping("/admin/notifications")
    public List<Map<String, Object>> allOwnerNotifications() {
        return database.queryForList(
                """
                SELECT notification.id,
                       notification.owner_id AS ownerId,
                       owner.name AS ownerName,
                       notification.notification_type AS type,
                       notification.title,
                       notification.message,
                       notification.read_at AS readAt,
                       notification.created_at AS createdAt
                FROM owner_notifications notification
                JOIN owners owner ON owner.id = notification.owner_id
                ORDER BY notification.created_at DESC
                """
        );
    }

    @GetMapping("/admin/billing/invoices")
    public List<Map<String, Object>> allInvoices() {
        return database.queryForList(
                """
                SELECT invoice.*,
                       owner.name AS ownerName,
                       owner.email AS ownerEmail
                FROM service_invoices invoice
                JOIN owners owner ON owner.id = invoice.owner_id
                ORDER BY invoice.created_at DESC
                """
        );
    }

    @PostMapping("/admin/billing/invoices")
    @Transactional
    public Map<String, Object> createInvoice(
            @RequestBody Map<String, Object> body
    ) {
        Long ownerId = requiredLong(body, "ownerId");
        Long serviceRequestId = requiredLong(body, "serviceRequestId");

        Integer matchingRequests = database.queryForObject(
                "SELECT COUNT(*) FROM service_requests WHERE id = ? AND owner_id = ?",
                Integer.class,
                serviceRequestId,
                ownerId
        );

        if (matchingRequests == null || matchingRequests == 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The selected service request does not belong to this owner."
            );
        }

        Object rawItems = body.get("items");
        if (!(rawItems instanceof List<?> items) || items.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Add at least one service item."
            );
        }

        BigDecimal subtotal = BigDecimal.ZERO;
        for (Object rawItem : items) {
            if (!(rawItem instanceof Map<?, ?> item)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Each invoice item must be an object."
                );
            }

            int quantity = integerValue(item.get("quantity"), 1);
            BigDecimal unitPrice = decimalValue(item.get("unitPrice"), "unitPrice");

            if (quantity < 1 || unitPrice.signum() < 0) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invoice item quantity and price are invalid."
                );
            }

            subtotal = subtotal.add(
                    unitPrice.multiply(BigDecimal.valueOf(quantity))
            );
        }

        BigDecimal cgst = nonNegativeAmount(body, "cgstAmount");
        BigDecimal sgst = nonNegativeAmount(body, "sgstAmount");
        BigDecimal igst = nonNegativeAmount(body, "igstAmount");
        BigDecimal discount = nonNegativeAmount(body, "discountAmount");
        BigDecimal total = subtotal.add(cgst).add(sgst).add(igst).subtract(discount);

        if (total.signum() < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invoice total cannot be negative."
            );
        }

        String invoiceNumber = "AS-" + UUID.randomUUID()
                .toString()
                .replace("-", "")
                .substring(0, 12)
                .toUpperCase(Locale.ROOT);

        database.update(
                """
                INSERT INTO service_invoices (
                    invoice_number,
                    service_request_id,
                    owner_id,
                    subtotal,
                    cgst_amount,
                    sgst_amount,
                    igst_amount,
                    discount_amount,
                    total_amount,
                    payment_status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'UNPAID')
                """,
                invoiceNumber,
                serviceRequestId,
                ownerId,
                subtotal,
                cgst,
                sgst,
                igst,
                discount,
                total
        );

        Long invoiceId = database.queryForObject(
                "SELECT LAST_INSERT_ID()",
                Long.class
        );

        for (Object rawItem : items) {
            Map<?, ?> item = (Map<?, ?>) rawItem;
            int quantity = integerValue(item.get("quantity"), 1);
            BigDecimal unitPrice = decimalValue(item.get("unitPrice"), "unitPrice");
            Object descriptionValue = item.get("description");
            Object categoryValue = item.get("category");
            String description = descriptionValue == null
                    ? "Service item"
                    : String.valueOf(descriptionValue);
            String category = categoryValue == null
                    ? "PART"
                    : String.valueOf(categoryValue);

            database.update(
                    """
                    INSERT INTO service_invoice_items (
                        invoice_id,
                        description,
                        category,
                        quantity,
                        unit_price,
                        line_total
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    invoiceId,
                    description,
                    category,
                    quantity,
                    unitPrice,
                    unitPrice.multiply(BigDecimal.valueOf(quantity))
            );
        }

        database.update(
                """
                INSERT INTO owner_notifications (
                    owner_id,
                    notification_type,
                    title,
                    message
                )
                VALUES (?, 'BILL', 'New service invoice', ?)
                """,
                ownerId,
                "Invoice " + invoiceNumber + " has been generated. Total: ₹"
                        + total + ". Payment is pending."
        );

        return Map.of(
                "id", invoiceId,
                "invoiceNumber", invoiceNumber,
                "subtotal", subtotal,
                "totalAmount", total,
                "paymentStatus", "UNPAID"
        );
    }

    @PutMapping("/admin/billing/invoices/{id}/payment")
    @Transactional
    public Map<String, Object> recordPayment(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        Map<String, Object> invoice;
        try {
            invoice = database.queryForMap(
                    "SELECT * FROM service_invoices WHERE id = ?",
                    id
            );
        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Invoice not found."
            );
        }

        if ("PAID".equalsIgnoreCase(
                String.valueOf(invoice.get("payment_status"))
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This invoice has already been marked as paid."
            );
        }

        BigDecimal total = new BigDecimal(
                String.valueOf(invoice.get("total_amount"))
        );
        BigDecimal amountPaid = decimalValue(
                body.getOrDefault("amountPaid", total),
                "amountPaid"
        );

        if (amountPaid.compareTo(total) < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The amount must cover the full invoice total."
            );
        }

        String paymentMethod = String.valueOf(
                body.getOrDefault("paymentMethod", "CASH")
        );
        String paymentReference = String.valueOf(
                body.getOrDefault("paymentReference", "")
        );

        database.update(
                """
                UPDATE service_invoices
                SET amount_paid = total_amount,
                    payment_method = ?,
                    payment_reference = ?,
                    payment_status = 'PAID',
                    paid_at = CURRENT_TIMESTAMP(6)
                WHERE id = ?
                """,
                paymentMethod,
                paymentReference,
                id
        );

        Long ownerId = ((Number) invoice.get("owner_id")).longValue();
        String invoiceNumber = String.valueOf(invoice.get("invoice_number"));

        database.update(
                """
                INSERT INTO owner_notifications (
                    owner_id,
                    notification_type,
                    title,
                    message
                )
                VALUES (?, 'PAYMENT', 'Payment completed', ?)
                """,
                ownerId,
                "Payment for invoice " + invoiceNumber
                        + " has been marked as completed. Your bill is ready in My Bills."
        );

        return Map.of(
                "message", "Payment recorded and owner notified.",
                "invoiceId", id,
                "paymentStatus", "PAID"
        );
    }

    @PostMapping("/admin/notifications")
    public Map<String, Object> sendNotification(
            @RequestBody Map<String, Object> body
    ) {
        String title = String.valueOf(body.getOrDefault("title", "")).trim();
        String message = String.valueOf(body.getOrDefault("message", "")).trim();
        Object recipient = body.get("ownerId");

        if (title.isEmpty() || message.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Title and message are required."
            );
        }

        int recipients;
        if (recipient == null || "ALL".equalsIgnoreCase(String.valueOf(recipient))) {
            recipients = database.update(
                    """
                    INSERT INTO owner_notifications (
                        owner_id,
                        notification_type,
                        title,
                        message
                    )
                    SELECT id, 'ADMIN', ?, ?
                    FROM owners
                    WHERE role = 'OWNER'
                    """,
                    title,
                    message
            );
        } else {
            Long ownerId = Long.valueOf(String.valueOf(recipient));
            Integer ownerExists = database.queryForObject(
                    "SELECT COUNT(*) FROM owners WHERE id = ? AND role = 'OWNER'",
                    Integer.class,
                    ownerId
            );

            if (ownerExists == null || ownerExists == 0) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Owner account not found."
                );
            }

            recipients = database.update(
                    """
                    INSERT INTO owner_notifications (
                        owner_id,
                        notification_type,
                        title,
                        message
                    )
                    VALUES (?, 'ADMIN', ?, ?)
                    """,
                    ownerId,
                    title,
                    message
            );
        }

        return Map.of(
                "message", "Notification saved for owners.",
                "recipients", recipients
        );
    }

    private Long requiredLong(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    field + " is required."
            );
        }

        try {
            return Long.valueOf(String.valueOf(value));
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    field + " must be a valid number."
            );
        }
    }

    private int integerValue(Object value, int fallback) {
        if (value == null) {
            return fallback;
        }

        try {
            return Integer.parseInt(String.valueOf(value));
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Quantity must be a whole number."
            );
        }
    }

    private BigDecimal decimalValue(Object value, String field) {
        if (value == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    field + " is required."
            );
        }

        try {
            return new BigDecimal(String.valueOf(value));
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    field + " must be a valid amount."
            );
        }
    }

    private BigDecimal nonNegativeAmount(
            Map<String, Object> body,
            String field
    ) {
        BigDecimal amount = decimalValue(body.getOrDefault(field, "0"), field);
        if (amount.signum() < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    field + " cannot be negative."
            );
        }
        return amount;
    }
}
