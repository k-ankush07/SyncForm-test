
import React, { useEffect, useMemo, useRef, useState } from "react";
import "./ImagePickerModal.css";

const MAX_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
];

export default function ImagePickerModal({
    open,
    onClose,
    selectedImage = null,
    onUseImage,
}) {
    const fileInputRef = useRef(null);

    const [images, setImages] = useState([]);
    const [activeImage, setActiveImage] = useState(null);
    const [search, setSearch] = useState("");
    const [sortBy, setSortBy] = useState("newest");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [pageInfo, setPageInfo] = useState({
        hasNextPage: false,
        endCursor: null,
    });

    const [loadingMore, setLoadingMore] = useState(false);

    // =========================================
    // LOAD EXISTING SHOPIFY IMAGES
    // =========================================

    useEffect(() => {
        if (!open) return;

        const controller = new AbortController();

        const loadImages = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await fetch("/app/api/images", {
                    method: "GET",
                    signal: controller.signal,
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "Failed to load images."
                    );
                }

                setImages(result.images || []);
                setPageInfo(result.pageInfo || {
                    hasNextPage: false,
                    endCursor: null,
                });
            } catch (error) {
                if (error.name !== "AbortError") {
                    console.error("Image loading error:", error);
                    setError(
                        error.message || "Unable to load images."
                    );
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        loadImages();

        return () => controller.abort();
    }, [open]);

    // =========================================
    // LOAD MORE SHOPIFY IMAGES
    // =========================================

    const handleLoadMore = async () => {
        if (!pageInfo.hasNextPage || loadingMore) return;

        try {
            setLoadingMore(true);
            setError("");

            const response = await fetch(
                `/app/api/images?cursor=${encodeURIComponent(pageInfo.endCursor)}`
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Failed to load more images."
                );
            }

            // Append new images without duplicating existing ones
            setImages((previousImages) => {
                const existingIds = new Set(
                    previousImages.map((image) => image.id)
                );

                const newImages = (result.images || []).filter(
                    (image) => !existingIds.has(image.id)
                );

                return [...previousImages, ...newImages];
            });

            setPageInfo(result.pageInfo || {
                hasNextPage: false,
                endCursor: null,
            });

        } catch (error) {
            console.error("Load more images error:", error);

            setError(
                error.message || "Unable to load more images."
            );
        } finally {
            setLoadingMore(false);
        }
    };

    // =========================================
    // INITIALIZE SELECTED IMAGE
    // =========================================

    useEffect(() => {
        if (!open) return;

        setActiveImage(selectedImage || null);
        setSearch("");
        setError("");
    }, [open, selectedImage]);

    // =========================================
    // CLOSE WITH ESCAPE KEY
    // =========================================

    useEffect(() => {
        if (!open) return;

        const handleEscape = (event) => {
            if (event.key === "Escape") {
                onClose?.();
            }
        };

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("keydown", handleEscape);
        };
    }, [open, onClose]);

    // =========================================
    // PREVENT BACKGROUND SCROLL
    // =========================================

    useEffect(() => {
        if (!open) return;

        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [open]);

    // =========================================
    // UPLOAD IMAGES TO SHOPIFY
    // =========================================

    const handleFiles = async (event) => {
        const files = Array.from(event.target.files || []);

        // Reset input so the same file can be selected again
        event.target.value = "";

        if (!files.length) return;

        setError("");

        const validFiles = [];
        const errors = [];

        // Validate files before uploading
        files.forEach((file) => {
            if (!ALLOWED_TYPES.includes(file.type)) {
                errors.push(`${file.name}: Unsupported image type`);
                return;
            }

            if (file.size > MAX_SIZE) {
                errors.push(`${file.name}: Image must be under 5 MB`);
                return;
            }

            validFiles.push(file);
        });

        if (!validFiles.length) {
            setError(errors.join(". "));
            return;
        }

        setUploading(true);

        const uploadedImages = [];

        try {
            for (const file of validFiles) {
                // 1. Prepare binary file data
                const formData = new FormData();
                formData.append("file", file);

                // 2. Send file to your Shopify upload API
                const response = await fetch("/app/api/upload-image", {
                    method: "POST",
                    body: formData,
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || `Failed to upload ${file.name}`
                    );
                }

                // 3. Get actual dimensions from Shopify CDN
                const dimensions = await new Promise((resolve) => {
                    const image = new Image();

                    image.onload = () => {
                        resolve({
                            width: image.naturalWidth,
                            height: image.naturalHeight,
                        });
                    };

                    image.onerror = () => {
                        resolve({
                            width: 0,
                            height: 0,
                        });
                    };

                    image.src = result.url;
                });

                // 4. Prepare Shopify image object
                uploadedImages.push({
                    id: result.fileId,
                    fileId: result.fileId,
                    url: result.url,
                    filename: file.name,
                    width: dimensions.width,
                    height: dimensions.height,
                    type: file.type,
                    size: file.size,
                    createdAt: new Date().toISOString(),
                });
            }

            // 5. Add uploaded images to existing gallery
            if (uploadedImages.length) {
                setImages((previous) => [
                    ...uploadedImages,
                    ...previous.filter(
                        (image) =>
                            !uploadedImages.some(
                                (uploaded) =>
                                    uploaded.fileId === image.fileId
                            )
                    ),
                ]);

                // 6. Automatically select newest uploaded image
                setActiveImage(uploadedImages[0]);
            }
        } catch (error) {
            console.error("Shopify upload error:", error);

            setError(
                error.message || "Unable to upload image to Shopify."
            );
        } finally {
            setUploading(false);
        }

        if (errors.length) {
            setError(errors.join(". "));
        }
    };
    ;

    // =========================================
    // SEARCH AND SORT IMAGES
    // =========================================

    const filteredImages = useMemo(() => {
        const filtered = images.filter((image) =>
            (image.filename || "")
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        return [...filtered].sort((a, b) => {
            if (sortBy === "oldest") {
                return (
                    new Date(a.createdAt || 0) -
                    new Date(b.createdAt || 0)
                );
            }

            if (sortBy === "name") {
                return (a.filename || "").localeCompare(
                    b.filename || ""
                );
            }

            return (
                new Date(b.createdAt || 0) -
                new Date(a.createdAt || 0)
            );
        });
    }, [images, search, sortBy]);

    // =========================================
    // FORMAT FILE SIZE
    // =========================================

    const formatFileSize = (bytes) => {
        if (!bytes) return "Not available";

        return bytes < 1024 * 1024
            ? `${(bytes / 1024).toFixed(0)} KB`
            : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    // =========================================
    // GET IMAGE TYPE
    // =========================================

    const getImageType = (type) => {
        const types = {
            "image/jpeg": "JPG",
            "image/png": "PNG",
            "image/webp": "WEBP",
            "image/gif": "GIF",
        };

        return types[type] || "Unknown";
    };

    // =========================================
    // USE SELECTED IMAGE
    // =========================================

    const handleUseImage = () => {
        if (!activeImage) return;

        onUseImage?.({
            url: activeImage.url,
            fileId: activeImage.fileId || activeImage.id,
            filename: activeImage.filename,
            width: activeImage.width,
            height: activeImage.height,
            type: activeImage.type,
        });

        onClose?.();
    };

    if (!open) return null;

    return (
        <div
            className="image-picker-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose?.();
                }
            }}
        >
            <div
                className="image-picker-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="image-picker-title"
            >
                {/* HEADER */}
                <div className="image-picker-header">
                    <h2 id="image-picker-title">
                        Select image · Image
                    </h2>

                    <button
                        type="button"
                        className="image-picker-close"
                        onClick={onClose}
                        aria-label="Close image picker"
                    >
                        ×
                    </button>
                </div>

                {/* BODY */}
                <div className="image-picker-body">

                    {/* LEFT: IMAGE LIBRARY */}
                    <div className="image-picker-library">

                        {/* UPLOAD SECTION */}
                        <div className="image-picker-upload-section">
                            <label>Upload image</label>

                            <div
                                className="image-picker-upload-area"
                                onClick={() => {
                                    if (!uploading) {
                                        fileInputRef.current?.click();
                                    }
                                }}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                    multiple
                                    hidden
                                    onChange={handleFiles}
                                />

                                <button
                                    type="button"
                                    className="image-picker-add-button"
                                    disabled={uploading}
                                    onClick={(event) => {
                                        event.stopPropagation();

                                        fileInputRef.current?.click();
                                    }}
                                >
                                    {uploading
                                        ? "Uploading..."
                                        : "Add files"}
                                </button>

                                <span>
                                    Accepts .jpg, .png, .gif, and .webp
                                </span>
                            </div>

                            {uploading && (
                                <p className="image-picker-upload-status">
                                    Uploading image to Shopify...
                                </p>
                            )}

                            {error && (
                                <p className="image-picker-error">
                                    {error}
                                </p>
                            )}
                        </div>

                        {/* SEARCH AND SORT */}
                        <div className="image-picker-toolbar">

                            <div className="image-picker-search">
                                <svg
                                    width="17"
                                    height="17"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                >
                                    <circle cx="11" cy="11" r="7" />
                                    <path d="m20 20-4-4" />
                                </svg>

                                <input
                                    type="text"
                                    placeholder="Search by file name"
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                />
                            </div>

                            <div className="image-picker-sort">
                                <label>Sort by</label>

                                <select
                                    value={sortBy}
                                    onChange={(event) =>
                                        setSortBy(event.target.value)
                                    }
                                >
                                    <option value="newest">
                                        Newest first
                                    </option>

                                    <option value="oldest">
                                        Oldest first
                                    </option>

                                    <option value="name">
                                        Name
                                    </option>
                                </select>
                            </div>
                        </div>

                        {/* IMAGE GRID */}
                      <div className="image-picker-grid-wrapper">

    {loading ? (
        <div className="image-picker-empty">
            <span>
                Loading Shopify images...
            </span>
        </div>
    ) : filteredImages.length > 0 ? (
        <>
            <div className="image-picker-grid">
                {filteredImages.map((image) => {
                    const isSelected =
                        activeImage?.id === image.id ||
                        activeImage?.fileId === image.fileId;

                    return (
                        <button
                            type="button"
                            key={image.id}
                            className={`image-picker-item ${
                                isSelected ? "is-selected" : ""
                            }`}
                            onClick={() => setActiveImage(image)}
                            title={image.filename}
                        >
                            <img
                                src={image.url}
                                alt={image.filename || "Shopify image"}
                            />

                            {isSelected && (
                                <span className="image-picker-check">
                                    ✓
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* LOAD MORE BUTTON */}
            {pageInfo.hasNextPage && (
                <div className="image-picker-load-more">
                    <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                    >
                        {loadingMore ? "Loading..." : "Load more"}
                    </button>
                </div>
            )}
        </>
    ) : (
        <div className="image-picker-empty">
            <div className="image-picker-empty-icon">
                <svg
                    width="34"
                    height="34"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                >
                    <rect
                        x="3"
                        y="3"
                        width="18"
                        height="18"
                        rx="2"
                    />

                    <circle
                        cx="8.5"
                        cy="8.5"
                        r="1.5"
                    />

                    <path d="m21 15-5-5L5 21" />
                </svg>
            </div>

            <span>
                {search
                    ? "No images found"
                    : "No images uploaded yet"}
            </span>

            <p>
                Add an image to get started.
            </p>
        </div>
    )}

</div>
                    </div>

                    {/* RIGHT: SELECTED IMAGE DETAILS */}
                    <div className="image-picker-details">

                        <div className="image-picker-details-header">
                            <h3>Selected image</h3>
                            <p>Preview before you use it.</p>
                        </div>

                        {activeImage ? (
                            <>
                                <div className="image-picker-selected-preview">
                                    <img
                                        src={activeImage.url}
                                        alt={activeImage.filename}
                                    />
                                </div>

                                <div className="image-picker-selected-name">
                                    {activeImage.filename}
                                </div>

                                <div className="image-picker-metadata">

                                    <div className="image-picker-meta-row">
                                        <span>Dimensions</span>

                                        <span>
                                            {activeImage.width &&
                                                activeImage.height
                                                ? `${activeImage.width} × ${activeImage.height}`
                                                : "Not available"}
                                        </span>
                                    </div>

                                    <div className="image-picker-meta-row">
                                        <span>Type</span>

                                        <span>
                                            {getImageType(activeImage.type)}
                                        </span>
                                    </div>

                                    <div className="image-picker-meta-row">
                                        <span>Size</span>

                                        <span>
                                            {formatFileSize(activeImage.size)}
                                        </span>
                                    </div>

                                </div>
                            </>
                        ) : (
                            <div className="image-picker-no-selection">
                                Select an image to preview it here.
                            </div>
                        )}
                    </div>
                </div>

                {/* FOOTER */}
                <div className="image-picker-footer">

                    <button
                        type="button"
                        className="image-picker-cancel"
                        onClick={onClose}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="image-picker-use"
                        disabled={!activeImage || uploading}
                        onClick={handleUseImage}
                    >
                        Use image
                    </button>

                </div>
            </div>
        </div>
    );
}
