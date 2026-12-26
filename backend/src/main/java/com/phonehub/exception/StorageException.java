package com.phonehub.exception;

import org.springframework.http.HttpStatus;

public class StorageException extends RuntimeException {

    private final HttpStatus status;

    public StorageException(String message) {
        this(message, HttpStatus.BAD_REQUEST, null);
    }

    public StorageException(String message, HttpStatus status, Throwable cause) {
        super(message, cause);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
