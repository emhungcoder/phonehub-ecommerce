package com.phonehub.dto;

public record UploadResponse(String url, String filename, long size, String contentType) {
}
