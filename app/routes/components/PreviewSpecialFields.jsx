
 // Shared components for Quantity, Button, Consent and File Upload

import "./PreviewSpecialFields.css";
import { useEffect, useState } from "react";
import { useDroppable } from "@dnd-kit/core";

// =======================================================
// QUANTITY
// =======================================================

export function PreviewQuantity({
  label,
  required,
  hideLabel = false,
  description,
  value,
  min = 0,
  max = 999,
  isReadOnly,
  onDecrease,
  onIncrease,
  onChange,
}) {
  const [inputValue, setInputValue] = useState(String(value ?? min));

  // Sync input whenever the parent value changes
  useEffect(() => {
    setInputValue(String(value ?? min));
  }, [value, min]);

  const safeMin = Number.isFinite(Number(min)) ? Number(min) : 0;

  const safeMax = Number.isFinite(Number(max))
    ? Number(max)
    : Infinity;

  const numericValue = Number(value ?? safeMin);

  const isMin = numericValue <= safeMin;
  const isMax = numericValue >= safeMax;

  // -------------------------------------------------------
  // HANDLE MANUAL INPUT
  // -------------------------------------------------------

  const handleInputChange = (event) => {
    const nextValue = event.target.value;

    if (nextValue === "") {
      setInputValue("");
      return;
    }

    const nextNumber = Number(nextValue);

    if (!Number.isFinite(nextNumber)) return;

    // Clamp immediately using the actual min/max
    const clampedValue = Math.min(
      safeMax,
      Math.max(safeMin, nextNumber)
    );

    setInputValue(String(clampedValue));

    // Send the already-clamped value to the hook
    onChange?.(String(clampedValue));
  };

  // -------------------------------------------------------
  // RESTORE VALUE WHEN INPUT IS EMPTY
  // -------------------------------------------------------

  const handleInputBlur = () => {
    if (inputValue.trim() === "") {
      setInputValue(String(value ?? safeMin));
      return;
    }

    const numericValue = Number(inputValue);

    const clampedValue = Math.min(
      safeMax,
      Math.max(safeMin, numericValue)
    );

    setInputValue(String(clampedValue));
    onChange?.(String(clampedValue));
  };

  return (
    <div className="preview-input-shell-wrapper preview-quantity-wrapper">
      {!hideLabel && label && (
        <div className="preview-input-shell__label">
          {label}

          {required && (
            <span className="preview-input-shell__required">
              {" "}*
            </span>
          )}
        </div>
      )}

      <div className="preview-input-shell preview-quantity-shell">
        <button
          type="button"
          aria-label="Decrease quantity"
          disabled={isReadOnly || isMin}
          onClick={onDecrease}
        >
          −
        </button>

        <input
          type="number"
          className="preview-quantity-value"
          value={inputValue}
          min={safeMin}
          max={Number.isFinite(safeMax) ? safeMax : undefined}
          step="1"
          disabled={isReadOnly}
          aria-label={label || "Quantity"}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
        />

        <button
          type="button"
          aria-label="Increase quantity"
          disabled={isReadOnly || isMax}
          onClick={onIncrease}
        >
          +
        </button>
      </div>

      {description && (
        <div className="preview-input-shell__description">
          {description}
        </div>
      )}
    </div>
  );
}

// =======================================================
// BUTTON
// =======================================================

export function PreviewButton({
  options = [],
  selectedValues = [],
  otherOption,
  otherChecked,
  otherLabel,
  otherPlaceholder,
  otherValue,
  isReadOnly,
  onChange,
  onOtherTextChange,
  description,
}) {
  return (
    <div className="preview-special-button-wrapper">
      <div className="preview-special-button-options">
        {options.map((option, index) => {
          const isSelected = selectedValues.includes(option.value);

          return (
            <button
              key={option.id || index}
              type="button"
              className={`preview-special-button ${
                isSelected ? "is-selected" : ""
              }`}
              disabled={isReadOnly}
              aria-pressed={isSelected}
              onClick={() => onChange(option.value)}
            >
              {option.label}
            </button>
          );
        })}

        {otherOption && (
          <button
            type="button"
            className={`preview-special-button ${
              otherChecked ? "is-selected" : ""
            }`}
            disabled={isReadOnly}
            aria-pressed={otherChecked}
            onClick={() => onChange("__other__")}
          >
            {otherLabel || "Other"}
          </button>
        )}
      </div>

      {otherOption && otherChecked && (
        <input
          type="text"
          className="preview-special-button-other-input"
          placeholder={otherPlaceholder || "Please specify"}
          value={otherValue}
          disabled={isReadOnly}
          onChange={(event) => onOtherTextChange(event.target.value)}
          autoComplete="off"
        />
      )}

      {description && (
        <div className="preview-input-shell__description">
          {description}
        </div>
      )}
    </div>
  );
}

