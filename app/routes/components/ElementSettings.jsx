// =====================================================================
// ElementSettings.jsx
//
// FLOW OVERVIEW
// ---------------------------------------------------------------------
// ElementSettings is the settings panel shown when an element is
// selected in the form editor. It is built from these parts:
//
//   ElementSettings (controller, default export)
//     |- SelectIcon screen   -> opened for "selectIcon" / "ratingIcon"
//     |- Fixed header        -> back button + title
//     |- Scrollable content
//     |    |- CommonSettings   -> settings shared by all elements
//     |    |    |- HeaderFooterSettings (only for header / footer)
//     |    |    |- Choice options (add, edit, bulk add, drag to sort)
//     |    |         |- SortableOptionRow
//     |    |- GroupComponent   -> settings for the element's group
//     |    |                      (contact, text, choice, number ...)
//     |    |- Options per line -> choice elements only
//     |    |- LayoutSettings   -> column width + custom CSS class
//     |- Fixed footer        -> "Remove element" button
//
// Every change calls onChange({ ...element, [key]: value }) so the
// parent (FormEditor) stays the single source of truth.
//
// FILE ORDER
//   1. Imports
//   2. Constants + small helpers
//   3. SortableOptionRow
//   4. CommonSettings
//   5. LayoutSettings
//   6. ElementSettings (controller)
// =====================================================================


// =====================================================================
// 1. IMPORTS
// =====================================================================

import React, { useState } from "react";

// Shopify Polaris UI components
import {
    BlockStack,
    TextField,
    Checkbox,
    Divider,
    Text,
    Box,
    InlineStack,
    Button,
    Select,
    ButtonGroup,
    Icon,
} from "@shopify/polaris";
import * as PolarisIcons from "@shopify/polaris-icons";

// Drag & drop (used to reorder choice options)
import {
    DndContext,
    PointerSensor,
    closestCenter,
    useSensor,
    useSensors,
} from "@dnd-kit/core";
import {
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
    arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

// Project components
import SelectIcon from "./SelectIcon";

// Settings groups (one component per element group)
import ContactSettings from "./elementsettings/groups/ContactSettings";
import TextSettings from "./elementsettings/groups/TextSettings";
import ChoiceSettings from "./elementsettings/groups/ChoiceSettings";
import NumberSettings from "./elementsettings/groups/NumberSettings";
import DateSettings from "./elementsettings/groups/DateSettings";
import FileSettings from "./elementsettings/groups/FileUploadSettings";
import StaticTextSettings from "./elementsettings/groups/StaticTextSettings";
import RatingStarSettings from "./elementsettings/groups/RatingStarSettings";
import HeaderFooterSettings from "./elementsettings/groups/HeaderFooterSettings";
import ButtonSettings from "./elementsettings/groups/ButtonSettings";

// All the advanced settings live in one file
import {
    ImageChoiceSettings,
    SwitchSettings,
    ColorSettings,
    RatingLevelSettings,
    RangeSliderSettings,
    ProductSettings,
    MatrixSettings,
    FeedbackSettings,
    HiddenSettings,
    RepeaterSettings,
    SignatureSettings,
    CustomHtmlSettings,
    ConsentSettings,
    UrlSettings,
} from "./elementsettings/groups/AdvancedElementSettings";

// Project utilities / data
import { countries } from "../components/elementsettings/utils/countries.js";
import { getElementSettingsType } from "./elementsettings/utils/elementSettingsConfig";


// =====================================================================
// 2. CONSTANTS + SMALL HELPERS
// =====================================================================

// Maps a settings "group type" (from getElementSettingsType)
// to the component that renders that group's settings.
const settingsGroups = {
    contact: ContactSettings,
    text: TextSettings,
    choice: ChoiceSettings,
    button: ButtonSettings,
    number: NumberSettings,
    date: DateSettings,
    file: FileSettings,
    static: StaticTextSettings,
    rating: RatingStarSettings,

    // Advanced element settings
    imageChoice: ImageChoiceSettings,
    switch: SwitchSettings,
    color: ColorSettings,
    ratingLevel: RatingLevelSettings,
    range: RangeSliderSettings,
    product: ProductSettings,
    matrix: MatrixSettings,
    feedback: FeedbackSettings,
    repeater: RepeaterSettings,
    signature: SignatureSettings,
    html: CustomHtmlSettings,
    consent: ConsentSettings,
    url: UrlSettings,
    hidden: HiddenSettings,
};

// Normalizes an element type, e.g. "Date Time" / "date-time" -> "date_time".
const normalizeType = (element) =>
    String(element.type || "")
        .toLowerCase()
        .replace(/[\s-]+/g, "_");

// Header and Footer are shared form parts with their own settings.
const isHeaderFooterType = (type) =>
    ["form_header", "form_footer"].includes(type);


// =====================================================================
// 3. SORTABLE OPTION ROW
// One draggable row for a choice option (label + value + delete).
// =====================================================================

function SortableOptionRow({
    option,
    index,
    updateOptionLabel,
    updateOptionValue,
    deleteOption,
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id: option.id,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        position: "relative",
        zIndex: isDragging ? 10 : "auto",
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`choice-option-row ${isDragging ? "is-dragging" : ""
                }`}
        >
            {/* DRAG HANDLE */}

            <div
                className="choice-option-drag"
                {...attributes}
                {...listeners}
            >
                <Text tone="subdued">
                    ⠿
                </Text>
            </div>

            {/* OPTION LABEL */}

            <TextField
                label={`Option ${index + 1}`}
                labelHidden
                value={option.label || ""}
                suffix="en"
                onChange={(value) =>
                    updateOptionLabel(index, value)
                }
                autoComplete="off"
            />

            {/* OPTION VALUE */}

            <div className="choice-option-value">
                <TextField
                    label={`Option ${index + 1} value`}
                    labelHidden
                    value={option.value ?? option.label ?? ""}
                    onChange={(value) =>
                        updateOptionValue(index, value)
                    }
                    autoComplete="off"
                />
            </div>

            {/* DELETE */}

            <Button
                variant="plain"
                tone="critical"
                icon={PolarisIcons.DeleteIcon}
                accessibilityLabel={`Delete option ${index + 1}`}
                onClick={() => deleteOption(index)}
            />
        </div>
    );
}


