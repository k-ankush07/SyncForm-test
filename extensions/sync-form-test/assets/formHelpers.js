import {
  getCountries,
  getCountryCallingCode,
} from "./libphonenumber-js.bundle.js";
import { ICONS } from "./icons.js";

export { ICONS };

export const LABEL_LIMIT = 15;

/* --------------------------------------------------
   COUNTRY DATA
   Generated automatically — no manual ISO/DIAL lists
-------------------------------------------------- */

let regionNames;

try {
  regionNames = new Intl.DisplayNames(["en"], {
    type: "region",
  });
} catch {
  regionNames = null;
}

// Generate Unicode flag from ISO country code.
export const getFlag = (iso) => {
  const code = String(iso || "").toUpperCase();

  if (!/^[A-Z]{2}$/.test(code)) return "";

  return String.fromCodePoint(
    ...Array.from(code, (char) => 127397 + char.charCodeAt(0))
  );
};

// Generate country name.
export const countryName = (code) => {
  const iso = String(code || "").toUpperCase();

  if (!iso) return "";

  return regionNames?.of(iso) || iso;
};

// Generate complete country data.
export const countries = getCountries()
  .map((iso) => {
    let dialCode = "";

    try {
      dialCode = getCountryCallingCode(iso);
    } catch {
      return null;
    }

    return {
      iso: iso.toLowerCase(),
      code: iso.toLowerCase(),
      name: countryName(iso),
      dialCode,
      flag: getFlag(iso),
    };
  })
  .filter(Boolean);

// Keep these exports for compatibility with existing files.
// Both are generated automatically from countries.
export const ISO = countries.map((country) => country.iso);

export const DIAL = Object.fromEntries(
  countries.map((country) => [
    country.iso,
    country.dialCode,
  ])
);

// Ready-to-use dropdown options.
export const countryOptions = countries.map((country) => ({
  label: country.name,
  value: country.iso,
  dialCode: country.dialCode,
  flag: country.flag,
}));

// Find a country using its ISO code.
export const getCountry = (code) => {
  const iso = String(code || "").toLowerCase();

  return countries.find((country) => country.iso === iso) || null;
};

/* --------------------------------------------------
   HELPERS
-------------------------------------------------- */

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);

  Object.entries(props).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;

    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = String(value);
    else if (key === "css") node.style.cssText = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  });

  node.append(...children.flat().filter((c) => c || c === 0));

  return node;
}

export const button = (props, ...children) =>
  el("button", { type: "button", ...props }, ...children);

export function icon(name) {
  if (!ICONS[name]) return null;

  const span = el("span", {
    class: "sf-icon",
    "aria-hidden": "true",
  });

  span.innerHTML = ICONS[name];

  return span;
}

export function addAsset(tag, attrs) {
  const key = attrs.href || attrs.src;

  let node = document.querySelector(`[data-sf="${key}"]`);

  if (!node) {
    node = el(tag, { ...attrs, "data-sf": key });
    document.head.appendChild(node);
  }

  return node;
}

export const normalizeType = (type) =>
  String(type || "text")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");

export const shouldRender = (e) =>
  Boolean(e) &&
  e.visible !== false &&
  !(normalizeType(e.type) === "divider" && e.hideDivider);

export const getOptions = (list) =>
  (Array.isArray(list) ? list : []).map((o) =>
    o && typeof o === "object"
      ? {
          label: String(o.label ?? o.value ?? ""),
          value: String(o.value || o.label || ""),
          image: o.image?.url || o.image || "",
        }
      : {
          label: String(o),
          value: String(o),
          image: "",
        }
  );

export function safeHTML(html) {
  const template = el("template");

  template.innerHTML = String(html || "");

  template.content
    .querySelectorAll("script,iframe,object,embed,form,meta,base,link")
    .forEach((n) => n.remove());

  template.content.querySelectorAll("*").forEach((n) => {
    [...n.attributes].forEach(({ name, value }) => {
      const clean = value.replace(/[\u0000-\u0020]/g, "").toLowerCase();

      if (
        /^on/i.test(name) ||
        name === "srcdoc" ||
        clean.startsWith("javascript:")
      ) {
        n.removeAttribute(name);
      }
    });
  });

  return template.content;
}

export const rich = (html) =>
  el("div", { class: "rich-text-preview" }, safeHTML(html));