// =======================================================
// CONSENT
// =======================================================

export function PreviewConsent({
  content,
  checked,
  isReadOnly,
  onChange,
  sanitizeHTML,
  description,
}) {
  return (
    <div className="preview-consent-wrapper">
      <label className="preview-consent">
        <input
          type="checkbox"
          checked={checked}
          disabled={isReadOnly}
          onChange={(event) => onChange(event.target.checked)}
          className="preview-consent__input"
        />

        <span className="preview-consent__checkbox">
          {checked && (
            <svg
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 8L6.5 11.5L13 4.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>

        <span
          className="preview-consent__label rich-text-preview"
          dangerouslySetInnerHTML={{
            __html: sanitizeHTML(
              content || "<p>I agree to terms and conditions.</p>"
            ),
          }}
        />
      </label>

      {description && (
        <div className="preview-input-shell__description">
          {description}
        </div>
      )}
    </div>
  );
}

// =======================================================
// FILE UPLOAD
// =======================================================

export function PreviewFileUpload({
  label,
  required,
  hideLabel = false,
  description,
  normalizedElement = {},
  isReadOnly = false,

  fileInputRef,
  filePreviews = [],
  fileError = "",
  acceptedFileTypes = [],
  acceptAttribute,

  handleFileSelection,
  handleFileDrop,
  handleFileRemove,
  addFiles,

  pageId,
  elementId,
}) {
  const buttonText = normalizedElement.buttonText || "Browse file";

  const filePlaceholder =
    normalizedElement.placeholder || "Choose file or drag here";

  const hint = normalizedElement.hint || "PNG, GIF, SVG.";

  const {
    setNodeRef,
    isOver,
  } = useDroppable({
    id: `file-upload-${pageId ?? "page"}-${elementId ?? normalizedElement.id}`,
    disabled: isReadOnly,
    data: {
      type: "fileUploadDrop",
      pageId,
      elementId: elementId ?? normalizedElement.id,
      onFilesDropped: addFiles,
    },
  });

  const formatFileSize = (bytes) => {
    if (!bytes) return "";

    return bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;
  };

  const handleNativeDragOver = (event) => {
    const hasFiles = Array.from(
      event.dataTransfer?.types || []
    ).includes("Files");

    if (hasFiles) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  };

  const handleNativeDrop = (event) => {
    if (!event.dataTransfer?.files?.length) return;

    handleFileDrop(event);
  };

  return (
    <div className="preview-file-upload-wrapper">
      {!hideLabel && (
        <label className="preview-file-upload-label">
          {label || "Attachments"}

          {required && (
            <span className="preview-file-upload-required"> *</span>
          )}
        </label>
      )}

      <div
        ref={setNodeRef}
        className={`preview-file-upload-box ${
          isOver ? "preview-file-upload-box--over" : ""
        }`}
        onDragOver={handleNativeDragOver}
        onDrop={handleNativeDrop}
      >
        <input
          ref={fileInputRef}
          className="preview-file-upload-input"
          type="file"
          accept={acceptAttribute || undefined}
          multiple={Boolean(normalizedElement.allowMultiple)}
          onChange={handleFileSelection}
          disabled={isReadOnly}
        />

        {filePreviews.length === 0 ? (
          <div className="preview-file-upload-empty">
            <p className="preview-file-upload-placeholder">
              {filePlaceholder}
            </p>

            <p className="preview-file-upload-hint">
              {acceptedFileTypes.length > 0
                ? `Supported formats: ${acceptedFileTypes
                    .join(", ")
                    .toUpperCase()}`
                : hint}
            </p>
          </div>
        ) : (
          <div className="preview-file-upload-list">
            {filePreviews.map((preview, index) => (
              <div
                key={`${preview.name}-${index}`}
                className="preview-file-upload-card"
              >
                {preview.type === "image" && preview.url ? (
                  <div className="preview-file-upload-image">
                    <img src={preview.url} alt={preview.name} />
                  </div>
                ) : preview.type === "pdf" && preview.url ? (
                  <iframe
                    src={preview.url}
                    title={preview.name}
                    className="preview-file-upload-pdf"
                  />
                ) : (
                  <div className="preview-file-upload-file-icon">
                    FILE
                  </div>
                )}

                <div className="preview-file-upload-file-details">
                  <span
                    className="preview-file-upload-filename"
                    title={preview.name}
                  >
                    {preview.name}
                  </span>

                  {!isReadOnly && (
                    <button
                      type="button"
                      className="preview-file-upload-remove"
                      aria-label={`Remove ${preview.name}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleFileRemove(index);
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>

                {preview.size !== undefined && (
                  <p className="preview-file-upload-size">
                    {formatFileSize(preview.size)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {!isReadOnly && (
          <button
            type="button"
            className="preview-file-upload-browse"
            onClick={(event) => {
              event.stopPropagation();
              fileInputRef.current?.click();
            }}
          >
            {buttonText}
          </button>
        )}
      </div>

      {fileError && !isReadOnly && (
        <p className="preview-file-upload-error">{fileError}</p>
      )}

      {description}
    </div>
  );
}


// =======================================================
// IMAGE OPTIONS
// =======================================================

export function PreviewImageOptions({
  label,
  required,
  hideLabel = false,
  description,
  normalizedElement = {},
  selectedImages = [],
  maxImages = 5,
  remainingImages = 0,
  isReadOnly = false,
  handleImageSelection,
  handleImageRemove,
}) {
  const primaryColor = "var(--scheme-primary, #2E4E49)";

  return (
    <div className="preview-image-options-wrapper">
      {!hideLabel && (
        <label className="preview-image-options-label">
          {label}

          {required && (
            <span className="preview-file-upload-required"> *</span>
          )}
        </label>
      )}

      <div className="preview-image-options-box">

        {/* EMPTY STATE */}
        {selectedImages.length === 0 && (
          <div className="preview-image-options-empty">
            <div className="preview-image-options-icon">
              <svg
                width="23"
                height="23"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>
            </div>

            <p className="preview-image-options-title">
              {normalizedElement.placeholder || "Add your images"}
            </p>

            <p className="preview-image-options-hint">
              Choose up to {maxImages} images to display as options.
            </p>
          </div>
        )}

        {/* IMAGE PREVIEWS */}
        {selectedImages.length > 0 && (
          <div className="preview-image-options-grid">
            {selectedImages.map((image, index) => (
              <div
                key={index}
                className="preview-image-options-card"
              >
                <img
                  src={image}
                  alt={`Selected image ${index + 1}`}
                />

                {!isReadOnly && (
                  <button
                    type="button"
                    className="preview-image-options-remove"
                    aria-label={`Remove image ${index + 1}`}
                    onClick={() => handleImageRemove(index)}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* UPLOAD BUTTON */}
        {!isReadOnly && remainingImages > 0 && (
          <label className="preview-image-options-browse">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 16V4" />
              <path d="m7 9 5-5 5 5" />
              <path d="M20 16.5v2A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-2" />
            </svg>

            {selectedImages.length > 0
              ? "Add more images"
              : "Browse images"}

            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={handleImageSelection}
            />
          </label>
        )}

        {/* IMAGE COUNTER */}
        <p className="preview-image-options-counter">
          {selectedImages.length} / {maxImages} images selected
        </p>
      </div>

      {description && (
        <div className="preview-input-shell__description">
          {description}
        </div>
      )}
    </div>
  );
}
