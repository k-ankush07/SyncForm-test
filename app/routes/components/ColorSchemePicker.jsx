import React, { useState, useEffect, useRef } from "react";
import { Modal, Button } from "@shopify/polaris";
export const COLOR_SCHEMES = [
    {
        value: "default",
        label: "Default",
        background: "#FFFFFF",
        text: "#121212",
        button: "#2E4E49",
        buttonLabel: "#FFFFFF",
        outlineButton: "#202020",
    },
    {
        value: "sage",
        label: "Forest Light",
        background: "#F0F7F1",
        text: "#466B50",
        button: "#466B50",
        buttonLabel: "#FFFFFF",
        outlineButton: "#466B50",
    },
    {
        value: "Teal",
        label: "Cool Ocean",
        background: "#EFF8F7",
        text: "#286F70",
        button: "#286F70",
        buttonLabel: "#FFFFFF",
        outlineButton: "#286F70",
    },
    {
        value: "olive",
        label: "Matcha Calm",
        background: "#F3F6E9",
        text: "#71864B",
        button: "#71864B",
        buttonLabel: "#FFFFFF",
        outlineButton: "#71864B",
    },
    {
        value: "blue",
        label: "Arctic light",
        background: "#EEF5FF",
        text: "#397ACB",
        button: "#397ACB",
        buttonLabel: "#FFFFFF",
        outlineButton: "#397ACB",
    },
    {
        value: "sand",
        label: "Golden Dusk",
        background: "#FBF5E9",
        text: "#A98B5E",
        button: "#A98B5E",
        buttonLabel: "#FFFFFF",
        outlineButton: "#A98B5E",
    },
    {
        value: "coral",
        label: "Coral Brown",
        background: "#FFF1EF",
        text: "#C35B52",
        button: "#C35B52",
        buttonLabel: "#FFFFFF",
        outlineButton: "#C35B52",
    },
    {
        value: "dark-green",
        label: "Forest Green",
        background: "#172B23",
        text: "#FFFFFF",
        button: "#9BE8C4",
        buttonLabel: "#172B23",
        outlineButton: "#9BE8C4",
    },
    {
        value: "rose",
        label: "Sunset Dusk",
        background: "#F8EDEC",
        text: "#9B514F",
        button: "#9B514F",
        buttonLabel: "#FFFFFF",
        outlineButton: "#9B514F",
    },
    {
        value: "midnight",
        label: "Midnight Blue",
        background: "#17232F",
        text: "#FFFFFF",
        button: "#65B5E8",
        buttonLabel: "#17232F",
        outlineButton: "#65B5E8",
    },
    {
        value: "purple",
        label: "Cosmic Purple",
        background: "#211C32",
        text: "#FFFFFF",
        button: "#B48AE8",
        buttonLabel: "#211C32",
        outlineButton: "#B48AE8",
    },
    {
        value: "dark-teal",
        label: "Deep Sea",
        background: "#102A2D",
        text: "#FFFFFF",
        button: "#4AC6C0",
        buttonLabel: "#102A2D",
        outlineButton: "#4AC6C0",
    },
];


import "./ColorSchemePicker.css";

