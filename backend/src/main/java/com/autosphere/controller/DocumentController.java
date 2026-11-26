package com.autosphere.controller;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.Principal;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import com.autosphere.model.Owner;
import com.autosphere.model.Vehicle;
import com.autosphere.model.VehicleDocument;
import com.autosphere.repository.OwnerRepository;
import com.autosphere.repository.VehicleDocumentRepository;
import com.autosphere.repository.VehicleRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTENSIONS =
            Set.of("pdf", "png", "jpg", "jpeg", "webp");

    private final VehicleDocumentRepository documentRepository;
    private final OwnerRepository ownerRepository;
    private final VehicleRepository vehicleRepository;
    private final Path storageRoot;

    public DocumentController(
            VehicleDocumentRepository documentRepository,
            OwnerRepository ownerRepository,
            VehicleRepository vehicleRepository,
            @Value("${app.storage.directory:./uploads}") String directory
    ) {
        this.documentRepository = documentRepository;
        this.ownerRepository = ownerRepository;
        this.vehicleRepository = vehicleRepository;
        this.storageRoot = Paths.get(directory).toAbsolutePath().normalize();
    }

    @GetMapping
    public List<VehicleDocument> list(Principal principal) {
        Owner owner = authenticatedOwner(principal);

        if ("ADMIN".equals(owner.getRole())) {
            return documentRepository.findAll();
        }

        return documentRepository.findByOwnerIdOrderByCreatedAtDesc(
                owner.getId()
        );
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> upload(
            @RequestParam Long vehicleId,
            @RequestParam String documentType,
            @RequestParam MultipartFile file,
            Principal principal
    ) throws Exception {
        Owner owner = authenticatedOwner(principal);
        Vehicle vehicle = vehicleRepository.findById(vehicleId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vehicle not found."
                ));

        verifyVehicleAccess(owner, vehicle);

        if (file.isEmpty() || file.getSize() > MAX_FILE_SIZE) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "File must be non-empty and no larger than 10 MB."
            );
        }

        String originalFilename = Paths.get(
                Objects.requireNonNullElse(file.getOriginalFilename(), "upload")
        ).getFileName().toString();
        String extension = fileExtension(originalFilename);

        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only PDF and image documents are allowed."
            );
        }

        Files.createDirectories(storageRoot);
        String storedFilename = UUID.randomUUID() + "." + extension;
        Path target = storageRoot.resolve(storedFilename).normalize();

        if (!target.startsWith(storageRoot)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }

        file.transferTo(target);

        VehicleDocument document = new VehicleDocument();
        document.setOwnerId(vehicle.getOwnerId());
        document.setVehicleId(vehicle.getId());
        document.setDocumentType(documentType.toUpperCase());
        document.setOriginalFilename(originalFilename);
        document.setStoredFilename(storedFilename);
        document.setFilePath(target.toString());
        document.setContentType(
                file.getContentType() == null
                        ? MediaType.APPLICATION_OCTET_STREAM_VALUE
                        : file.getContentType()
        );
        document.setFileSize(file.getSize());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(documentRepository.save(document));
    }

    @GetMapping("/{id}")
    public VehicleDocument get(
            @PathVariable Long id,
            Principal principal
    ) {
        VehicleDocument document = findDocument(id);
        verifyDocumentAccess(document, principal);
        return document;
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<FileSystemResource> download(
            @PathVariable Long id,
            Principal principal
    ) {
        VehicleDocument document = findDocument(id);
        verifyDocumentAccess(document, principal);

        Path file = Paths.get(document.getFilePath()).toAbsolutePath().normalize();
        if (!file.startsWith(storageRoot) || !Files.exists(file)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Stored file not found."
            );
        }

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(document.getContentType()))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(document.getOriginalFilename())
                                .build()
                                .toString()
                )
                .body(new FileSystemResource(file));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            Principal principal
    ) throws Exception {
        VehicleDocument document = findDocument(id);
        verifyDocumentAccess(document, principal);

        Path file = Paths.get(document.getFilePath()).toAbsolutePath().normalize();
        if (file.startsWith(storageRoot)) {
            Files.deleteIfExists(file);
        }

        documentRepository.delete(document);
        return ResponseEntity.noContent().build();
    }

    private Owner authenticatedOwner(Principal principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }

        return ownerRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED
                ));
    }

    private VehicleDocument findDocument(Long id) {
        return documentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Document not found."
                ));
    }

    private void verifyDocumentAccess(
            VehicleDocument document,
            Principal principal
    ) {
        Owner owner = authenticatedOwner(principal);
        if (!"ADMIN".equals(owner.getRole())
                && !owner.getId().equals(document.getOwnerId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    private void verifyVehicleAccess(Owner owner, Vehicle vehicle) {
        if (!"ADMIN".equals(owner.getRole())
                && !owner.getId().equals(vehicle.getOwnerId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    private String fileExtension(String filename) {
        int extensionIndex = filename.lastIndexOf('.');
        if (extensionIndex < 0 || extensionIndex == filename.length() - 1) {
            return "";
        }
        return filename.substring(extensionIndex + 1).toLowerCase();
    }
}
