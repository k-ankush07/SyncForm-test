import React, { useEffect, useRef, useState } from "react";
import { Icon } from "@shopify/polaris";
import { EmailIcon, ChevronDownIcon } from "@shopify/polaris-icons";

import "./PopPositionPicker.css";

// value, label, side, vertical position (% of the mini page height)
export const POPUP_POSITIONS = [
  { value: "top-right", label: "Top right", side: "right", top: 12 },
  { value: "upper-right", label: "Upper right", side: "right", top: 31 },
  { value: "center-right", label: "Center right", side: "right", top: 50 },
  { value: "lower-right", label: "Lower right", side: "right", top: 69 },
  { value: "bottom-right", label: "Bottom right", side: "right", top: 88 },
  { value: "bottom-left", label: "Bottom left", side: "left", top: 88 },
  { value: "lower-left", label: "Lower left", side: "left", top: 69 },
  { value: "center-left", label: "Center left", side: "left", top: 50 },
  { value: "upper-left", label: "Upper left", side: "left", top: 31 },
  { value: "top-left", label: "Top left", side: "left", top: 12 },
];

export default function PopupPositionPicker({
  value = "bottom-right",
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  const current =
    POPUP_POSITIONS.find((item) => item.value === value) ||
    POPUP_POSITIONS[4];

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event) => {
      if (!wrapperRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="ppp" ref={wrapperRef}>
      <button
        type="button"
        className={`ppp-trigger ${open ? "ppp-trigger--open" : ""}`}
        onClick={() => setOpen((previous) => !previous)}
        aria-haspopup="true"
        aria-expanded={open}
      >
        <span>{current.label}</span>
        <span className="ppp-trigger__chevron">
          <Icon source={ChevronDownIcon} />
        </span>
      </button>

      {open && (
        <div className="ppp-popover" data-picker="position">
          <div className="ppp-stage">
            <div className="ppp-page">
              {/* Fake storefront page, only for context */}
              <div className="ppp-skeleton" aria-hidden="true">
                <i className="ppp-logo" />
                <i className="ppp-nav" />
                <i className="ppp-nav" />
                <i className="ppp-hero" />
                <i className="ppp-line" />
                <i className="ppp-line" />
                <i className="ppp-product" />
                <i className="ppp-product" />
                <i className="ppp-product" />
              </div>

              {POPUP_POSITIONS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className="ppp-spot"
                  data-position={item.value}
                  data-selected={item.value === value}
                  title={item.label}
                  aria-label={item.label}
                  style={{
                    [item.side]: "2px",
                    top: `${item.top}%`,
                  }}
                  onClick={() => {
                    onChange?.(item.value);
                    setOpen(false);
                  }}
                >
                  <span>
                    <Icon source={EmailIcon} />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="ppp-caption">{current.label}</div>
        </div>
      )}
    </div>
  );
}