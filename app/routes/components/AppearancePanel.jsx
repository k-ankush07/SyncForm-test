
import React, { useRef, useState, useEffect } from "react";
import ColorSchemePicker from "./ColorSchemePicker.jsx";
import FieldStylePicker from "./FieldStylePicker/Fieldstylepicker.jsx";
import ImagePickerModal from "./Appearance/ImagePickerModal.jsx";
import {
    BlockStack,
    InlineStack,
    Text,
    Button,
    ButtonGroup,
    Checkbox,
    RangeSlider,
    TextField,
    Select,
} from "@shopify/polaris";
import { Icon } from "@shopify/polaris";
import { ImageIcon } from "@shopify/polaris-icons";
import "./AppearancePanel.css";
export default function AppearancePanel({ formSettings, onChange }) {
    const fileInputRef = useRef(null);
    // color modal open 
    const [isColorSchemeOpen, setIsColorSchemeOpen] = useState(false);
    // form image
    const [isImagePickerOpen, setIsImagePickerOpen] = useState(false);
    //background image 
    const [isBackgroundImagePickerOpen, setIsBackgroundImagePickerOpen] =
        useState(false);
    const [imagePickerTarget, setImagePickerTarget] = useState(null);

    const colorSchemeRef = useRef(null);

    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (
                colorSchemeRef.current &&
                !colorSchemeRef.current.contains(event.target)
            ) {
                setIsColorSchemeOpen(false);
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
        };
    }, []);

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
    } = formSettings || {};

    const update = (key, value) => {
        onChange(key, value);
    };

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

    useEffect(() => {
        const fontFamilies = GOOGLE_FONTS
            .map((font) => `family=${font.replace(/ /g, "+")}:wght@400;500;600;700`)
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

    const SectionTitle = ({ children }) => (
        <Text variant="headingXs" as="h3" tone="subdued">
            {children}
        </Text>
    );

    return (
        <div className="appearance-panel">
            <div className="appearance-panel-header">
                <Text variant="headingMd" as="h2">
                    Appearance
                </Text>
            </div>

            {/* DISPLAY */}
            <div className="appearance-section">
                <BlockStack gap="400">
                    <SectionTitle>DISPLAY</SectionTitle>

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
                            onChange={(value) => update("formLayout", value)}
                        />
                    </div>

                    <BlockStack gap="100">
                        <InlineStack align="space-between" blockAlign="center">
                            <Text as="span" variant="bodySm">
                                Card style
                            </Text>

                            <label className="appearance-toggle">
                                <input
                                    type="checkbox"
                                    checked={cardStyle}
                                    onChange={(event) => update("cardStyle", event.target.checked)}
                                />
                                <span className="appearance-toggle__slider" />
                            </label>
                        </InlineStack>

                        <Text variant="bodySm" tone="subdued">
                            Adds a border and shadow around the form.
                        </Text>
                    </BlockStack>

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
                                    update("formWidth", Number(event.target.value))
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

            {/* COLORS */}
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
                            onChange={(value) => update("colorScheme", value)}
                            onCustomColorsChange={(schemeName, colors) => {
                                const updatedSchemes = { ...customColorSchemes };

                                if (colors === null) {
                                    delete updatedSchemes[schemeName];
                                } else {
                                    updatedSchemes[schemeName] = colors;
                                }

                                update("customColorSchemes", updatedSchemes);
                            }}
                        />
                    </div>
                </BlockStack>
            </div>

            {/* FIELDS */}
            <div className="appearance-section">
                <BlockStack gap="400">
                    <SectionTitle>FIELDS</SectionTitle>

                    <div className="appearance-row">
                        <Text as="span" variant="bodySm">
                            Field style
                        </Text>

                        <FieldStylePicker
                            value={fieldStyle}
                            onChange={(value) => update("fieldStyle", value)}
                            formSettings={formSettings}
                        />
                    </div>
                </BlockStack>
            </div>

            {/* TYPOGRAPHY */}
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
                                onChange={(value) => update("fontFamily", value)}
                            />
                        </div>
                    </div>

                    {/* <div className="appearance-font-description">
                        <Text variant="bodySm" tone="subdued">
                            Custom fonts load extra files and can slow down your store.
                        </Text>

                        <Text variant="bodySm">
                            This feature is available in our
                            <br />
                            <Text as="span" tone="info" fontWeight="semibold">
                                PREMIUM
                            </Text>{" "}
                            plan
                        </Text>
                    </div> */}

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
                            onChange={(value) => update("textSize", value)}
                        />
                    </div>
                </BlockStack>
            </div>


            {/* IMAGE */}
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
                            onChange={(value) => update("imagePosition", value)}
                        />
                    </div>

                    {/* SHOW IMAGE PICKER ONLY WHEN POSITION IS NOT NONE */}
                    {imagePosition !== "none" && (
                        <>
                            <div className="appearance-row">
                                <Text as="span" variant="bodySm">
                                    Form image
                                </Text>

                                <button
                                    type="button"
                                    className="field-image-picker__trigger"
                                    onClick={() => setImagePickerTarget("formImage")}
                                >
                                    <span className="field-image-picker__icon">
                                        <Icon source={ImageIcon} />
                                    </span>

                                    <span>
                                        {formImage ? "Change image" : "Select image"}
                                    </span>
                                </button>
                            </div>

                            {formImage && (
                                <div className="appearance-image-preview">
                                    <img
                                        src={formImage.url}
                                        alt={formImage.alt || formImage.filename || "Form image"}
                                    />

                                    <Button
                                        variant="plain"
                                        tone="critical"
                                        onClick={() => update("formImage", null)}
                                    >
                                        Remove image
                                    </Button>
                                </div>
                            )}
                        </>
                    )}

                    {/* IMAGE WIDTH */}
                    {imagePosition !== "none" && imagePosition !== "top" && (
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
                                        update("imageWidth", Number(event.target.value))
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
                                                    Math.min(80, Math.max(10, number))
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


            {/* BACKGROUND IMAGE */}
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
                            onClick={() => setImagePickerTarget("backgroundImage")}
                        >
                            <span className="field-image-picker__icon">
                                <Icon source={ImageIcon} />
                            </span>

                            <span>
                                {backgroundImage ? "Change image" : "Select image"}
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
                                    onClick={() => update("backgroundImage", null)}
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


            {/* THEME */}
            <div className="appearance-section">
                <SectionTitle>THEME</SectionTitle>
            </div>
            {/* //MOdal */}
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
        </div>
    );
}
