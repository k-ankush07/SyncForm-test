
import React, { useEffect, useMemo, useRef, useState } from "react";
import { SearchIcon } from "@shopify/polaris-icons";
import { Icon, Text } from "@shopify/polaris";
import { ELEMENT_TYPES } from "../../utils/elementsConfig.js";
import "../../ElementPickerPopover.css"

const CATEGORY_COLUMNS = [
    ["Contact info", "Text", "Color"],
    ["Selects", "Number"],
    ["Input", "Ratings"],
    ["Static text", "File upload"],
];

const LIVE_PREVIEW_WIDTH = 400;
const SIDEBAR_WIDTH = 920;

export default function ElementPickerPopover({
    open,
    position = { top: 0, left: 0 },
    onClose,
    onSelect,
    columnsCount = 4,
}) {
    const popoverRef = useRef(null);

    const [search, setSearch] = useState("");
    const [popoverPosition, setPopoverPosition] = useState({
        top: 20,
        left: 20,
    });

    const isLivePreview = columnsCount === 2;

    // Filter elements according to the search input.
    const filteredElements = useMemo(() => {
        const query = search.trim().toLowerCase();

        if (!query) return ELEMENT_TYPES;

        return ELEMENT_TYPES.filter(
            (item) =>
                item.label.toLowerCase().includes(query) ||
                item.category.toLowerCase().includes(query) ||
                item.type.toLowerCase().includes(query)
        );
    }, [search]);

    // Build the element columns.
    const columns = useMemo(() => {
        const groups = CATEGORY_COLUMNS.map((categories) =>
            categories
                .map((category) => ({
                    category,
                    items: filteredElements.filter(
                        (item) => item.category === category
                    ),
                }))
                .filter((group) => group.items.length > 0)
        );

        if (columnsCount === 2) {
            return [
                [...groups[0], ...groups[2]],
                [...groups[1], ...groups[3]],
            ];
        }

        return groups;
    }, [filteredElements, columnsCount]);

    // Position the popover using its actual rendered dimensions.
    useEffect(() => {
        if (!open) return;

        let animationFrame;

        const updatePosition = () => {
            const popover = popoverRef.current;

            if (!popover) return;

            const rect = popover.getBoundingClientRect();

            const width = rect.width;
            const height = rect.height;

            const maxLeft = Math.max(8, window.innerWidth - width - 8);
            const maxTop = Math.max(8, window.innerHeight - height - 8);

            const left = Math.min(
                Math.max(Number(position?.left) || 8, 8),
                maxLeft
            );

            const top = Math.min(
                Math.max(Number(position?.top) || 8, 8),
                maxTop
            );

            setPopoverPosition((previous) => {
                if (previous.left === left && previous.top === top) {
                    return previous;
                }

                return { top, left };
            });
        };

        // Wait until the compact width has been applied and measured.
        animationFrame = requestAnimationFrame(updatePosition);

        window.addEventListener("resize", updatePosition);
        window.addEventListener("scroll", updatePosition, true);

        return () => {
            cancelAnimationFrame(animationFrame);
            window.removeEventListener("resize", updatePosition);
            window.removeEventListener("scroll", updatePosition, true);
        };
    }, [open, position, columnsCount, search]);

    // Close with Escape.
    useEffect(() => {
        if (!open) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                onClose?.();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open, onClose]);

    // Reset search whenever the popover closes.
    useEffect(() => {
        if (!open) {
            setSearch("");
        }
    }, [open]);

    if (!open) return null;

    const handleSelect = (item) => {
        onSelect?.(item);
        onClose?.();
    };

    return (
        <div
            className="element-picker-backdrop"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose?.();
                }
            }}
        >
            <div
                ref={popoverRef}
                className={`element-picker-popover element-picker-enter ${
                    isLivePreview
                        ? "element-picker-popover--live-preview"
                        : ""
                }`}
                style={{
                    top: `${popoverPosition.top}px`,
                    left: `${popoverPosition.left}px`,
                    width: isLivePreview
                        ? `min(${LIVE_PREVIEW_WIDTH}px, calc(100vw - 16px))`
                        : `min(${SIDEBAR_WIDTH}px, calc(100vw - 32px))`,
                }}
                role="dialog"
                aria-label="Add element"
                onMouseDown={(event) => event.stopPropagation()}
            >
                {/* Search input */}
                <div className="element-picker-search">
                    <div className="element-picker-search__surface">
                        <div className="element-picker-search__icon">
                            <Icon source={SearchIcon} />
                        </div>

                        <input
                            type="text"
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            placeholder="Search elements..."
                            aria-label="Search elements"
                            autoComplete="off"
                            className="element-picker-search__input"
                        />

                        {search && (
                            <button
                                type="button"
                                className="element-picker-search__clear"
                                aria-label="Clear search"
                                onClick={() => setSearch("")}
                            >
                                ×
                            </button>
                        )}
                    </div>
                </div>

                {/* Scrollable element list */}
                <div className="element-picker-popover__scroll">
                    <div
                        className="element-picker-popover__columns"
                        style={{
                            gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
                        }}
                    >
                        {columns.map((column, columnIndex) => (
                            <div
                                className="element-picker-column"
                                key={columnIndex}
                            >
                                {column.map(({ category, items }) => (
                                    <section
                                        className="element-picker-category"
                                        key={category}
                                    >
                                        <div className="element-picker-category__title">
                                            <Text
                                                as="h3"
                                                variant="headingSm"
                                            >
                                                {category}
                                            </Text>
                                        </div>

                                        <div className="element-picker-items">
                                            {items.map((item) => (
                                                <button
                                                    key={item.type}
                                                    type="button"
                                                    className="element-picker-item"
                                                    onClick={() =>
                                                        handleSelect(item)
                                                    }
                                                    title={`Add ${item.label}`}
                                                >
                                                    <span className="element-picker-item__icon">
                                                        {item.icon && (
                                                            <Icon
                                                                source={item.icon}
                                                            />
                                                        )}
                                                    </span>

                                                    <span className="element-picker-item__label">
                                                        {item.label}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </section>
                                ))}
                            </div>
                        ))}
                    </div>

                    {filteredElements.length === 0 && (
                        <div className="element-picker-empty">
                            <Text as="p" tone="subdued">
                                No elements found.
                            </Text>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
