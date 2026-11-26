
package com.autosphere.repository;

import com.autosphere.model.Appointment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.time.LocalDate;
import java.time.LocalTime;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    List<Appointment> findByOwnerIdOrderByAppointmentDateDesc(Long ownerId);

    boolean existsByAppointmentDateAndAppointmentTimeAndStatusNot(
            LocalDate date,
            LocalTime time,
            String status
    );

    long countByAppointmentDateGreaterThanEqual(LocalDate date);

    boolean existsByAppointmentDateAndAppointmentTimeAndStatusNotAndIdNot(
            LocalDate date,
            LocalTime time,
            String status,
            Long id
    );
}
