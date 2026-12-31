import {
  LABEL_LIMIT,
  DIAL,
  el,
  button,
  icon,
  normalizeType,
  getOptions,
  dropdown,
} from "./formHelpers.js";
import { validateElement } from "./elementValidation.js";
import { renderFieldType } from "./fieldTypes.js";

// This counter is local to field rendering, matching the original IIFE scope.
let uid = 0;

export function renderField(field, ctx) {
  const type = normalizeType(field.type);
  const settings = field.settings || {};
  const setting = (key, fallback) => field[key] ?? settings[key] ?? fallback;
  const id = field.id ?? `sf-auto-${++uid}`;
  const domId = `sf-${++uid}`;
  const label = String(field.label || field.name || "Untitled field").slice(
    0,
    LABEL_LIMIT,
  );
  const required = Boolean(field.required);
  const placeholder = field.placeholder || "";
  const initial = field.defaultValue ?? "";
  const iconName = field.selectIcon || field.settings?.selectIcon;

  const wrap = el("div", { class: "preview-element", "data-field": id });
  String(field.customClass || "")
    .split(/\s+/)
    .filter((c) => /^[a-zA-Z_-][\w-]*$/.test(c))
    .forEach((c) => wrap.classList.add(c));

  const star = () =>
    required &&
    el("span", { class: "preview-input-shell__required", text: " *" });
  const title = (text = label) =>
    !field.hideLabel &&
    el(
      "div",
      { class: "sf-title" },
      el("label", { for: domId, text }),
      required && el("span", { text: "*", css: "color:var(--scheme-button)" }),
    );
  const desc = (text = field.description) =>
    text && el("p", { class: "sf-desc", text });
  const add = (...nodes) => wrap.append(...nodes.flat().filter(Boolean));
  // Register the answer and its validation.
  function answer(value, check) {
    ctx.values[id] = value;

    const second = () =>
      wrap.querySelectorAll(".preview-text-input")[1]?.value || "";

    const shape = (v) => {
      if (type === "email") return { email: v, confirmEmail: second() };
      if (type === "password") return { password: v, confirmPassword: second() };
      if (type === "phone") {
        const country = String(field.defaultCountry || "in").toLowerCase();
        return { number: v, country, dialCode: "+" + (DIAL[country] || "") };
      }
      if (/^(checkbox|radio|matrix|feedback|button)/.test(type))
        return { value: v, otherValue: ctx.otherText[id] || "" };
      return v;
    };

    ctx.checks[id] = () => {
      const v = ctx.values[id];
      const empty =
        v === "" || v === false || v == null ||
        (typeof v === "object" && !Object.keys(v).length);
      if (required && empty)
        return field.requiredMessage || (field.label || "This field") + " is required.";
      return validateElement(field, shape(v)) || (!empty && check?.(v)) || "";
    };
  }
  const set = (value) => {
    ctx.values[id] = value;
    wrap.querySelector(":scope > .sf-error")?.remove();
  };

  // Same markup as PreviewInputShell in PreviewField.jsx
  function shell(
    control,
    {
      text = label,
      lead,
      description = field.description,
      cls = "",
      contentCls = "",
      filled,
      css,
      plain,
    } = {},
  ) {
    const show = !field.hideLabel && !plain;
    const lbl = (c) =>
      show &&
      el(
        c === "preview-input-shell__label" ? "div" : "span",
        { class: c },
        el("label", { for: domId }, text, star()),
      );
    const left =
      lead ||
      (icon(iconName) &&
        el("div", { class: "preview-input-shell__icon" }, icon(iconName)));
    const box = el(
      "div",
      { class: `preview-input-shell ${cls}`, css },
      left,
      el(
        "div",
        { class: `preview-input-shell__content ${contentCls}` },
        lbl("preview-input-shell__floating-label"),
        control,
      ),
    );
    const sync = (event) => {
      if (
        event.target.matches(
          ".preview-text-input,.preview-date-input,.preview-native-textarea",
        )
      ) {
        box.classList.toggle(
          "preview-input-shell--has-value",
          Boolean(event.target.value),
        );
      }
    };
    box.addEventListener("input", sync);
    box.addEventListener("change", sync);
    if (
      filled ||
      box.querySelector(
        ".preview-text-input,.preview-date-input,.preview-native-textarea",
      )?.value
    ) {
      box.classList.add("preview-input-shell--has-value");
    }
    return el(
      "div",
      { class: "preview-input-shell-wrapper" },
      lbl("preview-input-shell__label"),
      box,
      description &&
        el(
          "div",
          { class: "preview-input-shell__description" },
          desc(description),
        ),
    );
  }

  const textBox = (input, suffix) =>
    el(
      "div",
      { class: "preview-text-input-wrapper" },
      el(
        "div",
        { class: "preview-text-input__container" },
        input,
        suffix && el("div", { class: "preview-text-input__suffix" }, suffix),
      ),
    );

  const lengthLimits = () => {
    if (type === "text")
      return {
        min: 0,
        max: field.enableCharacterLimit === true ? Number(field.maxLength ?? 100) : 0,
      };
    if (!field.limitCharacters) return { min: 0, max: 0 };
    return {
      min: Number(field.minCharacters) || 0,
      max: Number(field.maxCharacters) || 0,
    };
  };

  function textCheck(v) {
    const { min, max } = lengthLimits();
    if (min && v.length < min) return `Enter at least ${min} characters.`;
    if (max && v.length > max) return `Enter no more than ${max} characters.`;
    if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
      return "Enter a valid email address.";
    if (type === "url" && !/^https?:\/\/\S+\.\S+$/i.test(v))
      return "Enter a valid URL.";
    return "";
  }

  function passwordCheck(v) {
    const rule = field.passwordValidation || "none";
    if (rule === "none") return "";

    const regexString =
      rule === "advancedValidateRule"
        ? field.advancedPasswordValidation
        : rule;
    if (!regexString) return "";

    let regex;
    try {
      regex = new RegExp(regexString);
    } catch {
      return "Invalid password validation rule. Please check your regex.";
    }

    if (regex.test(v)) return "";

    if (rule === "^.{6,}$")
      return "Password must be at least 6 characters long.";

    if (
      rule === "^(?=.*[A-Za-z])(?=.*\\d)[A-Za-z\\d]{6,}$"
    ) {
      if (v.length < 6)
        return "Password must be at least 6 characters long.";
      if (!/[A-Za-z]/.test(v))
        return "Password must contain at least one letter.";
      if (!/\d/.test(v))
        return "Password must contain at least one number.";
      return "Password must contain only letters and numbers.";
    }

    if (
      rule ===
      "^(?=.*[A-Za-z])(?=.*\\d)(?=.*[@$!%*#?&])[A-Za-z\\d@$!%*#?&]{6,}$"
    ) {
      if (v.length < 6)
        return "Password must be at least 6 characters long.";
      if (!/[A-Za-z]/.test(v))
        return "Password must contain at least one letter.";
      if (!/\d/.test(v))
        return "Password must contain at least one number.";
      if (!/[@$!%*#?&]/.test(v))
        return "Password must contain at least one special character.";
      return "Password contains unsupported characters.";
    }

    if (
      rule ===
      "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)[a-zA-Z\\d]{6,}$"
    ) {
      if (v.length < 6)
        return "Password must be at least 6 characters long.";
      if (!/[A-Z]/.test(v))
        return "Password must contain at least one uppercase letter.";
      if (!/[a-z]/.test(v))
        return "Password must contain at least one lowercase letter.";
      if (!/\d/.test(v))
        return "Password must contain at least one number.";
      return "Password must contain only letters and numbers.";
    }

    if (
      rule ===
      "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{6,}$"
    ) {
      if (v.length < 6)
        return "Password must be at least 6 characters long.";
      if (!/[A-Z]/.test(v))
        return "Password must contain at least one uppercase letter.";
      if (!/[a-z]/.test(v))
        return "Password must contain at least one lowercase letter.";
      if (!/\d/.test(v))
        return "Password must contain at least one number.";
      if (!/[@$!%*?&]/.test(v))
        return "Password must contain at least one special character.";
      return "Password contains unsupported characters.";
    }

    return "Password does not meet your custom validation requirements.";
  }

  // Input with optional "confirm" twin and password eye.
  function textInput(inputType, extra = {}) {
    const max = lengthLimits().max;
    const input = el("input", {
      id: domId,
      class: "preview-text-input",
      type: inputType,
      placeholder,
      maxlength: max || null,
      ...extra,
      oninput: () => {
        const isName = ["name", "first_name", "last_name"].includes(type);
        if (type === "number" || ((type === "text" || isName) && field.numbersOnly))
          input.value = input.value.replace(/[^0-9]/g, "");
        else if (type === "text" && field.nameValidation === true)
          input.value = input.value.replace(/[^\p{L}\p{M}\s'.-]/gu, "");
        set(input.value);
      },
      onchange: () => {
        if (type !== "number" || input.value === "") return;
        let n = Number(input.value);
        if (field.setMinValue) n = Math.max(n, Number(field.minValue));
        if (field.setMaxValue) n = Math.min(n, Number(field.maxValue));
        input.value = n;
        set(input.value);
      },
    });
    input.value = initial;
    return input;
  }

  function withEye(input) {
    const eye = button(
      { class: "password-visibility-button", "aria-label": "Show password" },
      icon("ViewIcon"),
    );
    eye.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      eye.replaceChildren(icon(show ? "HideIcon" : "ViewIcon"));
    });
    return textBox(input, eye);
  }

  function selectButton(text, items, extra, chosen) {
    const caption = el("span", {
      class: `sf-ellipsis preview-input-shell__${chosen ? "selected-value" : "placeholder"}`,
      text,
    });
    const flag = el("span", { class: "preview-country-flag", hidden: true });
    const setFlag = (item) => {
      if (!item?.flag) return;
      flag.hidden = false;
      flag.className = `fi fi-${item.flag} preview-country-flag`;
    };
    setFlag(chosen);
    const content = extra?.country
      ? el("span", { class: "preview-country-selected-row" }, flag, caption)
      : caption;
    if (extra?.country) caption.classList.add("preview-country-selected-name");
    const trigger = button(
      { class: "sf-trigger", id: domId },
      content,
      el("span", { text: "▾" }),
    );
    const panel = dropdown({
      trigger,
      items,
      ...extra,
      selected: () => ctx.values[id],
      onPick: (item) => {
        set(item.value);
        caption.textContent = item.label;
        caption.classList.replace(
          "preview-input-shell__placeholder",
          "preview-input-shell__selected-value",
        );
        trigger
          .closest(".preview-input-shell")
          .classList.add("preview-input-shell--has-value");
        setFlag(item);
      },
    });
    return el(
      "div",
      { css: "position:relative;width:100%;height:40px" },
      trigger,
      panel,
    );
  }

  // Same markup as PreviewChoiceShell
  function choiceGroup(multiple) {
    const options = getOptions(field.options);
    const max = Number(field.maxSelections) || 0;
    const picked = new Set([].concat(initial).filter(Boolean).map(String));
    const perLine = Math.min(5, Math.max(1, Number(field.optionsPerLine) || 1));
    const width = String(field.columnWidth);
    const cols = !multiple ? perLine : width === "33" ? 2 : width === "50" ? 3 : perLine;
    const list = el("div", {
      class: "preview-choice-shell__options",
      css: `display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:12px`,
    });
    if (field.otherOption)
      options.push({ label: field.otherLabel || "Other", value: "__other__" });
    const other = el("input", {
      type: "text",
      class: "preview-special-button-other-input",
      placeholder: field.otherPlaceholder || "Please specify",
      hidden: true,
    });
    const boxes = [];
    const sync = () => {
      const values = boxes
        .filter((b) => b.checked)
        .map((b) => (b.value === "__other__" ? other.value : b.value));
      other.hidden = !boxes.some((b) => b.checked && b.value === "__other__");
      boxes.forEach((b) => {
        b.disabled = multiple && max > 0 && !b.checked && values.length >= max;
      });
      set(multiple ? values : values[0] || "");
    };
    options.forEach((o) => {
      const box = el("input", {
        type: multiple ? "checkbox" : "radio",
        name: domId,
        value: o.value,
        onchange: sync,
      });
      box.checked = picked.has(o.value);
      boxes.push(box);
      list.append(
        el(
          "label",
          {
            class: multiple
              ? "preview-choice-checkbox"
              : "preview-choice-radio",
            css: multiple ? null : "display:flex;align-items:center;gap:8px;cursor:pointer",
          },
          box,
          el("span", { text: o.label }),
        ),
      );
    });
    other.addEventListener("input", sync);
    answer(multiple ? [...picked] : [...picked][0] || "");
    add(
      el(
        "div",
        { class: "preview-choice-shell-wrapper" },
        !field.hideLabel &&
          el(
            "div",
            { class: "preview-choice-shell__label" },
            el("label", { text: label }),
            required &&
              el("span", {
                class: "preview-choice-shell__required",
                text: "*",
              }),
          ),
        list,
        other,
        field.description &&
          el("div", { class: "preview-choice-shell__description" }, desc()),
      ),
    );
  }

  // Row of toggle buttons (button field, rating level, emoji, swatch).
  function toggles(
    items,
    cls,
    { multiple, container = "sf-row-wrap", cell, maxSelections = 0 } = {},
  ) {
    const box = el("div", { class: container });
    const nodes = items.map((item) => {
      const node = button(
        { class: cls, "aria-pressed": "false", "aria-label": item.aria },
        item.content,
      );
      node.addEventListener("click", () => {
        const current = [].concat(ctx.values[id] || []);
        if (
          multiple &&
          maxSelections > 0 &&
          current.length >= maxSelections &&
          !current.includes(item.value)
        )
          return;
        const next = multiple
          ? current.includes(item.value)
            ? current.filter((v) => v !== item.value)
            : [...current, item.value]
          : item.value;
        set(next);
        paint();
      });
      box.append(
        cell ? el("div", { class: "sf-cell" }, node, cell(item)) : node,
      );
      return node;
    });
    function paint() {
      const current = [].concat(ctx.values[id] || []);
      nodes.forEach((node, i) => {
        const on = current.includes(items[i].value);
        node.classList.toggle("is-on", on);
        node.classList.toggle("is-selected", on);
        node.setAttribute("aria-pressed", String(on));
      });
    }
    paint();
    return box;
  }

  renderFieldType(type, {
    field, ctx, settings, setting, id, domId, label, required, placeholder,
    initial, iconName, wrap, star, title, desc, add, answer, set, shell, textBox,
    lengthLimits, textCheck, passwordCheck, textInput, withEye, selectButton,
    choiceGroup, toggles,
  });
  return wrap;
}

// ------------------------------------------------------------------
// PAGE (same order as LivePreview.jsx)
// ------------------------------------------------------------------