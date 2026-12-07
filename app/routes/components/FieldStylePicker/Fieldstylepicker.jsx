import React, {
    useEffect,
    useRef,
    useState,
    useLayoutEffect,
} from "react";

import { createPortal } from "react-dom";

import "./FieldStylePicker.css";

const FIELD_STYLES = [
    { label: "Material filled", value: "material-filled" },
    { label: "Material outlined", value: "material-outlined" },
    { label: "Classic", value: "classic" },
    { label: "Classic rounded", value: "classic-rounded" },
    { label: "Flat", value: "flat" },
    { label: "Flat rounded", value: "flat-rounded" },
    { label: "Line", value: "line" },
    { label: "Line rounded", value: "line-rounded" },
];

function getStyleLabel(value) {
    return (
        FIELD_STYLES.find((style) => style.value === value)?.label ||
        "Material filled"
    );
}

/* =========================================
   FIELD STYLE PREVIEW
========================================= */

function FieldStylePreview({ style, colors }) {
    return (
        <div
            className={`field-style-preview field-style-preview--${style}`}
            style={{
                "--picker-form-bg": colors?.formBg || "#ffffff",
                "--picker-field-bg": colors?.fieldBg || "#ffffff",
                "--picker-field-text": colors?.fieldText || "#303030",
                "--picker-label": colors?.label || "#303030",
                "--picker-focus-border": colors?.focusBorder || "#8c9196",
                "--picker-button-bg": colors?.buttonBg || "#2e4e49",
                "--picker-button-text": colors?.buttonText || "#ffffff",
            }}
        >
            <div className="field-style-preview__fields">
                <div className="field-style-preview__field">
                    <label className="field-style-preview__label">
                        Name
                    </label>

                    <div className="field-style-preview__input">
                        Jane Cooper
                    </div>
                </div>

                <div className="field-style-preview__field">
                    <label className="field-style-preview__label">
                        Email
                    </label>

                    <div className="field-style-preview__input">
                        jane@example.com
                    </div>
                </div>
            </div>

            <button
                type="button"
                className="field-style-preview__submit"
                tabIndex={-1}
            >
                Submit
            </button>
        </div>
    );
}

/* =========================================
   FIELD STYLE PICKER
========================================= */

export default function FieldStylePicker({
    value = "material-filled",
    onChange,
    formSettings,
}) {

    //get the default theme color 
    const [previewColors, setPreviewColors] = useState({});
    // a hover state to show the hover effect to know mouse is over or enter 
    const [hoveredStyle, setHoveredStyle] = useState(null);

    useEffect(() => {
        const livePreview = document.querySelector(".live-preview");

        if (!livePreview) return;

        const styles = window.getComputedStyle(livePreview);

        setPreviewColors({
            formBg:
                styles.getPropertyValue("--preview-form-bg").trim() ||
                styles.getPropertyValue("--scheme-background").trim(),

            fieldBg:
                styles.getPropertyValue("--preview-field-bg").trim() ||
                styles.getPropertyValue("--scheme-input-background").trim(),

            fieldText:
                styles.getPropertyValue("--preview-field-text").trim(),

            label:
                styles.getPropertyValue("--preview-label-color").trim(),

            focusBorder:
                styles.getPropertyValue("--preview-field-focus-border").trim(),

            buttonBg:
                styles.getPropertyValue("--scheme-button").trim(),

            buttonText:
                styles.getPropertyValue("--scheme-button-label").trim(),
        });
    }, [
        formSettings?.colorScheme,
        formSettings?.customColorSchemes,
    ]);
    const [isOpen, setIsOpen] = useState(false);
    const [popupPosition, setPopupPosition] = useState({
        top: 0,
        left: 0,
    });

    const pickerRef = useRef(null);
    const triggerRef = useRef(null);
    const popupRef = useRef(null);

    const selectedStyle = FIELD_STYLES.some(
        (style) => style.value === value
    )
        ? value
        : "material-filled";

    /* =========================================
       CALCULATE POPUP POSITION
    ========================================= */

    const updatePopupPosition = () => {
        if (!triggerRef.current) return;

        const rect = triggerRef.current.getBoundingClientRect();

        setPopupPosition({
            top: rect.bottom + 4,
            left: rect.left + 4 ,
        });
    };

    /* =========================================
       POSITION WHEN OPEN
    ========================================= */

    useLayoutEffect(() => {
        if (!isOpen) return;

        updatePopupPosition();

        const handlePositionUpdate = () => {
            updatePopupPosition();
        };

        window.addEventListener("resize", handlePositionUpdate);
        window.addEventListener("scroll", handlePositionUpdate, true);

        return () => {
            window.removeEventListener("resize", handlePositionUpdate);
            window.removeEventListener("scroll", handlePositionUpdate, true);
        };
    }, [isOpen]);

    /* =========================================
       OUTSIDE CLICK + ESCAPE
    ========================================= */

    useEffect(() => {
        if (!isOpen) return;

        const handleOutsideClick = (event) => {
            const clickedTrigger =
                pickerRef.current?.contains(event.target);

            const clickedPopup =
                popupRef.current?.contains(event.target);

            if (!clickedTrigger && !clickedPopup) {
                setIsOpen(false);
            }
        };

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen]);

    /* =========================================
       SELECT STYLE
    ========================================= */

    const handleStyleSelect = (styleValue) => {
        if (styleValue !== selectedStyle) {
            onChange?.(styleValue);
        }

        setIsOpen(false);
    };

    /* =========================================
       POPUP CONTENT
    ========================================= */

    const popup = isOpen
        ? createPortal(
            <div
                ref={popupRef}
                className="field-style-picker__popup"
                style={{
                    top: `${popupPosition.top}px`,
                    left: `${popupPosition.left}px`,
                }}
            >
                <div
                    className="field-style-picker__options"
                    role="listbox"
                    aria-label="Field styles"
                >
                    {FIELD_STYLES.map((style) => {
                        const isSelected =
                            selectedStyle === style.value;

                        return (
                            <button
                                key={style.value}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                className={`field-style-picker__option ${isSelected ? "field-style-picker__option--selected" : ""
                                    }`}
                                onMouseEnter={() => setHoveredStyle(style.value)}
                                onMouseLeave={() => setHoveredStyle(null)}
                                onClick={() => handleStyleSelect(style.value)}
                            >
                                <span>{style.label}</span>

                                {isSelected && (
                                    <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 20 20"
                                        fill="none"
                                        aria-hidden="true"
                                    >
                                        <path
                                            d="M4 10L8 14L16 6"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                )}
                            </button>
                        );
                    })}
                </div>

                <FieldStylePreview
                     style={hoveredStyle || selectedStyle}
                    colors={previewColors}
                />
            </div>,
            document.body
        )
        : null;

    return (
        <div
            className="field-style-picker"
            ref={pickerRef}
        >
            <button
                ref={triggerRef}
                type="button"
                className={`field-style-picker__trigger ${isOpen ? "field-style-picker__trigger--open" : ""
                    }`}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                onClick={() => setIsOpen((previous) => !previous)}
            >
                <span>{getStyleLabel(selectedStyle)}</span>

                <svg
                    className={`field-style-picker__chevron ${isOpen ? "field-style-picker__chevron--open" : ""
                        }`}
                    width="16"
                    height="16"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M5 7.5L10 12.5L15 7.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </button>

            {popup}
        </div>
    );
}