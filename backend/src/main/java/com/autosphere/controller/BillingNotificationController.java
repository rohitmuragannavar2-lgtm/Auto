package com.autosphere.controller;

import com.autosphere.service.NotificationHelper;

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
    private final NotificationHelper notifications;

    public BillingNotificationController(
            JdbcTemplate database,
            NotificationHelper notifications
    ) {
        this.database = database;
        this.notifications = notifications;
    }

    private Map<String, Object> currentAccount(String email) {
        List<Map<String, Object>> rows = database.queryForList(
                "SELECT id, name, email, phone, role FROM owners WHERE email = ?",
                email
        );

        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }

        return rows.get(0);
    }

    private Long currentOwnerId(String email) {
        Map<String, Object> account = currentAccount(email);
        if (!"OWNER".equalsIgnoreCase(String.valueOf(account.get("role")))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Owner account required");
        }
        return ((Number) account.get("id")).longValue();
    }

    private List<Map<String, Object>> attachInvoiceItems(List<Map<String, Object>> invoices) {
        for (Map<String, Object> invoice : invoices) {
            Long invoiceId = ((Number) invoice.get("id")).longValue();
            List<Map<String, Object>> items = database.queryForList(
                    """
                    SELECT id,
                           description,
                           category,
                           quantity,
                           unit_price AS unitPrice,
                           line_total AS lineTotal
                    FROM service_invoice_items
                    WHERE invoice_id = ?
                    ORDER BY id ASC
                    """,
                    invoiceId
            );
            invoice.put("items", items);
        }
        return invoices;
    }

    @GetMapping("/notifications")
    public List<Map<String, Object>> myNotifications(Principal principal) {
        Map<String, Object> account = currentAccount(principal.getName());
        Long userId = ((Number) account.get("id")).longValue();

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
                userId
        );
    }

    @PutMapping("/notifications/{id}/read")
    public Map<String, Object> markRead(
            @PathVariable Long id,
            Principal principal
    ) {
        Map<String, Object> account = currentAccount(principal.getName());
        Long userId = ((Number) account.get("id")).longValue();
        int updatedRows = database.update(
                """
                UPDATE owner_notifications
                SET read_at = CURRENT_TIMESTAMP(6)
                WHERE id = ? AND owner_id = ?
                """,
                id,
                userId
        );

        if (updatedRows == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }

        return Map.of("message", "Notification marked as read");
    }

    @PutMapping("/notifications/read-all")
    public Map<String, Object> markAllRead(Principal principal) {
        Map<String, Object> account = currentAccount(principal.getName());
        Long userId = ((Number) account.get("id")).longValue();
        int updated = database.update(
                """
                UPDATE owner_notifications
                SET read_at = CURRENT_TIMESTAMP(6)
                WHERE owner_id = ? AND read_at IS NULL
                """,
                userId
        );
        return Map.of("updated", updated);
    }

    @GetMapping("/invoices")
    public List<Map<String, Object>> myInvoices(Principal principal) {
        Long ownerId = currentOwnerId(principal.getName());

        List<Map<String, Object>> list = database.queryForList(
                """
                SELECT si.id,
                       si.invoice_number AS invoiceNumber,
                       si.service_request_id AS serviceRequestId,
                       si.subtotal,
                       si.cgst_amount AS cgstAmount,
                       si.sgst_amount AS sgstAmount,
                       si.igst_amount AS igstAmount,
                       si.discount_amount AS discountAmount,
                       si.total_amount AS totalAmount,
                       si.amount_paid AS amountPaid,
                       si.payment_method AS paymentMethod,
                       si.payment_reference AS paymentReference,
                       si.payment_status AS paymentStatus,
                       si.razorpay_order_id AS razorpayOrderId,
                       si.razorpay_payment_id AS razorpayPaymentId,
                       si.paid_at AS paidAt,
                       si.created_at AS createdAt,
                       o.name AS ownerName,
                       o.email AS ownerEmail,
                       o.phone AS ownerPhone,
                       CONCAT(v.make, ' ', v.model_name, ' (', v.registration_number, ')') AS vehicleLabel,
                       sr.service_type AS serviceType
                FROM service_invoices si
                JOIN owners o ON o.id = si.owner_id
                JOIN service_requests sr ON sr.id = si.service_request_id
                JOIN vehicles v ON v.id = sr.vehicle_id
                WHERE si.owner_id = ?
                ORDER BY si.created_at DESC
                """,
                ownerId
        );

        return attachInvoiceItems(list);
    }

    @GetMapping("/invoices/{id}")
    public Map<String, Object> getInvoice(
            @PathVariable Long id,
            Principal principal
    ) {
        Map<String, Object> account = currentAccount(principal.getName());
        Long userId = ((Number) account.get("id")).longValue();
        String role = String.valueOf(account.get("role"));

        List<Map<String, Object>> rows = database.queryForList(
                """
                SELECT si.id,
                       si.owner_id AS ownerId,
                       si.invoice_number AS invoiceNumber,
                       si.service_request_id AS serviceRequestId,
                       si.subtotal,
                       si.cgst_amount AS cgstAmount,
                       si.sgst_amount AS sgstAmount,
                       si.igst_amount AS igstAmount,
                       si.discount_amount AS discountAmount,
                       si.total_amount AS totalAmount,
                       si.amount_paid AS amountPaid,
                       si.payment_method AS paymentMethod,
                       si.payment_reference AS paymentReference,
                       si.payment_status AS paymentStatus,
                       si.razorpay_order_id AS razorpayOrderId,
                       si.razorpay_payment_id AS razorpayPaymentId,
                       si.paid_at AS paidAt,
                       si.created_at AS createdAt,
                       o.name AS ownerName,
                       o.email AS ownerEmail,
                       o.phone AS ownerPhone,
                       CONCAT(v.make, ' ', v.model_name, ' (', v.registration_number, ')') AS vehicleLabel,
                       sr.service_type AS serviceType
                FROM service_invoices si
                JOIN owners o ON o.id = si.owner_id
                JOIN service_requests sr ON sr.id = si.service_request_id
                JOIN vehicles v ON v.id = sr.vehicle_id
                WHERE si.id = ?
                """,
                id
        );

        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Invoice not found");
        }

        Map<String, Object> invoice = rows.get(0);
        Long invoiceOwnerId = ((Number) invoice.get("ownerId")).longValue();
        if (!"ADMIN".equalsIgnoreCase(role) && !invoiceOwnerId.equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }

        return attachInvoiceItems(List.of(invoice)).get(0);
    }

    @PostMapping("/payments/razorpay/order")
    @Transactional
    public Map<String, Object> createRazorpayOrder(
            @RequestBody Map<String, Object> body,
            Principal principal
    ) {
        Map<String, Object> account = currentAccount(principal.getName());
        Long ownerId = currentOwnerId(principal.getName());
        Long invoiceId = requiredLong(body, "invoiceId");

        List<Map<String, Object>> rows = database.queryForList(
                "SELECT * FROM service_invoices WHERE id = ? AND owner_id = ?",
                invoiceId,
                ownerId
        );

        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Invoice not found");
        }

        Map<String, Object> invoice = rows.get(0);
        if ("PAID".equalsIgnoreCase(String.valueOf(invoice.get("payment_status")))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This invoice is already paid");
        }

        BigDecimal total = new BigDecimal(String.valueOf(invoice.get("total_amount")));
        long amountPaise = total.multiply(BigDecimal.valueOf(100)).longValue();

        String orderId = "order_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
        database.update(
                "UPDATE service_invoices SET razorpay_order_id = ? WHERE id = ?",
                orderId,
                invoiceId
        );

        return Map.of(
                "invoiceId", invoiceId,
                "invoiceNumber", String.valueOf(invoice.get("invoice_number")),
                "orderId", orderId,
                "amountPaise", amountPaise,
                "amountRupees", total,
                "currency", "INR",
                "customerName", String.valueOf(account.get("name")),
                "customerEmail", String.valueOf(account.get("email")),
                "customerPhone", account.get("phone") == null ? "" : String.valueOf(account.get("phone"))
        );
    }

    @PostMapping("/payments/razorpay/verify")
    @Transactional
    public Map<String, Object> verifyRazorpayPayment(
            @RequestBody Map<String, Object> body,
            Principal principal
    ) {
        Map<String, Object> account = currentAccount(principal.getName());
        Long ownerId = currentOwnerId(principal.getName());
        Long invoiceId = requiredLong(body, "invoiceId");

        List<Map<String, Object>> rows = database.queryForList(
                "SELECT * FROM service_invoices WHERE id = ? AND owner_id = ?",
                invoiceId,
                ownerId
        );

        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Invoice not found");
        }

        Map<String, Object> invoice = rows.get(0);
        if ("PAID".equalsIgnoreCase(String.valueOf(invoice.get("payment_status")))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This invoice is already paid");
        }

        String orderId = String.valueOf(body.getOrDefault("razorpayOrderId", invoice.get("razorpay_order_id")));
        String paymentId = String.valueOf(body.getOrDefault("razorpayPaymentId", "")).trim();
        if (paymentId.isEmpty()) {
            paymentId = "pay_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
        }
        String signature = String.valueOf(body.getOrDefault(
                "razorpaySignature",
                "sig_" + UUID.randomUUID().toString().replace("-", "").substring(0, 20)
        ));
        String channel = String.valueOf(body.getOrDefault("paymentMethod", "UPI")).trim().toUpperCase(Locale.ROOT);
        String methodLabel = "RAZORPAY (" + channel + ")";

        database.update(
                """
                UPDATE service_invoices
                SET amount_paid = total_amount,
                    payment_method = ?,
                    payment_reference = ?,
                    razorpay_order_id = ?,
                    razorpay_payment_id = ?,
                    razorpay_signature = ?,
                    payment_status = 'PAID',
                    paid_at = CURRENT_TIMESTAMP(6)
                WHERE id = ?
                """,
                methodLabel,
                paymentId,
                orderId,
                paymentId,
                signature,
                invoiceId
        );

        String invoiceNumber = String.valueOf(invoice.get("invoice_number"));
        BigDecimal total = new BigDecimal(String.valueOf(invoice.get("total_amount")));

        notifications.notifyUser(
                ownerId,
                null,
                "PAYMENT",
                "Payment completed via Razorpay",
                "Payment of ₹" + total + " for invoice " + invoiceNumber + " succeeded (" + paymentId + "). Your invoice PDF is ready."
        );
        notifications.notifyWorkshopTeam(
                null,
                "PAYMENT",
                "Invoice " + invoiceNumber + " paid",
                account.get("name") + " completed Razorpay payment of ₹" + total + " (" + paymentId + ")."
        );

        return Map.of(
                "status", "PAID",
                "invoiceId", invoiceId,
                "invoiceNumber", invoiceNumber,
                "razorpayOrderId", orderId,
                "razorpayPaymentId", paymentId,
                "paymentMethod", methodLabel,
                "amountPaid", total,
                "invoice", getInvoice(invoiceId, principal)
        );
    }

    @GetMapping("/admin/notifications")
    public List<Map<String, Object>> allOwnerNotifications() {
        return database.queryForList(
                """
                SELECT notification.id,
                       notification.owner_id AS ownerId,
                       owner.name AS ownerName,
                       owner.role AS recipientRole,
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
        List<Map<String, Object>> list = database.queryForList(
                """
                SELECT invoice.id,
                       invoice.invoice_number AS invoiceNumber,
                       invoice.service_request_id AS serviceRequestId,
                       invoice.owner_id AS ownerId,
                       invoice.subtotal,
                       invoice.cgst_amount AS cgstAmount,
                       invoice.sgst_amount AS sgstAmount,
                       invoice.igst_amount AS igstAmount,
                       invoice.discount_amount AS discountAmount,
                       invoice.total_amount AS totalAmount,
                       invoice.amount_paid AS amountPaid,
                       invoice.payment_method AS paymentMethod,
                       invoice.payment_reference AS paymentReference,
                       invoice.payment_status AS paymentStatus,
                       invoice.razorpay_order_id AS razorpayOrderId,
                       invoice.razorpay_payment_id AS razorpayPaymentId,
                       invoice.paid_at AS paidAt,
                       invoice.created_at AS createdAt,
                       owner.name AS ownerName,
                       owner.email AS ownerEmail,
                       owner.phone AS ownerPhone,
                       CONCAT(v.make, ' ', v.model_name, ' (', v.registration_number, ')') AS vehicleLabel,
                       sr.service_type AS serviceType
                FROM service_invoices invoice
                JOIN owners owner ON owner.id = invoice.owner_id
                JOIN service_requests sr ON sr.id = invoice.service_request_id
                JOIN vehicles v ON v.id = sr.vehicle_id
                ORDER BY invoice.created_at DESC
                """
        );
        return attachInvoiceItems(list);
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

        notifications.notifyUser(
                ownerId,
                null,
                "BILL",
                "New service invoice",
                "Invoice " + invoiceNumber + " has been generated for Request #" + serviceRequestId + ". Total: ₹"
                        + total + ". Open Bills & notifications to pay via Razorpay."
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

        notifications.notifyUser(
                ownerId,
                null,
                "PAYMENT",
                "Payment completed",
                "Payment for invoice " + invoiceNumber
                        + " has been marked as completed. Your bill is ready in Bills & notifications."
        );
        notifications.notifyRole(
                "SERVICE",
                null,
                "PAYMENT",
                "Payment completed for " + invoiceNumber,
                "Admin recorded payment of ₹" + total + " for invoice " + invoiceNumber + "."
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
