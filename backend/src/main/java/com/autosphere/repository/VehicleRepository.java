
package com.autosphere.repository;

import com.autosphere.model.Vehicle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VehicleRepository extends JpaRepository<Vehicle, Long> {

    List<Vehicle> findByOwnerId(Long ownerId);

    long countByOwnerId(Long ownerId);
}