// =====================================================================
// 4. COMMON SETTINGS - ALL ELEMENTS
// Label, options, placeholder, default value, description,
// limits, hide label, required and icon settings.
// =====================================================================

function CommonSettings({ element, onChange, onOpenSelectIcon }) {

    // ---------------------------------------------------------------
    // STATE
    // ---------------------------------------------------------------

    const [optionsExpanded, setOptionsExpanded] = useState(true);
    const [bulkAddOpen, setBulkAddOpen] = useState(false);
    const [bulkOptionsText, setBulkOptionsText] = useState("");

    // Sensors for option drag & drop (drag starts after 5px).
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 5,
            },
        })
    );

    // Update a single property of the element.
    const update = (key, value) => {
        onChange({
            ...element,
            [key]: value,
        });
    };

    // ---------------------------------------------------------------
    // HEADER / FOOTER
    // They have their own settings. The parent ElementSettings
    // already provides the wrapper and scrollable area, so no extra
    // wrapper is created here.
    // ---------------------------------------------------------------

    const type = normalizeType(element);

    if (isHeaderFooterType(type)) {
        return (
            <BlockStack gap="400">
                <HeaderFooterSettings
                    element={element}
                    onChange={onChange}
                />
            </BlockStack>
        );
    }

    // ---------------------------------------------------------------
    // ELEMENT TYPE FLAGS
    // ---------------------------------------------------------------

    // CONTACT TYPES
    const isName = ["name", "first_name", "last_name"].includes(type);
    const isEmail = type === "email";
    const isPhone = ["phone", "tel"].includes(type);
    const isPassword = type === "password";
    const isCountry = type === "country";

    const isContactInput =
        isName || isEmail || isPhone || isPassword;

    // CHOICE TYPES
    const isDropdown = ["dropdown", "select"].includes(type);
    const isRadio = ["radio", "radio_group"].includes(type);

    const isCheckbox = [
        "checkbox",
        "checkbox_group",
        "checkboxes",
    ].includes(type);

    const isButton = type === "button";

    const isChoiceInput =
        isDropdown || isRadio || isCheckbox || isButton;

    // STATIC TEXT TYPES
    const isHeading = type === "heading";
    const isParagraph = type === "paragraph";
    const isDivider = type === "divider";

    const isStaticText = [
        "heading",
        "paragraph",
        "divider",
    ].includes(type);

    // URL
    const isUrl = type === "url";

    //is consent
    const isConsent = type === "consent";
    // STAR RATING
    const isStarRating = [
        "rating",
        "rating_star",
        "star_rating",
    ].includes(type);

    // NUMBER
    const isNumber = type === "number";
    const isQuantity = type === "quantity";
    //TEXT
    const isText = type === "text";
    const isColor = type === "color_picker";

    // DATE AND TIME
    const isDateTime = [
        "date",
        "date_time",
        "datetime",
        "time",
    ].includes(type);

    // ---------------------------------------------------------------
    // CONDITIONAL SETTINGS (which controls to show)
    // ---------------------------------------------------------------

    const showDefaultValue =
        isName || isEmail || isPhone || isCountry ||
        (isChoiceInput && !isDropdown && !isButton && !isRadio);

    const showKeepLabelPosition =
        isName || isEmail || isPhone || isPassword ||
        isChoiceInput || isCountry || isStarRating;

    const showCharacterLimit = isContactInput;

    const showSelectIcon =
        isContactInput || isDropdown || isCountry || isUrl || isNumber || isText || isColor || isDateTime;

    const showRequiredNote =
        isContactInput || isChoiceInput || isStarRating;

    const showOtherOption = isRadio || isCheckbox;
    const showLimitSelections = isCheckbox;

    const isSwitch = type === "switch";
    const isRangeSlider = type === "range_slider";
    const isHtml = type === "html";

    const hideRequiredSettings = isSwitch || isRangeSlider || isHtml || isConsent;

    // ---------------------------------------------------------------
    // CHOICE OPTIONS DATA
    // Options may be plain strings or objects. Normalize them all to
    // { id, label, value } objects.
    // ---------------------------------------------------------------

    const options = (Array.isArray(element.options) ? element.options : [])
        .map((option, index) => ({
            ...(
                typeof option === "string"
                    ? { label: option, value: option }
                    : option
            ),
            id: option?.id || `option-${element.id || type}-${index}`,
        }));

    // ---------------------------------------------------------------
    // CHOICE OPTION ACTIONS
    // ---------------------------------------------------------------

    // ADD OPTION
    const addOption = () => {
        const newIndex = options.length + 1;

        const newOption = {
            id: `option-${Date.now()}`,
            label: `Option ${newIndex}`,
            value: `option_${newIndex}`,
        };

        update("options", [...options, newOption]);
    };

    // UPDATE OPTION LABEL
    const updateOptionLabel = (index, value) => {
        const updatedOptions = options.map((option, i) =>
            i === index
                ? {
                    ...option,
                    label: value,
                }
                : option
        );

        update("options", updatedOptions);
    };

    // UPDATE OPTION VALUE
    const updateOptionValue = (index, value) => {
        const updatedOptions = options.map((option, i) =>
            i === index
                ? {
                    ...option,
                    value: value,
                }
                : option
        );

        update("options", updatedOptions);
    };

    // DELETE OPTION
    const deleteOption = (index) => {
        const updatedOptions = options.filter(
            (_, i) => i !== index
        );

        update("options", updatedOptions);
    };

    // REORDER OPTIONS (drag & drop)
    const handleOptionDragEnd = (event) => {
        const { active, over } = event;

        if (!over || active.id === over.id) return;

        const oldIndex = options.findIndex(
            (option) => option.id === active.id
        );

        const newIndex = options.findIndex(
            (option) => option.id === over.id
        );

        if (oldIndex === -1 || newIndex === -1) return;

        const reorderedOptions = arrayMove(
            options,
            oldIndex,
            newIndex
        );

        update("options", reorderedOptions);
    };

    // BULK ADD OPTIONS (one option per line)
    const bulkAddOptions = () => {
        const newOptions = bulkOptionsText
            .split("\n")
            .map((label) => label.trim())
            .filter(Boolean)
            .map((label, index) => ({
                id: `option-${Date.now()}-${index}`,
                label,
                value: label,
            }));

        if (newOptions.length > 0) {
            update("options", [...options, ...newOptions]);
        }

        setBulkOptionsText("");
        setBulkAddOpen(false);
    };

    // ---------------------------------------------------------------
    // CHOICE SETTINGS UI
    // Options list, "Other" option and selection limits.
    // ---------------------------------------------------------------

    const renderChoiceSettings = () => {
        if (!isChoiceInput) return null;

        return (
            <BlockStack gap="300">

                {/* =========================================
                OPTIONS SECTION
            ========================================= */}

                <div
                    className={
                        optionsExpanded
                            ? "choice-options--expanded"
                            : "choice-options--collapsed"
                    }
                >
                    <Box
                        borderColor="border"
                        borderWidth="025"
                        borderRadius="200"
                        padding="200"
                    >
                        <BlockStack gap="300">

                            {/* OPTIONS HEADER + EXPAND BUTTON */}

                            <InlineStack
                                align="space-between"
                                blockAlign="center"
                            >
                                <Text variant="bodyMd">
                                    Options
                                </Text>

                                <Button
                                    variant="plain"
                                    onClick={() =>
                                        setOptionsExpanded(!optionsExpanded)
                                    }
                                >
                                    {optionsExpanded ? "Collapse" : "Expand"}
                                </Button>
                            </InlineStack>

                            {/* OPTIONS CONTENT - ALWAYS VISIBLE */}

                            <BlockStack gap="200">

                                {/* COLUMN HEADINGS - EXPANDED ONLY */}

                                {optionsExpanded && (
                                    <div className="choice-option-row choice-option-heading">

                                        {/* Drag handle spacing */}
                                        <div />

                                        {/* Label heading */}
                                        <Text variant="bodySm">
                                            Option Label
                                        </Text>

                                        {/* Value heading */}
                                        <Text variant="bodySm">
                                            Option Value
                                        </Text>

                                        {/* Delete button spacing */}
                                        <div />

                                    </div>
                                )}

                                {/* =====================================
                                OPTIONS LIST
                                DRAG AND DROP ENABLED
                            ===================================== */}

                                <DndContext
                                    sensors={sensors}
                                    collisionDetection={closestCenter}
                                    onDragEnd={handleOptionDragEnd}
                                >
                                    <SortableContext
                                        items={options.map(
                                            (option) => option.id
                                        )}
                                        strategy={verticalListSortingStrategy}
                                    >
                                        {options.map((option, index) => (
                                            <SortableOptionRow
                                                key={option.id}
                                                option={option}
                                                index={index}
                                                updateOptionLabel={updateOptionLabel}
                                                updateOptionValue={updateOptionValue}
                                                deleteOption={deleteOption}
                                            />
                                        ))}
                                    </SortableContext>
                                </DndContext>

                                {/* =====================================
                                ADD OPTION BUTTONS
                            ===================================== */}

                                <InlineStack gap="200">

                                    <Button
                                        size="slim"
                                        onClick={addOption}
                                    >
                                        Add Option
                                    </Button>

                                    <Button
                                        size="slim"
                                        onClick={() =>
                                            setBulkAddOpen(!bulkAddOpen)
                                        }
                                    >
                                        Bulk add Option
                                    </Button>

                                </InlineStack>

                                {/* =====================================
                                BULK ADD OPTIONS
                            ===================================== */}

                                {bulkAddOpen && (
                                    <BlockStack gap="200">

                                        <TextField
                                            label="Add multiple options"
                                            value={bulkOptionsText}
                                            onChange={setBulkOptionsText}
                                            multiline={4}
                                            placeholder={
                                                "Option 1\nOption 2\nOption 3"
                                            }
                                            autoComplete="off"
                                        />

                                        <InlineStack align="end">
                                            <Button
                                                variant="primary"
                                                disabled={
                                                    !bulkOptionsText.trim()
                                                }
                                                onClick={bulkAddOptions}
                                            >
                                                Add options
                                            </Button>
                                        </InlineStack>

                                    </BlockStack>
                                )}

                            </BlockStack>

                        </BlockStack>
                    </Box>
                </div>

                {/* =========================================
                OTHER OPTION SETTINGS
            ========================================= */}

                {showOtherOption && (
                    <BlockStack gap="200">

                        <Checkbox
                            label="Other option"
                            checked={Boolean(element.otherOption)}
                            onChange={(value) =>
                                update("otherOption", value)
                            }
                        />

                        {element.otherOption && (
                            <BlockStack gap="200">

                                <TextField
                                    label="Other label"
                                    value={element.otherLabel || ""}
                                    onChange={(value) =>
                                        update("otherLabel", value)
                                    }
                                    autoComplete="off"
                                />

                                <TextField
                                    label="Other placeholder"
                                    value={element.otherPlaceholder || ""}
                                    onChange={(value) =>
                                        update("otherPlaceholder", value)
                                    }
                                    autoComplete="off"
                                />

                            </BlockStack>
                        )}

                    </BlockStack>
                )}


                {/* =========================================
    LIMIT SELECTIONS SETTINGS
========================================= */}

                {showLimitSelections && (
                    <BlockStack gap="200">

                        <Checkbox
                            label="Limit selections"
                            checked={Boolean(element.limitSelections)}
                            onChange={(value) =>
                                onChange({
                                    ...element,
                                    limitSelections: value,
                                    ...(value
                                        ? {
                                            minSelections: 0,
                                            maxSelections: options.length,
                                        }
                                        : {}),
                                })
                            }
                        />

                        {element.limitSelections && (
                            <InlineStack gap="300" wrap={false}>
                                {/* MIN SELECTIONS */}
                                <Box width="50%">
                                    <TextField
                                        label="Min selections"
                                        type="number"
                                        placeholder={`0–${options.length}`}
                                        value={
                                            element.minSelections === undefined ||
                                                element.minSelections === null
                                                ? ""
                                                : String(element.minSelections)
                                        }
                                        onChange={(value) => {
                                            onChange({
                                                ...element,
                                                minSelections:
                                                    value === ""
                                                        ? undefined
                                                        : Math.max(
                                                            0,
                                                            Math.min(Number(value), options.length)
                                                        ),
                                            });
                                        }}
                                        autoComplete="off"
                                        min={0}
                                        max={options.length}
                                        condensed
                                    />
                                </Box>

                                {/* MAX SELECTIONS */}
                                <Box width="50%">
                                    <TextField
                                        label="Max selections"
                                        type="number"
                                        placeholder={`0–${options.length}`}
                                        value={
                                            element.maxSelections === undefined ||
                                                element.maxSelections === null
                                                ? ""
                                                : String(element.maxSelections)
                                        }
                                        onChange={(value) => {
                                            onChange({
                                                ...element,
                                                maxSelections:
                                                    value === ""
                                                        ? undefined
                                                        : Math.max(
                                                            0,
                                                            Math.min(Number(value), options.length)
                                                        ),
                                            });
                                        }}
                                        autoComplete="off"
                                        min={0}
                                        max={options.length}
                                        condensed
                                    />
                                </Box>
                            </InlineStack>
                        )}

                    </BlockStack>
                )}


            </BlockStack>
        );
    };

    // ---------------------------------------------------------------
    // COMMON SETTINGS UI
    // ---------------------------------------------------------------

    return (
        <BlockStack gap="300">

            {/* LABEL */}

            {!isParagraph && !isDivider && !isHeading && !isConsent && (
                <TextField
                    label="Label"
                    value={element.label || ""}
                    onChange={(value) => update("label", value.slice(0, 15))}
                    autoComplete="off"
                    maxLength={15}
                />
            )}

            {/* CHOICE OPTIONS */}

            {renderChoiceSettings()}

            {/* PLACEHOLDER */}

            {!isQuantity && (
                isContactInput ||
                isCountry ||
                isDropdown ||
                isDateTime
            ) && (
                    <TextField
                        label="Placeholder"
                        value={element.placeholder || ""}
                        onChange={(value) => update("placeholder", value)}
                        autoComplete="off"
                    />
                )}

            {/* DEFAULT VALUE */}

            {!isQuantity && showDefaultValue && (
                isCountry ? (
                    <Select
                        label="Default value"
                        placeholder="Select default country"
                        options={countries.map((country) => ({
                            label: country.label,
                            value: country.value,
                        }))}
                        value={element.defaultValue || ""}
                        onChange={(value) => update("defaultValue", value)}
                    />
                ) : (
                    <TextField
                        label="Enter default value"
                        value={element.defaultValue || ""}
                        onChange={(value) => update("defaultValue", value)}
                        multiline={isChoiceInput ? 4 : false}
                        autoComplete="off"
                    />
                )
            )}

            {/* DESCRIPTION / CAPTION */}

            {(!isStaticText || isHeading) && (
                <TextField
                    label={isHeading ? "Caption" : "Description"}
                    value={element.description || ""}
                    onChange={(value) => update("description", value)}
                    autoComplete="off"
                />
            )}

            {/* INPUT-SPECIFIC SETTINGS */}

            {!isStaticText && (
                <>
                    {/* CHARACTER LIMIT */}

                    {showCharacterLimit && (
                        <BlockStack gap="200">
                            <Checkbox
                                label="Limit characters"
                                checked={element.limitCharacters || false}
                                onChange={(value) =>
                                    update("limitCharacters", value)
                                }
                            />

                            {element.limitCharacters && (
                                <div className="character-limit-settings">
                                    <div className="character-limit-settings__fields">
                                        <TextField
                                            label="Min characters"
                                            type="number"
                                            value={String(element.minCharacters ?? "")}
                                            onChange={(value) =>
                                                update("minCharacters", value)
                                            }
                                            autoComplete="off"
                                        />

                                        <TextField
                                            label="Max characters"
                                            type="number"
                                            value={String(element.maxCharacters ?? "")}
                                            onChange={(value) =>
                                                update("maxCharacters", value)
                                            }
                                            autoComplete="off"
                                        />
                                    </div>

                                    <Text as="p" tone="subdued">
                                        Note: If you don't want to set a maximum
                                        number of characters, leave this field
                                        blank instead of setting it to 0.
                                    </Text>
                                </div>
                            )}
                        </BlockStack>
                    )}

                    {/* HIDE LABEL */}

                    {!hideRequiredSettings && (
                        <Checkbox
                            label="Hide label"
                            checked={element.hideLabel || false}
                            onChange={(value) =>
                                update("hideLabel", value)
                            }
                        />
                    )}

                    {showKeepLabelPosition && element.hideLabel && (
                        <Checkbox
                            label="Keep position of label"
                            checked={element.keepLabelPosition || false}
                            onChange={(value) =>
                                update("keepLabelPosition", value)
                            }
                        />
                    )}

                    {/* REQUIRED */}
                    {!hideRequiredSettings && (
                        <>
                            {/* REQUIRED */}
                            <Checkbox
                                label="Required"
                                checked={element.required || false}
                                onChange={(value) =>
                                    update("required", value)
                                }
                            />

                            {element.required && (
                                <TextField
                                    label="Required error message"
                                    value={
                                        element.requiredMessage ||
                                        `${element.label || "This field"} is required`
                                    }
                                    onChange={(value) => update("requiredMessage", value)}
                                    autoComplete="off"
                                    helpText="Customize the message shown when this required field is empty."
                                />
                            )}

                            {showRequiredNote && element.required && (
                                <Checkbox
                                    label="Show required note if hide label?"
                                    checked={element.showRequiredNote || false}
                                    onChange={(value) =>
                                        update("showRequiredNote", value)
                                    }
                                />
                            )}
                        </>
                    )}

                    {/* SELECT ICON */}

                    {showSelectIcon && (
                        <BlockStack gap="200">

                            <InlineStack
                                align="space-between"
                                blockAlign="center"
                            >
                                <Text as="p" variant="bodyMd">
                                    Select icon
                                </Text>

                                {element.selectIcon && PolarisIcons[element.selectIcon] && (
                                    <ButtonGroup gap="tight">
                                        <Button
                                            variant="plain"
                                            icon={PolarisIcons.RefreshIcon}
                                            onClick={onOpenSelectIcon}
                                        >
                                            Change
                                        </Button>

                                        <Button
                                            variant="plain"
                                            tone="critical"
                                            icon={PolarisIcons.DeleteIcon}
                                            onClick={() =>
                                                update("selectIcon", "")
                                            }
                                        >
                                            Remove
                                        </Button>
                                    </ButtonGroup>
                                )}
                            </InlineStack>

                            {/* SELECTED ICON PREVIEW */}

                            <div className="select-icon-wrapper">
                                {(element.ratingIcon || element.selectIcon) &&
                                    PolarisIcons[element.ratingIcon || element.selectIcon] ? (
                                    <Icon
                                        source={
                                            PolarisIcons[element.ratingIcon || element.selectIcon]
                                        }
                                    />
                                ) : (
                                    <Button onClick={onOpenSelectIcon}>
                                        Select icon
                                    </Button>
                                )}
                            </div>

                        </BlockStack>
                    )}
                </>
            )}

        </BlockStack>
    );
}