// A dropdown panel with optional search. Closes on outside click.
export function dropdown({
  trigger,
  items,
  search,
  selected,
  onPick,
  images,
  showLabel = true,
}) {
  const list = el("div", { class: "sf-list" });
  const menu = el("div", { class: "sf-menu", hidden: true });
  let closeTimer;

  const close = () => {
    if (closeTimer) clearTimeout(closeTimer);
    menu.classList.remove("is-open");
    closeTimer = setTimeout(() => {
      menu.hidden = true;
      closeTimer = null;
    }, 180);
  };

  const open = () => {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    menu.hidden = false;
    requestAnimationFrame(() => menu.classList.add("is-open"));
  };

  const box =
    search &&
    el("input", {
      type: "text",
      placeholder: search,
      autocomplete: "off",
    });

  function draw() {
    const query = box ? box.value.toLowerCase() : "";

    const found = items.filter((i) =>
      i.label.toLowerCase().includes(query)
    );

    list.replaceChildren(
      ...found.map((item) =>
        button(
          {
            class: `${images ? "sf-card" : "sf-opt"} ${
              selected() === item.value ? "is-on" : ""
            }`,
            onclick: () => {
              onPick(item);
              close();
            },
          },
          item.image &&
            el("img", {
              src: item.image,
              alt: item.label,
            }),

          item.flagClass &&
            el("span", {
              class: `fi fi-${item.flagClass} sf-country-flag`,
              "aria-hidden": "true",
            }),

          !item.flagClass &&
            item.flag &&
            el("span", {
              class: "sf-country-flag",
              text: item.flag,
              "aria-hidden": "true",
            }),

          showLabel && el("span", { text: item.label })
        )
      )
    );

    if (!found.length) {
      list.append(
        el("div", {
          class: "sf-desc",
          text: "No options found.",
        })
      );
    }
  }

  if (box) box.addEventListener("input", draw);

  menu.append(...[box, list].filter(Boolean));

  trigger.addEventListener("click", () => {
    draw();
    if (menu.hidden || !menu.classList.contains("is-open")) open();
    else close();
  });

  const wrap = el(
    "div",
    {
      class: images ? "sf-images" : "",
    },
    menu
  );

  document.addEventListener("pointerdown", (event) => {
    const path = event.composedPath();

    if (!path.includes(menu) && !path.includes(trigger)) {
      if (!menu.hidden) close();
    }
  });

  return wrap;
}

/* --------------------------------------------------
   COLOR SCHEMES
-------------------------------------------------- */

export const COLOR_SCHEMES = [
  {
    value: "default",
    background: "#FFFFFF",
    text: "#121212",
    button: "#2E4E49",
    buttonLabel: "#FFFFFF",
    outlineButton: "#202020",
  },
  {
    value: "sage",
    background: "#F0F7F1",
    text: "#466B50",
    button: "#466B50",
    buttonLabel: "#FFFFFF",
    outlineButton: "#466B50",
  },
  {
    value: "Teal",
    background: "#EFF8F7",
    text: "#286F70",
    button: "#286F70",
    buttonLabel: "#FFFFFF",
    outlineButton: "#286F70",
  },
  {
    value: "olive",
    background: "#F3F6E9",
    text: "#71864B",
    button: "#71864B",
    buttonLabel: "#FFFFFF",
    outlineButton: "#71864B",
  },
  {
    value: "blue",
    background: "#EEF5FF",
    text: "#397ACB",
    button: "#397ACB",
    buttonLabel: "#FFFFFF",
    outlineButton: "#397ACB",
  },
  {
    value: "sand",
    background: "#FBF5E9",
    text: "#A98B5E",
    button: "#A98B5E",
    buttonLabel: "#FFFFFF",
    outlineButton: "#A98B5E",
  },
  {
    value: "coral",
    background: "#FFF1EF",
    text: "#C35B52",
    button: "#C35B52",
    buttonLabel: "#FFFFFF",
    outlineButton: "#C35B52",
  },
  {
    value: "dark-green",
    background: "#172B23",
    text: "#FFFFFF",
    button: "#9BE8C4",
    buttonLabel: "#172B23",
    outlineButton: "#9BE8C4",
  },
  {
    value: "rose",
    background: "#F8EDEC",
    text: "#9B514F",
    button: "#9B514F",
    buttonLabel: "#FFFFFF",
    outlineButton: "#9B514F",
  },
  {
    value: "midnight",
    background: "#17232F",
    text: "#FFFFFF",
    button: "#65B5E8",
    buttonLabel: "#17232F",
    outlineButton: "#65B5E8",
  },
  {
    value: "purple",
    background: "#211C32",
    text: "#FFFFFF",
    button: "#B48AE8",
    buttonLabel: "#211C32",
    outlineButton: "#B48AE8",
  },
  {
    value: "dark-teal",
    background: "#102A2D",
    text: "#FFFFFF",
    button: "#4AC6C0",
    buttonLabel: "#102A2D",
    outlineButton: "#4AC6C0",
  },
];