export default function ColorSchemePicker({ value, onChange, customColorSchemes = {},
    onCustomColorsChange, }) {
    const [isOpen, setIsOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);

    const [editingColors, setEditingColors] = useState({});

    const pickerRef = useRef(null);

    // Selected theme
    const defaultScheme =
        COLOR_SCHEMES.find((scheme) => scheme.value === value) ||
        COLOR_SCHEMES[0];

    const selectedScheme = {
        ...defaultScheme,
        ...(customColorSchemes[value] || {}),
    };
    // Close first popover on outside click
    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (
                pickerRef.current &&
                !pickerRef.current.contains(event.target)
            ) {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
        };
    }, []);
    // setthe modal color inide edit schme modal
 useEffect(() => {
    if (!isEditOpen) return;

    setEditingColors({
        background: selectedScheme.background,
        text: selectedScheme.text,
        button: selectedScheme.button,
        buttonLabel: selectedScheme.buttonLabel,
        outlineButton: selectedScheme.outlineButton,
    });
}, [
    isEditOpen,
    value,
    selectedScheme.background,
    selectedScheme.text,
    selectedScheme.button,
    selectedScheme.buttonLabel,
    selectedScheme.outlineButton,
]);

    // Select a theme
    const handleSelect = (scheme) => {
        onChange(scheme.value);
        setIsOpen(false);
    };

    // Open second modal and close first popover
    const handleEditScheme = () => {
        setEditingColors({
            background: selectedScheme.background,
            text: selectedScheme.text,
            button: selectedScheme.button,
            buttonLabel: selectedScheme.buttonLabel,
            outlineButton: selectedScheme.outlineButton,
        });

        setIsOpen(false);
        setIsEditOpen(true);
    };

    // Update modal preview change the 12 prese se;lected color 
   const handleColorChange = (key, color) => {
    const updatedColors = {
        ...editingColors,
        [key]: color,
    };

    setEditingColors(updatedColors);

    onCustomColorsChange?.(value, updatedColors);
};

    // Reset current theme preview to its original colors
   const handleReset = () => {
    const defaultColors = {
        background: defaultScheme.background,
        text: defaultScheme.text,
        button: defaultScheme.button,
        buttonLabel: defaultScheme.buttonLabel,
        outlineButton: defaultScheme.outlineButton,
    };

    setEditingColors(defaultColors);

    const updatedSchemes = { ...customColorSchemes };
    delete updatedSchemes[value];

    onCustomColorsChange?.(value, null);
};

    const colorFields = [
        { label: "Background", key: "background" },
        { label: "Text", key: "text" },
        { label: "Button", key: "button" },
        { label: "Button label", key: "buttonLabel" },
        { label: "Outline button", key: "outlineButton" },
    ];

    return (
        <>
            {/* FIRST: COLOR SCHEME PICKER */}

            <div className="color-scheme-picker" ref={pickerRef}>
                <button
                    type="button"
                    className="color-scheme-picker__trigger"
                    onClick={() => setIsOpen((previous) => !previous)}
                    aria-expanded={isOpen}
                >
                    <span
                        className="color-scheme-picker__trigger-preview"
                        style={{
                            background: selectedScheme.background,
                            color: selectedScheme.text,
                        }}
                    >
                        Aa
                    </span>

                    <span className="color-scheme-picker__trigger-label">
                        {selectedScheme.label}
                    </span>

                    <span className="color-scheme-picker__chevron">
                        {isOpen ? "⌃" : "⌄"}
                    </span>
                </button>

                {isOpen && (
                    <div className="color-scheme-picker__popover">

                        {/* 12 PRESET THEMES */}

                        <div className="color-scheme-picker__grid">
                            {COLOR_SCHEMES.map((scheme) => (
                                <button
                                    key={scheme.value}
                                    type="button"
                                    title={scheme.label}
                                    className={`color-scheme-picker__option ${value === scheme.value
                                        ? "is-selected"
                                        : ""
                                        }`}
                                    onClick={() => handleSelect(scheme)}
                                >
                                    <span
                                        className="color-scheme-picker__preview"
                                        style={{
                                            background: scheme.background,
                                            color: scheme.text,
                                        }}
                                    >
                                        <span className="color-scheme-picker__aa">
                                            Aa
                                        </span>

                                        <span className="color-scheme-picker__indicators">
                                            <span
                                                style={{
                                                    background: scheme.button,
                                                }}
                                            />

                                            <span
                                                style={{
                                                    borderColor: scheme.outlineButton,
                                                }}
                                            />
                                        </span>
                                    </span>
                                </button>
                            ))}
                        </div>

                        {/* EDIT SCHEME BUTTON */}

                        <div className="color-scheme-picker__edit">
                            <button
                                type="button"
                                onClick={handleEditScheme}
                            >
                                Edit scheme
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* SECOND: EDIT SCHEME MODAL */}

            <Modal
                open={isEditOpen}
                onClose={() => setIsEditOpen(false)}
                title={`Editing ${selectedScheme.label}`}
            >
                <Modal.Section>

                    {/* LIVE MODAL PREVIEW */}

                    <div
                        className="color-scheme-editor__preview"
                        style={{
                            background: editingColors.background,
                            color: editingColors.text,
                        }}
                    >
                        <h1>Aa</h1>

                        <div className="color-scheme-editor__buttons">
                            <span
                                style={{
                                    background: editingColors.button,
                                }}
                            />

                            <span
                                style={{
                                    borderColor: editingColors.outlineButton,
                                }}
                            />
                        </div>
                    </div>

                    <p className="color-scheme-editor__description">
                        These colors apply to this form only.
                    </p>

                    <div className="color-scheme-editor__fields">
                        {colorFields.map((field) => (
                            <div
                                key={field.key}
                                className="color-scheme-editor__field"
                            >
                                <label>{field.label}</label>

                                <div className="color-scheme-editor__color-input">
                                    <input
                                        type="color"
                                        value={
                                            editingColors[field.key] || "#FFFFFF"
                                        }
                                        onChange={(event) =>
                                            handleColorChange(
                                                field.key,
                                                event.target.value
                                            )
                                        }
                                    />

                                    <span>
                                        {editingColors[field.key]}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="color-scheme-editor__reset">
                        <Button
                            variant="plain"
                            onClick={handleReset}
                        >
                            ↶ Reset to Default
                        </Button>
                    </div>
                </Modal.Section>
            </Modal>
        </>
    );
}