// =====================================================================
// 5. LAYOUT SETTINGS
// Always shown at the bottom, except for header and footer.
// =====================================================================

function LayoutSettings({ element, onChange }) {

    // Update a single property of the element.
    const update = (key, value) => {
        onChange({
            ...element,
            [key]: value,
        });
    };

    const isDivider = normalizeType(element) === "divider";

    return (
        <BlockStack gap="400">

            {/* COLUMN WIDTH */}

            {!isDivider && (
                <BlockStack gap="200">
                    <Text as="p" variant="bodyMd">
                        Column width
                    </Text>

                    <div className="column-width-selector">
                        {["33", "50", "100"].map((width) => {
                            const selected =
                                String(element.columnWidth || "100") === width;

                            return (
                                <button
                                    key={width}
                                    type="button"
                                    className={`column-width-selector__option ${selected ? "is-selected" : ""
                                        }`}
                                    onClick={() => update("columnWidth", width)}
                                >
                                    {width}%
                                </button>
                            );
                        })}
                    </div>
                </BlockStack>
            )}

            {/* CUSTOM CSS CLASS */}

            <TextField
                label="Custom CSS class"
                value={element.customClass || ""}
                onChange={(value) => update("customClass", value)}
                autoComplete="off"
            />

        </BlockStack>
    );
}