/* --------------------------------------------------
   FONT LOADING
-------------------------------------------------- */

const SYSTEM_FONTS = [
  "Arial",
  "Helvetica",
  "sans-serif",
  "serif",
  "Georgia",
  "Times New Roman",
  "Courier New",
  "monospace",
  "system-ui",
  "Verdana",
  "Tahoma",
  "Trebuchet MS",
  "Impact",
];

export function loadFont(container, font) {
  if (!font) return;

  const isSystemFont = SYSTEM_FONTS.some(
    (name) => name.toLowerCase() === font.toLowerCase()
  );

  if (isSystemFont) return;

  const root = container.getRootNode();

  const existing = Array.from(
    root.querySelectorAll("link[data-sf-font]")
  ).find((link) => link.dataset.sfFont === font);

  if (existing) return;

  const fontLink = document.createElement("link");

  fontLink.rel = "stylesheet";
  fontLink.dataset.sfFont = font;

  fontLink.href =
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, "+")}:wght@100;400;500;600&display=swap`;

  root.appendChild(fontLink);
}

/* --------------------------------------------------
   STOREFRONT COLOR SCHEME
-------------------------------------------------- */

export function getStorefrontColorScheme(formAppearance = {}) {
  const schemeName = formAppearance.colorScheme || "default";

  const baseScheme =
    COLOR_SCHEMES.find((scheme) => scheme.value === schemeName) ||
    COLOR_SCHEMES[0];

  const customScheme =
    formAppearance.customColorSchemes?.[schemeName];

  const scheme = {
    ...baseScheme,
    ...(customScheme && typeof customScheme === "object"
      ? customScheme
      : {}),
  };

  const background = scheme.background || "#FFFFFF";

  return {
    background,
    text: scheme.text || "#121212",
    button: scheme.button || scheme.outlineButton || "#2E4E49",
    buttonLabel: scheme.buttonLabel || "#FFFFFF",
    outlineButton: scheme.outlineButton || scheme.button || "#2E4E49",
    input:
      schemeName === "default"
        ? "#ECECEC"
        : getAdaptiveColor(String(background).trim(), 12),
  };
}

/* --------------------------------------------------
   PROGRESS INDICATOR
-------------------------------------------------- */

const progressAnimationFrames = new WeakMap();

export function updateProgress(progress, activeIndex, animateFromIndex) {
  if (!progress) return;

  const dots = progress.querySelectorAll(".form-progress__dot");
  const fill = progress.querySelector(".form-progress__line-fill");

  if (!dots.length || !fill) return;

  const currentIndex = Math.max(
    0,
    Math.min(Number(activeIndex) || 0, dots.length - 1)
  );

  const progressPercentage =
    ((currentIndex + 1) / (dots.length + 1)) * 100;

  fill.style.setProperty(
    "width",
    "100%",
    "important"
  );

  fill.style.setProperty("display", "block");

  const targetScale = progressPercentage / 100;

  if (animateFromIndex !== undefined) {
    const previousFrame =
      progressAnimationFrames.get(fill);

    if (previousFrame) {
      cancelAnimationFrame(previousFrame);
    }

    const fromIndex = Math.max(
      0,
      Math.min(Number(animateFromIndex) || 0, dots.length - 1)
    );

    const fromPercentage =
      ((fromIndex + 1) / (dots.length + 1)) * 100;

    fill.style.setProperty(
      "transform",
      `scaleX(${fromPercentage / 100})`,
      "important"
    );

    void fill.offsetWidth;

    const frame = requestAnimationFrame(() => {
      fill.style.setProperty(
        "transform",
        `scaleX(${targetScale})`,
        "important"
      );
      progressAnimationFrames.delete(fill);
    });

    progressAnimationFrames.set(fill, frame);
  } else {
    fill.style.setProperty(
      "transform",
      `scaleX(${targetScale})`,
      "important"
    );
  }

  dots.forEach((dot, index) => {
    dot.classList.toggle(
      "form-progress__dot--completed",
      index < currentIndex
    );

    dot.classList.toggle(
      "form-progress__dot--active",
      index === currentIndex
    );
  });
}

/* --------------------------------------------------
   ADAPTIVE COLOR
-------------------------------------------------- */

// Dark background -> slightly lighter (12%).
// Preserves the original color family.

export function getAdaptiveColor(hex, amount = 12) {
  if (typeof hex !== "string") return "#F6F6F7";

  let cleanHex = hex.replace("#", "").trim();

  // Support both #RGB and #RRGGBB.
  if (/^[0-9a-fA-F]{3}$/.test(cleanHex)) {
    cleanHex = cleanHex
      .split("")
      .map((char) => char + char)
      .join("");
  }

  if (!/^[0-9a-fA-F]{6}$/.test(cleanHex)) {
    return hex;
  }

  const num = parseInt(cleanHex, 16);

  const rgb = [
    (num >> 16) & 255,
    (num >> 8) & 255,
    num & 255,
  ];

  const luminance = rgb
    .map((value) => {
      const channel = value / 255;

      return channel <= 0.04045
        ? channel / 12.92
        : Math.pow((channel + 0.055) / 1.055, 2.4);
    })
    .reduce(
      (total, value, index) =>
        total + value * [0.2126, 0.7152, 0.0722][index],
      0
    );

  const isLightBackground = luminance > 0.5;

  const target = isLightBackground ? 0 : 255;
  const adjustmentAmount = isLightBackground ? 6 : amount;

  const adjusted = rgb.map((value) =>
    Math.round(
      value + (target - value) * (adjustmentAmount / 100)
    )
  );

  return `#${adjusted
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
}

