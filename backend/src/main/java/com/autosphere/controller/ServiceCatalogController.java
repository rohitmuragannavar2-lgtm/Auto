package com.autosphere.controller;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/services")
public class ServiceCatalogController {

    @GetMapping
    public List<Map<String, String>> all() {
        return List.of(
                "General service",
                "Oil change",
                "Brake inspection",
                "Tyre and alignment",
                "Engine diagnosis",
                "AC service",
                "Battery check",
                "Body repair",
                "Other"
        ).stream()
                .map(service -> Map.of(
                        "name", service,
                        "description", "Workshop service request for "
                                + service.toLowerCase() + "."
                ))
                .toList();
    }
}
