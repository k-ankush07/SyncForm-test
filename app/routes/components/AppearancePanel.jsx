
import React from "react";

export default function AppearancePanel({
  formSettings,
  onChange,
}) {
  return (
    <div>
      <h2>Display</h2>

      <p>Form layout</p>

      {["inline", "popup", "float"].map((layout) => (
        <button
          key={layout}
          type="button"
          onClick={() => onChange("formLayout", layout)}
          style={{
            marginRight: "8px",
            padding: "8px 12px",
            border: formSettings.appearance.formLayout === layout
              ? "2px solid #2E4E49"
              : "1px solid #ccc",
          }}
        >
          {layout}
        </button>
      ))}

      <p>
        Selected layout: {formSettings.appearance.formLayout}
      </p>
    </div>
  );
}
