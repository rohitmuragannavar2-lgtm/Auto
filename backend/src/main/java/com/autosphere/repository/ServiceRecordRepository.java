
package com.autosphere.repository;

import com.autosphere.model.ServiceRecord;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceRecordRepository
        extends JpaRepository<ServiceRecord, Long> {

    List<ServiceRecord> findByOwnerIdOrderByServiceDateDesc(Long ownerId);
}
