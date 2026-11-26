
package com.autosphere.repository;

import com.autosphere.model.TestDrive;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TestDriveRepository
        extends JpaRepository<TestDrive, Long> {

    List<TestDrive> findByOwnerIdOrderByCreatedAtDesc(Long ownerId);
}