// =====================================================================
// 6. ELEMENT SETTINGS CONTROLLER (default export)
// Decides what to show:
//   - Icon picker screen (selectIcon / ratingIcon), or
//   - The main settings panel.
// =====================================================================

export default function ElementSettings({
    element,
    onChange,
    onClose,
    onDelete,
    products,
    productsLoading,
    hasMoreProducts = false,
    productsLoadingMore = false,
    onLoadMoreProducts,
    pages = [],
}) {

    // Which screen is open: "main", "selectIcon" or "ratingIcon".
    const [activeSection, setActiveSection] = useState("main");

    if (!element) return null;

    // ---------------------------------------------------------------
    // DERIVED VALUES
    // ---------------------------------------------------------------

    // Group the element belongs to (contact, text, choice ...).
    const groupType = getElementSettingsType(element.type);

    const type = normalizeType(element);

    const isHeaderFooter = isHeaderFooterType(type);

    // Show "Number of options per line" for these choice types only.
    const showOptionsPerLine =
        groupType === "choice" &&
        [
            "radio",
            "radio_group",
            "radio_button",
            "checkbox_group",
            "checkboxes",
            "select"
        ].includes(type);

    // Settings component for this element's group.
    const GroupComponent = settingsGroups[groupType];
    console.log("ELEMENT SETTINGS DEBUG:", {
        elementType: element.type,
        groupType,
        hasGroupComponent: Boolean(GroupComponent),
        isConsent: element.type === "consent",
    });

    // ---------------------------------------------------------------
    // ICON PICKER SCREEN
    // "selectIcon" saves to element.selectIcon,
    // "ratingIcon" saves to element.ratingIcon.
    // ---------------------------------------------------------------

    if (activeSection === "selectIcon" || activeSection === "ratingIcon") {
        return (
            <div className="element-settings">
                <SelectIcon
                    value={element[activeSection] || ""}
                    onChange={(value) =>
                        onChange({
                            ...element,
                            [activeSection]: value,
                        })
                    }
                    onBack={() => setActiveSection("main")}
                />
            </div>
        );
    }

    // ---------------------------------------------------------------
    // MAIN SETTINGS PANEL
    // ---------------------------------------------------------------

    return (
        <div className="element-settings">

            {/* FIXED HEADER */}

            <div className="element-settings__header">
                <Box paddingBlock="300">
                    <InlineStack
                        align="start"
                        blockAlign="center"
                        gap="200"
                    >
                        <Button
                            icon={PolarisIcons.ChevronLeftIcon}
                            variant="plain"
                            onClick={onClose}
                            accessibilityLabel="Back to elements"
                        />

                        <Text variant="headingMd" as="h2">
                            {isHeaderFooter
                                ? type === "form_header"
                                    ? "Header settings"
                                    : "Footer settings"
                                : element.label || element.type}
                        </Text>
                    </InlineStack>
                </Box>

                <Divider />
            </div>

            {/* SCROLLABLE CONTENT */}

            <div className="element-settings__content">
                <BlockStack gap="400">

                    {/* Settings shared by all elements */}
                    <CommonSettings
                        element={element}
                        onChange={onChange}
                        onOpenSelectIcon={() =>
                            setActiveSection("selectIcon")
                        }
                    />

                    {/* Settings for this element's group */}
                    {!isHeaderFooter && GroupComponent && (
                        <GroupComponent
                            pages={pages}
                            element={element}
                            onChange={onChange}
                            products={products}
                            productsLoading={productsLoading}
                            hasMoreProducts={hasMoreProducts}
                            productsLoadingMore={productsLoadingMore}
                            onLoadMoreProducts={onLoadMoreProducts}
                            onOpenRatingIcon={() =>
                                setActiveSection("ratingIcon")
                            }
                        />

                    )}

                    {/* Number of options per line (choice elements) */}
                    {!isHeaderFooter && showOptionsPerLine && (
                        <BlockStack gap="200">
                            <Text variant="bodyMd">
                                Number of options per line
                            </Text>

                            <div className="column-width-selector">
                                {[5, 4, 3, 2, 1].map((number) => (
                                    <div
                                        key={number}
                                        className={`chooseItem ${Number(element.optionsPerLine || 1) === number
                                            ? "active"
                                            : ""
                                            }`}
                                        onClick={() =>
                                            onChange({
                                                ...element,
                                                optionsPerLine: number,
                                            })
                                        }
                                    >
                                        {number}
                                    </div>
                                ))}
                            </div>
                        </BlockStack>
                    )}

                    {/* Column width + custom CSS class */}
                    {!isHeaderFooter && (
                        <LayoutSettings
                            element={element}
                            onChange={onChange}
                        />
                    )}

                </BlockStack>
            </div>

            {/* FIXED BOTTOM REMOVE BUTTON */}

            {!isHeaderFooter && (
                <div className="element-settings__footer">
                    <Button
                        variant="plain"
                        tone="critical"
                        icon={PolarisIcons.DeleteIcon}
                        onClick={onDelete}
                        className="remove-element-btn"
                        accessibilityLabel="Remove element"
                    >
                        Remove element
                    </Button>
                </div>
            )}

        </div>
    );
}