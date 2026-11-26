
package com.autosphere.config;

import org.flywaydb.core.Flyway;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Collections;

@Configuration
public class FlywayMigrationConfig {

    private static final String LEGACY_MIGRATION_VERSION = "3";

    private static final List<String> V3_TABLES = List.of(
            "service_catalog_items",
            "inventory_items",
            "service_appointments",
            "service_progress_updates",
            "vehicle_inspections",
            "service_feedback",
            "owner_notifications",
            "audit_events",
            "service_job_items");

    @Bean
    public FlywayMigrationStrategy flywayMigrationStrategy() {
        return flyway -> migrateSafely(flyway);
    }

    private void migrateSafely(Flyway flyway) {

        List<String> checksumMismatches = findChecksumMismatches(flyway);

        if (checksumMismatches.isEmpty()) {
            flyway.migrate();
            return;
        }

        if (checksumMismatches.size() != 1
                || !LEGACY_MIGRATION_VERSION.equals(
                        checksumMismatches.get(0))) {

            throw new IllegalStateException(
                    "Flyway checksum mismatch detected for migration(s) "
                            + checksumMismatches
                            + ". Restore the original migration files "
                            + "before starting AutoSphere.");
        }

        verifyV3SchemaExists(
                flyway.getConfiguration().getDataSource());

        flyway.repair();
        flyway.migrate();
    }

    private List<String> findChecksumMismatches(Flyway flyway) {

        List<String> mismatches = new ArrayList<>();

        var validation = flyway.validateWithResult();

        for (var error : validation.invalidMigrations) {

            if (error.version != null
                    && error.errorDetails != null
                    && error.errorDetails.errorMessage != null
                    && error.errorDetails.errorMessage
                            .toLowerCase(Locale.ROOT)
                            .contains("checksum")) {

                mismatches.add(error.version);
            }
        }

        return mismatches;
    }

    private void verifyV3SchemaExists(DataSource dataSource) {

        String placeholders = String.join(
                ",",
                Collections.nCopies(V3_TABLES.size(), "?"));

        String sql = "SELECT COUNT(*) FROM information_schema.tables "
                + "WHERE table_schema = DATABASE() "
                + "AND table_name IN (" + placeholders + ")";

        try (Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql)) {

            for (int i = 0; i < V3_TABLES.size(); i++) {
                statement.setString(
                        i + 1,
                        V3_TABLES.get(i));
            }

            try (ResultSet resultSet = statement.executeQuery()) {

                int existingTables = resultSet.next()
                        ? resultSet.getInt(1)
                        : 0;

                if (existingTables != V3_TABLES.size()) {

                    throw new IllegalStateException(
                            "V3 checksum mismatch detected, "
                                    + "but not all V3 tables exist. "
                                    + "Automatic repair cancelled. "
                                    + "Expected "
                                    + V3_TABLES.size()
                                    + " tables; found "
                                    + existingTables
                                    + ".");
                }
            }

        } catch (SQLException exception) {

            throw new IllegalStateException(
                    "Could not verify the existing V3 schema. "
                            + "Flyway repair was cancelled.",
                    exception);
        }
    }
}
