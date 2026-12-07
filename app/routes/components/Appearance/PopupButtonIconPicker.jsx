import React from "react";
import { Icon } from "@shopify/polaris";
import * as PolarisIcons from "@shopify/polaris-icons";

const ALL_ICONS = Object.entries(PolarisIcons)
    .filter(([name]) => name.endsWith("Icon"))
    .map(([name, source]) => ({ name, source }));

const ICON_KEYWORDS = [
    "CircleCancel",
    "Smiley",
    "Gift",
    "File",
    "Email",
    "Edit",
    "Chat",
    "Calendar",
    "Megaphone",
    "Bookmark",
    "Bell",
    "Tag",
    "Phone",
    "Color",
    "Send",
    "Image",
    "Cart",
    "Clock",
    "Search",
    "Check",
];

export default function PopupButtonIconPicker({
    value,
    onChange,
}) {
    const icons = ICON_KEYWORDS.map((keyword) =>
        ALL_ICONS.find((icon) =>
            icon.name.toLowerCase().includes(keyword.toLowerCase())
        )
    ).filter(Boolean).slice(0, 20);

    return (
        <div className="popup-button-icon-grid">
            {icons.map((icon) => (
                <button
                    key={icon.name}
                    type="button"
                    title={icon.name.replace(/Icon$/, "")}
                    className={`popup-button-icon-card ${
                        value === icon.name
                            ? "popup-button-icon-card--selected"
                            : ""
                    }`}
                    onClick={() => onChange(icon.name)}
                >
                    <Icon source={icon.source} />
                </button>
            ))}
        </div>
    );
}