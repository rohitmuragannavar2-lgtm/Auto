
package com.autosphere.repository;

import com.autosphere.model.VehicleDocument;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VehicleDocumentRepository
        extends JpaRepository<VehicleDocument, Long> {

    List<VehicleDocument> findByOwnerIdOrderByCreatedAtDesc(Long ownerId);
}
