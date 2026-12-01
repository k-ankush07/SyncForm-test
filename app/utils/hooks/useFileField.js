
import { useState, useRef, useCallback, useEffect } from "react";

export default function useFileField({
  savedValue,
  normalizedElement = {},
  reportChange,
}) {
  const fieldId = normalizedElement.id;

  // -------------------------------------------------------
  // 1. SELECTED FILES
  // -------------------------------------------------------

  const [selectedFiles, setSelectedFiles] = useState(() =>
    Array.isArray(savedValue) ? savedValue : []
  );

  const [filePreviews, setFilePreviews] = useState([]);
  const [fileError, setFileError] = useState("");

  const fileInputRef = useRef(null);

  // -------------------------------------------------------
  // 2. SYNCHRONIZE SAVED FILES
  // -------------------------------------------------------

  useEffect(() => {
    const nextFiles = Array.isArray(savedValue) ? savedValue : [];

    setSelectedFiles((previous) => {
      const hasSameFiles =
        previous.length === nextFiles.length &&
        previous.every((file, index) => file === nextFiles[index]);

      return hasSameFiles ? previous : nextFiles;
    });

    setFileError("");
  }, [fieldId, savedValue]);

  // -------------------------------------------------------
  // 3. FILE CONFIGURATION
  // -------------------------------------------------------

  const acceptedFileTypes = Array.isArray(
    normalizedElement.acceptedFileTypes
  )
    ? normalizedElement.acceptedFileTypes
        .map((extension) =>
          String(extension).trim().toLowerCase().replace(/^\./, "")
        )
        .filter(Boolean)
    : [];

  const acceptAttribute = acceptedFileTypes
    .map((extension) => `.${extension}`)
    .join(",");

  const fileSizeLimit = Math.max(
    0,
    Number(normalizedElement.fileSizeLimit) || 0
  );

  const maxFileSize = fileSizeLimit * 1024 * 1024;

  const numberOfFilesLimit = Math.max(
    0,
    Number(normalizedElement.numberOfFilesLimit) || 0
  );

  const allowMultiple = Boolean(normalizedElement.allowMultiple);

  // Zero means unlimited when multiple files are allowed.
  const maxFiles = allowMultiple ? numberOfFilesLimit : 1;

  // -------------------------------------------------------
  // 4. GENERATE FILE PREVIEWS
  // -------------------------------------------------------

  useEffect(() => {
    const previews = selectedFiles.map((file) => {
      const isBrowserFile =
        typeof File !== "undefined" && file instanceof File;

      if (!isBrowserFile) {
        return {
          file,
          name: file?.name || "Uploaded file",
          size: file?.size,
          mimeType: file?.type || "",
          type: file?.type?.startsWith("image/")
            ? "image"
            : file?.type === "application/pdf"
              ? "pdf"
              : "file",
          url: file?.url || null,
        };
      }

      const isImage = file.type.startsWith("image/");
      const isPDF = file.type === "application/pdf";

      return {
        file,
        name: file.name,
        size: file.size,
        mimeType: file.type,
        type: isImage ? "image" : isPDF ? "pdf" : "file",
        url:
          isImage || isPDF
            ? URL.createObjectURL(file)
            : null,
      };
    });

    setFilePreviews(previews);

    return () => {
      previews.forEach((preview) => {
        const isBrowserFile =
          typeof File !== "undefined" &&
          preview.file instanceof File;

        if (preview.url && isBrowserFile) {
          URL.revokeObjectURL(preview.url);
        }
      });
    };
  }, [selectedFiles]);

  // -------------------------------------------------------
  // 5. SHARED FILE VALIDATION + ADD FUNCTION
  // -------------------------------------------------------

  const addFiles = useCallback(
    (incomingFiles = []) => {
      const files = Array.from(incomingFiles).filter(
        (file) =>
          typeof File !== "undefined" && file instanceof File
      );

      if (files.length === 0) return;

      const errors = [];
      const validFiles = [];

      // Validate file type and file size.
      files.forEach((file) => {
        const extension = file.name.includes(".")
          ? file.name.split(".").pop().toLowerCase()
          : "";

        if (
          acceptedFileTypes.length > 0 &&
          !acceptedFileTypes.includes(extension)
        ) {
          errors.push(`.${extension || "unknown"} files are not allowed.`);
          return;
        }

        if (maxFileSize > 0 && file.size > maxFileSize) {
          errors.push(
            `${file.name} exceeds the ${fileSizeLimit} MB size limit.`
          );
          return;
        }

        validFiles.push(file);
      });

      // Preserve existing files when multiple uploads are enabled.
      const combinedFiles = allowMultiple
        ? [...selectedFiles, ...validFiles]
        : validFiles.slice(0, 1);

      let finalFiles = combinedFiles;

      // Enforce maximum file count.
      if (maxFiles > 0 && combinedFiles.length > maxFiles) {
        errors.push(`You can select a maximum of ${maxFiles} files.`);

        finalFiles = combinedFiles.slice(0, maxFiles);
      }

      if (errors.length > 0) {
        setFileError([...new Set(errors)].join(" "));
      } else {
        setFileError("");
      }

      // Update state and report the same final value.
      if (
        finalFiles.length !== selectedFiles.length ||
        finalFiles.some((file, index) => file !== selectedFiles[index])
      ) {
        setSelectedFiles(finalFiles);
        reportChange(finalFiles);
      }
    },
    [
      acceptedFileTypes,
      maxFileSize,
      fileSizeLimit,
      allowMultiple,
      selectedFiles,
      maxFiles,
      reportChange,
    ]
  );

  // -------------------------------------------------------
  // 6. BROWSE FILE INPUT
  // -------------------------------------------------------

  const handleFileSelection = useCallback(
    (event) => {
      const incomingFiles = Array.from(
        event.target.files || []
      );

      addFiles(incomingFiles);

      // Allow selecting the same file again.
      event.target.value = "";
    },
    [addFiles]
  );

  // -------------------------------------------------------
  // 7. FILE EXPLORER DRAG AND DROP
  // -------------------------------------------------------

  const handleFileDrop = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();

      const droppedFiles = Array.from(
        event.dataTransfer?.files || []
      );

      if (droppedFiles.length > 0) {
        addFiles(droppedFiles);
      }
    },
    [addFiles]
  );

  // -------------------------------------------------------
  // 8. REMOVE FILE
  // -------------------------------------------------------

  const handleFileRemove = useCallback(
    (indexToRemove) => {
      const updatedFiles = selectedFiles.filter(
        (_, index) => index !== indexToRemove
      );

      setSelectedFiles(updatedFiles);
      setFileError("");

      reportChange(updatedFiles);
    },
    [selectedFiles, reportChange]
  );

  // -------------------------------------------------------
  // 9. RETURN
  // -------------------------------------------------------

  return {
    selectedFiles,
    filePreviews,
    fileInputRef,
    fileError,

    acceptedFileTypes,
    acceptAttribute,

    addFiles,
    handleFileSelection,
    handleFileDrop,
    handleFileRemove,
  };
}
