
import React, { useState } from "react";
import ColorSchemePicker from "./ColorSchemePicker.jsx";
import FieldStylePicker from "./FieldStylePicker/Fieldstylepicker.jsx";
import ImagePickerModal from "./Appearance/ImagePickerModal.jsx";
import PopupButtonIconPicker from "./Appearance/PopupButtonIconPicker.jsx";
import * as PolarisIcons from "@shopify/polaris-icons";
import PopupPositionPicker from "./Appearance/PopPositionPicker.jsx";

import {
    BlockStack,
    InlineStack,
    Text,
    Button,
    ButtonGroup,
    Select,
} from "@shopify/polaris";

import { Icon } from "@shopify/polaris";
import { ImageIcon } from "@shopify/polaris-icons";

import "./AppearancePanel.css";

export default function AppearancePanel({ formSettings, onChange }) {
    // Image picker
    const [imagePickerTarget, setImagePickerTarget] = useState(null);
    const [isPopupIconPickerOpen, setIsPopupIconPickerOpen] = useState(false);

    const {
        formLayout = "inline",
        cardStyle = false,
        formWidth = 600,
        imageWidth = 40,
        colorScheme = "default",
        fieldStyle = "material-filled",
        customColorSchemes = {},
        textSize = "medium",
        fontFamily = "Roboto",
        formImage = null,
        imagePosition = "none",
        backgroundImage = null,
        backgroundPosition = "middle",

        // POPUP SETTINGS
        popupScrollTrigger = "50",
        popupDelay = "3",
        popupExitIntent = false,

        popupButtonStyle = "floating",
        popupButtonPosition = "bottom-right",
        popupButtonIcon = "envelope-outline",
        popupButtonText = "",
        // FLOATING SETTINGS
        floatingButtonPosition = "bottom-right",
        floatingButtonIcon = "envelope-outline",
        floatingButtonText = "",

    } = formSettings || {};

    // Update form settings
    const update = (key, value) => {
        onChange(key, value);
    };

    // Google Fonts
    const GOOGLE_FONTS = [
        "Roboto",
        "Open Sans",
        "Lato",
        "Montserrat",
        "Poppins",
        "Inter",
        "Nunito",
        "Raleway",
        "Merriweather",
        "Playfair Display",
    ];

    React.useEffect(() => {
        const fontFamilies = GOOGLE_FONTS
            .map(
                (font) =>
                    `family=${font.replace(/ /g, "+")}:wght@400;500;600;700`
            )
            .join("&");

        const href = `https://fonts.googleapis.com/css2?${fontFamilies}&display=swap`;

        let link = document.querySelector("#google-fonts-stylesheet");

        if (!link) {
            link = document.createElement("link");
            link.id = "google-fonts-stylesheet";
            link.rel = "stylesheet";
            document.head.appendChild(link);
        }

        link.href = href;
    }, []);

    // Segmented control
    const SegmentedControl = ({ options, value, onChange }) => (
        <div className="appearance-segmented">
            <ButtonGroup variant="segmented">
                {options.map((option) => (
                    <Button
                        key={option.value}
                        size="micro"
                        pressed={value === option.value}
                        onClick={() => onChange(option.value)}
                    >
                        {option.label}
                    </Button>
                ))}
            </ButtonGroup>
        </div>
    );

    // Section title
    const SectionTitle = ({ children }) => (
        <Text variant="headingXs" as="h3" tone="subdued">
            {children}
        </Text>
    );

    // Dropdown wrapper for popup settings 
    const AppearanceSelect = ({ label, value, options, onChange }) => (
        <div className="appearance-select">
            <Select
                label={label}
                labelHidden
                options={options}
                value={value}
                onChange={onChange}
            />
        </div>
    );

    // Popup dropdown options
    const POPUP_SCROLL_OPTIONS = [
        { label: "10% of page", value: "10" },
        { label: "25% of page", value: "25" },
        { label: "50% of page", value: "50" },
        { label: "75% of page", value: "75" },
        { label: "100% of page", value: "100" },
    ];

    const POPUP_DELAY_OPTIONS = [
        { label: "Immediately", value: "0" },
        { label: "After 1 second", value: "1" },
        { label: "After 3 seconds", value: "3" },
        { label: "After 5 seconds", value: "5" },
        { label: "After 10 seconds", value: "10" },
        { label: "After 15 seconds", value: "15" },
        { label: "After 30 seconds", value: "30" },
    ];

    // Floating button positions
    const POPUP_FLOATING_POSITION_OPTIONS = [
        { label: "Bottom right", value: "bottom-right" },
        { label: "Bottom left", value: "bottom-left" },
        { label: "Top right", value: "top-right" },
        { label: "Top left", value: "top-left" },
    ];

    // Inline button positions
    const POPUP_INLINE_POSITION_OPTIONS = [
        { label: "Left", value: "left" },
        { label: "Center", value: "center" },
        { label: "Right", value: "right" },
        { label: "Full", value: "full" },
    ];
    const handlePopupButtonStyleChange = (value) => {
        update("popupButtonStyle", value);
        update(
            "popupButtonPosition",
            value === "floating" ? "bottom-right" : "center"
        );
    };

    return (
        <div className="appearance-panel">

            {/* HEADER */}
            <div className="appearance-panel-header">
                <Text variant="headingMd" as="h2">
                    Appearance
                </Text>
            </div>

            {/* =========================================
                DISPLAY
            ========================================= */}
            <div className="appearance-section">
                <BlockStack gap="400">

                    <SectionTitle>DISPLAY</SectionTitle>

                    {/* FORM LAYOUT */}
                    <div className="appearance-row">
                        <Text as="span" variant="bodySm">
                            Form layout
                        </Text>

                        <SegmentedControl
                            options={[
                                { label: "Inline", value: "inline" },
                                { label: "Popup", value: "popup" },
                                { label: "Floating", value: "float" },
                            ]}
                            value={formLayout}
                            onChange={(value) =>
                                update("formLayout", value)
                            }
                        />
                    </div>

                    {/* CARD STYLE - HIDE FOR POPUP */}
                   {formLayout === "inline" && (
                        <BlockStack gap="100">

                            <InlineStack
                                align="space-between"
                                blockAlign="center"
                            >
                                <Text as="span" variant="bodySm">
                                    Card style
                                </Text>

                                <label className="appearance-toggle">
                                    <input
                                        type="checkbox"
                                        checked={cardStyle}
                                        onChange={(event) =>
                                            update(
                                                "cardStyle",
                                                event.target.checked
                                            )
                                        }
                                    />
                                    <span className="appearance-toggle__slider" />
                                </label>
                            </InlineStack>

                            <Text variant="bodySm" tone="subdued">
                                Adds a border and shadow around the form.
                            </Text>

                        </BlockStack>
                    )}

                    {/* FORM WIDTH */}
                    <div className="custom-width-control">

                        <label
                            className="custom-width-control__label"
                            htmlFor="form-width-range"
                        >
                            Form width
                        </label>

                        <div className="custom-width-control__content">

                            <input
                                id="form-width-range"
                                className="custom-width-control__range"
                                type="range"
                                min="300"
                                max="1800"
                                step="50"
                                value={formWidth}
                                style={{
                                    "--progress": `${((formWidth - 300) / 1500) * 100}%`,
                                }}
                                onChange={(event) =>
                                    update(
                                        "formWidth",
                                        Number(event.target.value)
                                    )
                                }
                            />

                            <div className="custom-width-control__input">

                                <input
                                    type="number"
                                    min="300"
                                    value={formWidth}
                                    onChange={(event) => {
                                        const value = event.target.value;

                                        if (value === "") return;

                                        const number = Number(value);

                                        if (Number.isFinite(number)) {
                                            update("formWidth", number);
                                        }
                                    }}
                                />

                                <span>px</span>

                            </div>
                        </div>
                    </div>

                </BlockStack>
            </div>


            {/* =========================================
                POPUP SETTINGS
                ONLY VISIBLE WHEN POPUP IS SELECTED
            ========================================= */}

            {formLayout === "popup" && (
                <>

                    {/* WHEN POPUP OPENS */}
                    <div className="appearance-section">

                        <BlockStack gap="400">

                            <SectionTitle>
                                WHEN POPUP OPENS
                            </SectionTitle>

                            {/* AFTER SCROLLING */}
                            <div className="appearance-row">

                                <Text as="span" variant="bodySm">
                                    After scrolling
                                </Text>

                                <AppearanceSelect
                                    label="After scrolling"
                                    value={popupScrollTrigger}
                                    options={POPUP_SCROLL_OPTIONS}
                                    onChange={(value) =>
                                        update("popupScrollTrigger", value)
                                    }
                                />

                            </div>

                            {/* ON A DELAY */}
                            <div className="appearance-row">

                                <Text as="span" variant="bodySm">
                                    On a delay
                                </Text>

                                <AppearanceSelect
                                    label="On a delay"
                                    value={popupDelay}
                                    options={POPUP_DELAY_OPTIONS}
                                    onChange={(value) =>
                                        update("popupDelay", value)
                                    }
                                />

                            </div>

                            {/* BEFORE VISITOR LEAVES */}
                            <BlockStack gap="100">

                                <InlineStack
                                    align="space-between"
                                    blockAlign="center"
                                >

                                    <Text as="span" variant="bodySm">
                                        Before visitor leaves
                                    </Text>

                                    <label className="appearance-toggle">

                                        <input
                                            type="checkbox"
                                            checked={popupExitIntent}
                                            onChange={(event) =>
                                                update(
                                                    "popupExitIntent",
                                                    event.target.checked
                                                )
                                            }
                                        />

                                        <span className="appearance-toggle__slider" />

                                    </label>

                                </InlineStack>

                                <Text variant="bodySm" tone="subdued">
                                    Shows when someone is about to leave the page.
                                    Desktop only.
                                </Text>

                            </BlockStack>

                        </BlockStack>

                    </div>


                    {/* POPUP BUTTON */}
                    <div className="appearance-section">

                        <BlockStack gap="400">

                            <SectionTitle>
                                POPUP BUTTON
                            </SectionTitle>

                            {/* BUTTON STYLE */}
                            <div className="appearance-row">

                                <Text as="span" variant="bodySm">
                                    Style
                                </Text>

                                <SegmentedControl
                                    options={[
                                        {
                                            label: "Floating",
                                            value: "floating",
                                        },
                                        {
                                            label: "Inline button",
                                            value: "inline",
                                        },
                                    ]}
                                    value={popupButtonStyle}
                                    onChange={handlePopupButtonStyleChange}
                                />

                            </div>
                            {/* BUTTON POSITION */}


                            <div className="appearance-row popup-button-position-row">
                                <Text as="span" variant="bodySm">
                                    Button position
                                </Text>

                                {popupButtonStyle === "floating" ? (
                                    <div className="popup-button-position-control">
                                        <PopupPositionPicker
                                            value={popupButtonPosition}
                                            onChange={(value) =>
                                                update("popupButtonPosition", value)
                                            }
                                        />
                                    </div>
                                ) : (
                                    <SegmentedControl
                                        options={[
                                            { label: "Left", value: "left" },
                                            { label: "Center", value: "center" },
                                            { label: "Right", value: "right" },
                                            { label: "Full", value: "full" },
                                        ]}
                                        value={popupButtonPosition}
                                        onChange={(value) =>
                                            update("popupButtonPosition", value)
                                        }
                                    />
                                )}
                            </div>



                            {/* BUTTON ICON */}
                            <div className="popup-icon-picker-wrapper">

                                <div className="appearance-row">
                                    <Text as="span" variant="bodySm">
                                        Icon
                                    </Text>

                                    <button
                                        type="button"
                                        className={`popup-icon-picker-trigger ${isPopupIconPickerOpen
                                            ? "popup-icon-picker-trigger--open"
                                            : ""
                                            }`}
                                        onClick={() =>
                                            setIsPopupIconPickerOpen((previous) => !previous)
                                        }
                                    >
                                        <span className="popup-icon-picker-trigger__preview">
                                            <Icon
                                                source={
                                                    PolarisIcons[popupButtonIcon] ||
                                                    PolarisIcons.EmailIcon
                                                }
                                            />
                                        </span>

                                        <span>Select icon</span>

                                        <svg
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
                                </div>

                                <div
                                    className={`popup-icon-picker-dropdown ${isPopupIconPickerOpen
                                        ? "popup-icon-picker-dropdown--open"
                                        : ""
                                        }`}
                                >
                                    <PopupButtonIconPicker
                                        value={popupButtonIcon}
                                        onChange={(iconName) => {
                                            update("popupButtonIcon", iconName);
                                            setIsPopupIconPickerOpen(false);
                                        }}
                                    />
                                </div>

                            </div>

                            {/* BUTTON TEXT */}
                            <BlockStack gap="100">

                                {/* BUTTON TEXT */}
                                <div className="appearance-row">
                                    <Text as="span" variant="bodySm">
                                        Text
                                    </Text>

                                    <div className="popup-button-text-input">
                                        <input
                                            type="text"
                                            value={popupButtonText}
                                            onChange={(event) =>
                                                update("popupButtonText", event.target.value)
                                            }
                                        />
                                    </div>
                                </div>

                                <Text variant="bodySm" tone="subdued">
                                    Leave empty to show only the icon.
                                </Text>

                            </BlockStack>

                        </BlockStack>

                    </div>

                </>
            )
            }

            {/* FLOATING SETTINGS */}
            {formLayout === "float" && (
                <div className="appearance-section">
                    <BlockStack gap="400">

                        <SectionTitle>FLOATING SETTINGS</SectionTitle>

                        {/* BUTTON POSITION */}
                        <div className="appearance-row">
                            <Text as="span" variant="bodySm">
                                Button position
                            </Text>

                            <div className="popup-button-position-control">
                                <PopupPositionPicker
                                    value={floatingButtonPosition}
                                    onChange={(value) =>
                                        update("floatingButtonPosition", value)
                                    }
                                />
                            </div>
                        </div>

                        {/* ICON */}
                        <div className="popup-icon-picker-wrapper">
                            <div className="appearance-row">
                                <Text as="span" variant="bodySm">
                                    Icon
                                </Text>

                                <button
                                    type="button"
                                    className="popup-icon-picker-trigger"
                                    onClick={() =>
                                        setIsPopupIconPickerOpen((previous) => !previous)
                                    }
                                >
                                    <span className="popup-icon-picker-trigger__preview">
                                        <Icon
                                            source={
                                                PolarisIcons[floatingButtonIcon] ||
                                                PolarisIcons.EmailIcon
                                            }
                                        />
                                    </span>

                                    <span>Select icon</span>
                                </button>
                            </div>

                            {isPopupIconPickerOpen && (
                                <div className="popup-icon-picker-dropdown popup-icon-picker-dropdown--open">
                                    <PopupButtonIconPicker
                                        value={floatingButtonIcon}
                                        onChange={(iconName) => {
                                            update("floatingButtonIcon", iconName);
                                            setIsPopupIconPickerOpen(false);
                                        }}
                                    />
                                </div>
                            )}
                        </div>

                        {/* TEXT */}
                        <BlockStack gap="100">
                            <div className="appearance-row">
                                <Text as="span" variant="bodySm">
                                    Text
                                </Text>

                                <div className="popup-button-text-input">
                                    <input
                                        type="text"
                                        value={floatingButtonText}
                                        onChange={(event) =>
                                            update("floatingButtonText", event.target.value)
                                        }
                                    />
                                </div>
                            </div>

                            <Text variant="bodySm" tone="subdued">
                                Leave empty to show only the icon.
                            </Text>
                        </BlockStack>

                    </BlockStack>
                </div>
            )}


            {/* =========================================
                COLORS
            ========================================= */}
            <div className="appearance-section">

                <BlockStack gap="400">

                    <SectionTitle>COLORS</SectionTitle>

                    <div className="appearance-row">

                        <Text as="span" variant="bodySm">
                            Color scheme
                        </Text>

                        <ColorSchemePicker
                            value={colorScheme}
                            customColorSchemes={customColorSchemes}
                            onChange={(value) =>
                                update("colorScheme", value)
                            }
                            onCustomColorsChange={(schemeName, colors) => {

                                const updatedSchemes = {
                                    ...customColorSchemes,
                                };

                                if (colors === null) {
                                    delete updatedSchemes[schemeName];
                                } else {
                                    updatedSchemes[schemeName] = colors;
                                }

                                update(
                                    "customColorSchemes",
                                    updatedSchemes
                                );
                            }}
                        />

                    </div>

                </BlockStack>

            </div>


            {/* =========================================
                FIELDS
            ========================================= */}
            <div className="appearance-section">

                <BlockStack gap="400">

                    <SectionTitle>FIELDS</SectionTitle>

                    <div className="appearance-row">

                        <Text as="span" variant="bodySm">
                            Field style
                        </Text>

                        <FieldStylePicker
                            value={fieldStyle}
                            onChange={(value) =>
                                update("fieldStyle", value)
                            }
                            formSettings={formSettings}
                        />

                    </div>

                </BlockStack>

            </div>


            {/* =========================================
                TYPOGRAPHY
            ========================================= */}
            <div className="appearance-section">

                <BlockStack gap="300">

                    <SectionTitle>TYPOGRAPHY</SectionTitle>

                    <div className="appearance-row">

                        <Text as="span" variant="bodySm">
                            Font
                        </Text>

                        <div className="appearance-select appearance-font-select">

                            <Select
                                label="Font"
                                labelHidden
                                options={GOOGLE_FONTS.map((font) => ({
                                    label: font,
                                    value: font,
                                }))}
                                value={fontFamily}
                                onChange={(value) =>
                                    update("fontFamily", value)
                                }
                            />

                        </div>

                    </div>

                    <div className="appearance-row">

                        <Text as="span" variant="bodySm">
                            Text size
                        </Text>

                        <SegmentedControl
                            options={[
                                { label: "Small", value: "small" },
                                { label: "Medium", value: "medium" },
                                { label: "Large", value: "large" },
                            ]}
                            value={textSize}
                            onChange={(value) =>
                                update("textSize", value)
                            }
                        />

                    </div>

                </BlockStack>

            </div>


            {/* =========================================
                IMAGE
            ========================================= */}
            <div className="appearance-section">

                <BlockStack gap="300">

                    <SectionTitle>IMAGE</SectionTitle>

                    {/* IMAGE POSITION */}
                    <div className="appearance-row">

                        <Text as="span" variant="bodySm">
                            Image position
                        </Text>

                        <SegmentedControl
                            options={[
                                { label: "None", value: "none" },
                                { label: "Top", value: "top" },
                                { label: "Left", value: "left" },
                                { label: "Right", value: "right" },
                            ]}
                            value={imagePosition}
                            onChange={(value) =>
                                update("imagePosition", value)
                            }
                        />

                    </div>

                    {/* FORM IMAGE */}
                    {imagePosition !== "none" && (
                        <>

                            <div className="appearance-row">

                                <Text as="span" variant="bodySm">
                                    Form image
                                </Text>

                                <button
                                    type="button"
                                    className="field-image-picker__trigger"
                                    onClick={() =>
                                        setImagePickerTarget("formImage")
                                    }
                                >

                                    <span className="field-image-picker__icon">
                                        <Icon source={ImageIcon} />
                                    </span>

                                    <span>
                                        {formImage
                                            ? "Change image"
                                            : "Select image"}
                                    </span>

                                </button>

                            </div>

                            {formImage && (

                                <div className="appearance-image-preview">

                                    <img
                                        src={formImage.url}
                                        alt={
                                            formImage.alt ||
                                            formImage.filename ||
                                            "Form image"
                                        }
                                    />

                                    <Button
                                        variant="plain"
                                        tone="critical"
                                        onClick={() =>
                                            update("formImage", null)
                                        }
                                    >
                                        Remove image
                                    </Button>

                                </div>

                            )}

                        </>
                    )}

                    {/* IMAGE WIDTH */}
                    {imagePosition !== "none" &&
                        imagePosition !== "top" && (

                            <div className="custom-width-control">

                                <label
                                    className="custom-width-control__label"
                                    htmlFor="image-width-range"
                                >
                                    Image width
                                </label>

                                <div className="custom-width-control__content">

                                    <input
                                        id="image-width-range"
                                        className="custom-width-control__range"
                                        type="range"
                                        min="10"
                                        max="80"
                                        step="5"
                                        value={imageWidth}
                                        style={{
                                            "--progress": `${((imageWidth - 10) / 70) * 100}%`,
                                        }}
                                        onChange={(event) =>
                                            update(
                                                "imageWidth",
                                                Number(event.target.value)
                                            )
                                        }
                                    />

                                    <div className="custom-width-control__input">

                                        <input
                                            type="number"
                                            min="10"
                                            max="80"
                                            value={imageWidth}
                                            onChange={(event) => {

                                                const value = event.target.value;

                                                if (value === "") return;

                                                const number = Number(value);

                                                if (Number.isFinite(number)) {
                                                    update(
                                                        "imageWidth",
                                                        Math.min(
                                                            80,
                                                            Math.max(10, number)
                                                        )
                                                    );
                                                }

                                            }}
                                        />

                                        <span>%</span>

                                    </div>

                                </div>

                            </div>

                        )}

                </BlockStack>

            </div>


            {/* =========================================
                BACKGROUND IMAGE
            ========================================= */}
            <div className="appearance-section">

                <BlockStack gap="300">

                    <SectionTitle>BACKGROUND IMAGE</SectionTitle>

                    {/* BACKGROUND IMAGE PICKER */}
                    <div className="appearance-row">

                        <Text as="span" variant="bodySm">
                            Background image
                        </Text>

                        <button
                            type="button"
                            className="field-image-picker__trigger"
                            onClick={() =>
                                setImagePickerTarget("backgroundImage")
                            }
                        >

                            <span className="field-image-picker__icon">
                                <Icon source={ImageIcon} />
                            </span>

                            <span>
                                {backgroundImage
                                    ? "Change image"
                                    : "Select image"}
                            </span>

                        </button>

                    </div>

                    {/* BACKGROUND IMAGE PREVIEW */}
                    {backgroundImage && (

                        <>

                            <div className="appearance-image-preview">

                                <img
                                    src={
                                        typeof backgroundImage === "string"
                                            ? backgroundImage
                                            : backgroundImage.url
                                    }
                                    alt={
                                        backgroundImage?.alt ||
                                        backgroundImage?.filename ||
                                        "Background image"
                                    }
                                />

                                <Button
                                    variant="plain"
                                    tone="critical"
                                    onClick={() =>
                                        update("backgroundImage", null)
                                    }
                                >
                                    Remove image
                                </Button>

                            </div>

                            {/* BACKGROUND IMAGE POSITION */}
                            <div className="appearance-row">

                                <Text as="span" variant="bodySm">
                                    Image position
                                </Text>

                                <SegmentedControl
                                    options={[
                                        { label: "Top", value: "top" },
                                        { label: "Middle", value: "middle" },
                                        { label: "Bottom", value: "bottom" },
                                    ]}
                                    value={backgroundPosition}
                                    onChange={(value) =>
                                        update("backgroundPosition", value)
                                    }
                                />

                            </div>

                        </>

                    )}

                </BlockStack>

            </div>


            {/* =========================================
                THEME
            ========================================= */}
            <div className="appearance-section">

                <SectionTitle>THEME</SectionTitle>

            </div>


            {/* =========================================
                IMAGE PICKER MODAL
            ========================================= */}
            <ImagePickerModal
                open={Boolean(imagePickerTarget)}
                onClose={() => setImagePickerTarget(null)}
                selectedImage={
                    imagePickerTarget === "backgroundImage"
                        ? backgroundImage
                        : formImage
                }
                onUseImage={(image) => {
                    update(imagePickerTarget, image);
                    setImagePickerTarget(null);
                }}
            />

        </div >
    );
}
