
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
    const objectUrlsRef = useRef([]);

    const [images, setImages] = useState([]);
    const [activeImage, setActiveImage] = useState(null);
    const [search, setSearch] = useState("");
    const [sortBy, setSortBy] = useState("newest");
    const [error, setError] = useState("");

    // Initialize selected image whenever modal opens
    useEffect(() => {
        if (!open) return;

        setActiveImage(selectedImage || null);
        setSearch("");
        setError("");
    }, [open, selectedImage]);

    // Cleanup temporary browser URLs on unmount
    useEffect(() => {
        return () => {
            objectUrlsRef.current.forEach((url) => {
                URL.revokeObjectURL(url);
            });
        };
    }, []);

    // Close modal with Escape key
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

    // Prevent background scrolling
    useEffect(() => {
        if (!open) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [open]);

    // Add newly selected files
    const handleFiles = (event) => {
        const files = Array.from(event.target.files || []);

        // Allow selecting the same file again
        event.target.value = "";

        if (!files.length) return;

        setError("");

        const validImages = [];
        const errors = [];

        files.forEach((file) => {
            if (!ALLOWED_TYPES.includes(file.type)) {
                errors.push(`${file.name}: Unsupported image type`);
                return;
            }

            if (file.size > MAX_SIZE) {
                errors.push(`${file.name}: Image must be under 5 MB`);
                return;
            }

            const previewUrl = URL.createObjectURL(file);

            objectUrlsRef.current.push(previewUrl);

            const image = {
                id: `${Date.now()}-${Math.random()}`,
                url: previewUrl,
                filename: file.name,
                file,
                fileId: null,
                type: file.type,
                size: file.size,
                width: 0,
                height: 0,
                createdAt: Date.now(),
                source: "local",
            };

            validImages.push(image);

            // Read actual image dimensions
            const imageElement = new Image();

            imageElement.onload = () => {
                setImages((previous) =>
                    previous.map((item) =>
                        item.id === image.id
                            ? {
                                ...item,
                                width: imageElement.naturalWidth,
                                height: imageElement.naturalHeight,
                            }
                            : item
                    )
                );

                setActiveImage((previous) =>
                    previous?.id === image.id
                        ? {
                            ...previous,
                            width: imageElement.naturalWidth,
                            height: imageElement.naturalHeight,
                        }
                        : previous
                );
            };

            imageElement.src = previewUrl;
        });

        if (validImages.length) {
            setImages((previous) => [...validImages, ...previous]);

            // Automatically select the latest uploaded image
            setActiveImage(validImages[0]);
        }

        if (errors.length) {
            setError(errors.join(". "));
        }
    };

    // Search and sort images
    const filteredImages = useMemo(() => {
        const filtered = images.filter((image) =>
            image.filename.toLowerCase().includes(search.toLowerCase())
        );

        return [...filtered].sort((a, b) => {
            if (sortBy === "oldest") {
                return a.createdAt - b.createdAt;
            }

            if (sortBy === "name") {
                return a.filename.localeCompare(b.filename);
            }

            return b.createdAt - a.createdAt;
        });
    }, [images, search, sortBy]);

    // Format file size
    const formatFileSize = (bytes) => {
        if (!bytes) return "0 KB";

        return bytes < 1024 * 1024
            ? `${(bytes / 1024).toFixed(0)} KB`
            : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    // Get readable image type
    const getImageType = (type) => {
        const types = {
            "image/jpeg": "JPG",
            "image/png": "PNG",
            "image/webp": "WEBP",
            "image/gif": "GIF",
        };

        return types[type] || "Unknown";
    };

    // Confirm image selection
    const handleUseImage = () => {
        if (!activeImage) return;

        onUseImage?.({
            url: activeImage.url,
            fileId: activeImage.fileId || "",
            filename: activeImage.filename,
            width: activeImage.width,
            height: activeImage.height,
            type: activeImage.type,
            file: activeImage.file || null,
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

                        <div className="image-picker-upload-section">
                            <label>Upload image</label>

                            <div
                                className="image-picker-upload-area"
                                onClick={() => fileInputRef.current?.click()}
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
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        fileInputRef.current?.click();
                                    }}
                                >
                                    Add files
                                </button>

                                <span>
                                    Accepts .jpg, .png, .gif, and .webp
                                </span>
                            </div>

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

                            {filteredImages.length > 0 ? (
                                <div className="image-picker-grid">
                                    {filteredImages.map((image) => {
                                        const isSelected =
                                            activeImage?.id === image.id;

                                        return (
                                            <button
                                                type="button"
                                                key={image.id}
                                                className={`image-picker-item ${
                                                    isSelected ? "is-selected" : ""
                                                }`}
                                                onClick={() =>
                                                    setActiveImage(image)
                                                }
                                                title={image.filename}
                                            >
                                                <img
                                                    src={image.url}
                                                    alt={image.filename}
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
                                            <circle cx="8.5" cy="8.5" r="1.5" />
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
                                            {activeImage.width && activeImage.height
                                                ? `${activeImage.width} × ${activeImage.height}`
                                                : "Loading..."}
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
                        disabled={!activeImage}
                        onClick={handleUseImage}
                    >
                        Use image
                    </button>
                </div>
            </div>
        </div>
    );
}