/* --------------------------------------------------
   LAYOUT
-------------------------------------------------- */

// Column width as a percentage between 1 and 100.
export const getColumnWidth = (item) =>
  Math.min(100, Math.max(1, Number(item.columnWidth) || 100));

// Visible fields and elements of a row, in their saved order.
export function getRowItems(row) {
  const items = [
    ...(row.fields || []).map((item) => ({ item, key: `field-${item.id}` })),
    ...(row.elements || []).map((item) => ({ item, key: `element-${item.id}` })),
  ].filter(({ item }) => shouldRender(item));

  const order = row.itemOrder || [];

  const rank = (key) =>
    order.indexOf(key) === -1 ? Infinity : order.indexOf(key);

  items.sort((a, b) =>
    rank(a.key) === rank(b.key) ? 0 : rank(a.key) - rank(b.key)
  );

  return items.map(({ item }) => item);
}

// Accepts either a URL string or an object with a `url` property.
export const getImageUrl = (image) =>
  image?.url || (typeof image === "string" ? image : "");

/* --------------------------------------------------
   VALIDATION AND SUBMISSION
-------------------------------------------------- */

// Shows field errors on a page. Returns true when the page is valid.
export function showFieldErrors(pageNode, checks) {
  let first = null;

  pageNode.querySelectorAll("[data-field]").forEach((node) => {
    node.querySelector(":scope > .sf-error")?.remove();

    const message = checks[node.dataset.field]?.();

    if (message) {
      node.append(
        el("div", { class: "sf-error", role: "alert", text: message })
      );

      first = first || node;
    }
  });

  first?.scrollIntoView({ block: "nearest" });

  return !first;
}

// Replaces the "__other__" marker with the text the visitor typed.
export function buildAnswers(values, otherText) {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => {
      const typed = otherText[key] || "";
      const resolve = (v) => (v === "__other__" ? typed : v);

      return [
        key,
        Array.isArray(value) ? value.map(resolve) : resolve(value),
      ];
    })
  );
}

// Sends the answers. Throws with a readable message on failure.
export async function postAnswers(url, answers) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ answers }),
  });

  const responseText = await response.text();

  let result;

  try {
    result = JSON.parse(responseText);
  } catch {
    result = null;
  }

  if (!response.ok || !result?.success) {
    console.error("SyncForm API Error:", {
      url,
      status: response.status,
      statusText: response.statusText,
      responseBody: result || responseText,
      submittedAnswers: answers,
    });

    throw new Error(
      result?.message || `Submission failed (${response.status}).`
    );
  }

  return result;
}