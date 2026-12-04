
import React, { useRef, useState, useEffect } from "react";
import ColorSchemePicker from "./ColorSchemePicker.jsx";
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
import "./AppearancePanel.css";
export default function AppearancePanel({ formSettings, onChange }) {
    const fileInputRef = useRef(null);
    // color modal open 
    const [isColorSchemeOpen, setIsColorSchemeOpen] = useState(false);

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
        colorScheme = "default",
        fieldStyle = "material-filled",
        customColorSchemes = {},
        textSize = "medium",
        imagePosition = "none",
        backgroundImage = "",
    } = formSettings || {};

    const update = (key, value) => {
        onChange(key, value);
    };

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

    const handleImageChange = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const reader = new FileReader();

        reader.onload = () => {
            update("backgroundImage", reader.result);
        };

        reader.readAsDataURL(file);
        event.target.value = "";
    };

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

                            <Checkbox
                                label=""
                                labelHidden
                                checked={cardStyle}
                                onChange={(value) => update("cardStyle", value)}
                            />
                        </InlineStack>

                        <Text variant="bodySm" tone="subdued">
                            Adds a border and shadow around the form.
                        </Text>
                    </BlockStack>

                    {/* FORM WIDTH */}
                    <div className="appearance-width-row">
                        <div className="appearance-width-label">
                            <Text as="span" variant="bodySm">
                                Form width
                            </Text>
                        </div>

                        <div className="appearance-width-slider">
                            <RangeSlider
                                label="Form width"
                                labelHidden
                                min={300}
                                max={1500}
                                step={10}
                                value={formWidth}
                                onChange={(value) => update("formWidth", value)}
                            />
                        </div>

                        <div className="appearance-width-value">
                            <Text variant="bodySm" fontWeight="semibold">
                                {formWidth}px
                            </Text>
                        </div>

                        <div className="appearance-width-input">
                            <div className="appearance-width-input__box">
                                <TextField
                                    label="Form width"
                                    labelHidden
                                    type="number"
                                    value={String(formWidth)}
                                    onChange={(value) => {
                                        if (value === "") return;
                                        const number = Number(value);
                                        if (Number.isFinite(number)) update("formWidth", number);
                                    }}
                                    autoComplete="off"
                                />
                                <span className="appearance-width-input__unit">px</span>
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

                        <div className="appearance-select">
                            <Select
                                label="Field style"
                                labelHidden
                                options={[
                                    { label: "Material filled", value: "material-filled" },
                                    { label: "Outlined", value: "outlined" },
                                    { label: "Standard", value: "standard" },
                                ]}
                                value={fieldStyle}
                                onChange={(value) => update("fieldStyle", value)}
                            />
                        </div>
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

                        <div className="appearance-select">
                            <Select
                                label="Font"
                                labelHidden
                                disabled
                                options={[
                                    { label: "Almarai", value: "Almarai" },
                                ]}
                                value="Almarai"
                                onChange={() => { }}
                            />
                        </div>
                    </div>

                    <div className="appearance-font-description">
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
                            onChange={(value) => update("textSize", value)}
                        />
                    </div>
                </BlockStack>
            </div>

            {/* IMAGE */}
            <div className="appearance-section">
                <BlockStack gap="400">
                    <SectionTitle>IMAGE</SectionTitle>

                    <div className="appearance-row">
                        <Text as="span" variant="bodySm">
                            Image position
                        </Text>

                        <SegmentedControl
                            options={[
                                { label: "None", value: "none" },
                                { label: "Left", value: "left" },
                                { label: "Top", value: "top" },
                                { label: "Right", value: "right" },
                            ]}
                            value={imagePosition}
                            onChange={(value) => update("imagePosition", value)}
                        />
                    </div>
                </BlockStack>
            </div>

            {/* BACKGROUND */}
            <div className="appearance-section">
                <BlockStack gap="300">
                    <SectionTitle>BACKGROUND</SectionTitle>

                    <div className="appearance-row">
                        <Text as="span" variant="bodySm">
                            Background image
                        </Text>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={handleImageChange}
                        />

                        <Button
                            size="slim"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {backgroundImage ? "Change image" : "Select image"}
                        </Button>
                    </div>

                    <div className="appearance-background-description">
                        <Text variant="bodySm" tone="subdued">
                            Shown behind the form.
                        </Text>
                    </div>

                    {backgroundImage && (
                        <div className="appearance-image-preview">
                            <img src={backgroundImage} alt="Background preview" />

                            <Button
                                variant="plain"
                                tone="critical"
                                onClick={() => update("backgroundImage", "")}
                            >
                                Remove image
                            </Button>
                        </div>
                    )}
                </BlockStack>
            </div>

            {/* THEME */}
            <div className="appearance-section">
                <SectionTitle>THEME</SectionTitle>
            </div>
        </div>
    );
}
