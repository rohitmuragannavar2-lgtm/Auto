package com.autosphere;

import java.sql.DriverManager;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class AutoSphereApplication {

    public static void main(String[] args) {
        createDatabaseIfMissing();
        SpringApplication.run(AutoSphereApplication.class, args);
    }

    private static void createDatabaseIfMissing() {
        String host = environmentValue("DB_HOST", "localhost");
        String port = environmentValue("DB_PORT", "3306");
        String database = environmentValue("DB_NAME", "minorproject");
        String username = environmentValue(
                "DB_USER",
                environmentValue("DB_USERNAME", "root")
        );
        String password = environmentValue("DB_PASSWORD", "");

        if (!database.matches("[A-Za-z0-9_]+")) {
            throw new IllegalArgumentException(
                    "DB_NAME may contain only letters, numbers and underscores."
            );
        }

        String url = "jdbc:mysql://" + host + ":" + port
                + "/?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC";

        try (var connection = DriverManager.getConnection(url, username, password);
             var statement = connection.createStatement()) {
            statement.execute(
                    "CREATE DATABASE IF NOT EXISTS `" + database
                            + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            );
            System.out.println(
                    "MySQL database '" + database
                            + "' is ready. Flyway will apply pending migrations."
            );
        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Could not prepare the MySQL database. Start MySQL and verify "
                            + "DB_HOST, DB_PORT, DB_USER and DB_PASSWORD. "
                            + "The account must have CREATE DATABASE permission.",
                    exception
            );
        }
    }

    private static String environmentValue(String key, String fallback) {
        String value = System.getenv(key);
        return value == null || value.isBlank() ? fallback : value;
    }
}
