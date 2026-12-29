
import {
  el,
  button,
  icon,
  shouldRender,
  rich,
  safeHTML,
  getAdaptiveColor,
} from "./formHelpers.js";
import { renderField } from "./fieldRenderer.js";
import { submitUrl } from "./formService.js";

// --------------------------------------------------
// COLOR SCHEMES
// --------------------------------------------------

const COLOR_SCHEMES = [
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

// --------------------------------------------------
// FONT LOADING
// --------------------------------------------------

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

function loadFont(container, font) {
  const isSystemFont = SYSTEM_FONTS.some(
    (name) => name.toLowerCase() === font.toLowerCase()
  );

  // System fonts are already available in the browser.
  if (isSystemFont) return;

  const shadowRoot = container.getRootNode();

  // Prevent duplicate Google Fonts stylesheet links.
  const existingLink = Array.from(
    shadowRoot.querySelectorAll("link[data-sf-font]")
  ).find((link) => link.dataset.sfFont === font);

  if (existingLink) return;

  const fontLink = document.createElement("link");

  fontLink.rel = "stylesheet";
  fontLink.dataset.sfFont = font;

  fontLink.href =
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, "+")}:wght@100;400;500;600&display=swap`;

  shadowRoot.appendChild(fontLink);
}

// --------------------------------------------------
// GET STOREFRONT COLOR SCHEME
// --------------------------------------------------

function getStorefrontColorScheme(formAppearance = {}) {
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

  return {
    background: scheme.background || "#FFFFFF",
    text: scheme.text || "#121212",
    button: scheme.button || scheme.outlineButton || "#2E4E49",
    buttonLabel: scheme.buttonLabel || "#FFFFFF",
    outlineButton: scheme.outlineButton || scheme.button || "#2E4E49",
    input: schemeName === "default" ? "#ECECEC" : "#F6F6F7",
  };
}

// --------------------------------------------------
// RENDER ROWS
// --------------------------------------------------

function renderRows(page, ctx) {
  const box = el("div", {
    class: "preview-standalone-elements",
  });

  const roots = (page.rootElements || []).filter(shouldRender);

  const standalone = (e) => {
    const node = renderField(e, ctx);
    const width = Math.min(100, Math.max(1, Number(e.columnWidth) || 100));

    node.style.width = `${width}%`;

    return node;
  };

  const rendered = new Set();

  (page.rows || [])
    .filter((row) => row.visible !== false)
    .forEach((row) => {
      const items = [
        ...(row.fields || []).map((e) => ({
          e,
          key: `field-${e.id}`,
        })),
        ...(row.elements || []).map((e) => ({
          e,
          key: `element-${e.id}`,
        })),
      ].filter(({ e }) => shouldRender(e));

      const order = row.itemOrder || [];

      const rank = (key) =>
        order.indexOf(key) === -1
          ? Infinity
          : order.indexOf(key);

      items.sort((a, b) =>
        rank(a.key) === rank(b.key)
          ? 0
          : rank(a.key) - rank(b.key)
      );

      if (!items.length) return;

      rendered.add(String(row.id));

      roots
        .filter((e) => String(e.insertBeforeRowId) === String(row.id))
        .forEach((e) => box.append(standalone(e)));

      box.append(
        el(
          "div",
          { class: "preview-row" },
          el(
            "div",
            { class: "preview-row-grid" },
            items.map(({ e }) => {
              const node = renderField(e, ctx);
              const width = Math.min(
                100,
                Math.max(1, Number(e.columnWidth) || 100)
              );

              node.style.setProperty(
                "--element-column-width",
                `${width}%`
              );

              return node;
            })
          )
        )
      );

      roots
        .filter((e) => String(e.insertAfterRowId) === String(row.id))
        .forEach((e) => box.append(standalone(e)));
    });

  roots
    .filter((e) => {
      const anchor = e.insertBeforeRowId || e.insertAfterRowId;

      return !anchor || !rendered.has(String(anchor));
    })
    .forEach((e) => box.append(standalone(e)));

  return el("div", {
    class: "preview-root-drop-area",
  }, box);
}

// --------------------------------------------------
// PROGRESS INDICATOR
// --------------------------------------------------

const progressAnimationFrames = new WeakMap();

function updateProgress(progress, activeIndex, animateFromIndex) {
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

function renderProgress(pages, activeIndex) {
  if (!pages || pages.length <= 1) return null;

  const hasAnyIcon = pages.some((page) => Boolean(page.icon));

  const progress = el("div", {
    class: [
      "form-progress",
      hasAnyIcon
        ? "form-progress--with-icons"
        : "form-progress--without-icons",
    ].join(" "),
  });

  const line = el("div", {
    class: "form-progress__line",
  });

  const fill = el("div", {
    class: "form-progress__line-fill",
  });

  line.append(fill);

  const steps = el("div", {
    class: "form-progress__steps",
  });

  steps.style.gridTemplateColumns =
    `repeat(${pages.length + 1}, minmax(0, 1fr))`;

  pages.forEach((page, index) => {
    const dot = el("div", {
      class: "form-progress__dot",
    });

    dot.style.gridColumn = String(index + 1);

    if (page.icon) {
      const pageIcon = icon(page.icon);

      if (pageIcon) {
        dot.append(pageIcon);
      }
    }

    steps.append(dot);
  });

  progress.append(line, steps);

  updateProgress(progress, activeIndex);

  return progress;
}

// --------------------------------------------------
// FORM HEADER
// --------------------------------------------------

function renderHeader(header, pages, index) {
  if (!header || header.visible === false || header.showHeader === false) {
    return null;
  }

  const sizes = {
    h1: 36,
    h2: 30,
    h3: 24,
    h4: 20,
    h5: 18,
    h6: 16,
  };

  const tag = sizes[String(header.headingTag).toLowerCase()]
    ? String(header.headingTag).toLowerCase()
    : "h2";

  const box = el("div", {
    css: "width:100%;color:var(--scheme-text)",
  });

  box.style.textAlign = header.alignment || "left";

  const heading = el(tag, {
    text: header.title || "Contact us",
    css: "margin:0;font-weight:100;line-height:1.3",
  });

  heading.style.fontSize =
    `${Number(header.headingFontSize) || sizes[tag]}px`;

  heading.style.color =
    header.headingColor || "var(--scheme-text)";

  box.append(heading);

  if (header.description) {
    const description = rich(header.description);

    description.style.marginTop = "8px";

    box.append(description);
  }

  const progress = renderProgress(pages, index);

  if (progress) {
    progress.style.marginTop = "16px";

    box.append(progress);
  }

  return el(
    "div",
    {
      class: "preview-element preview-fixed-element",
      css: "margin-bottom:10px",
    },
    box
  );
}

// --------------------------------------------------
// COMPLETE FORM
// --------------------------------------------------

export function renderForm(container, form, formId) {
  const data = form.formData || {};
  const look = data.formAppearance || {};
  const afterSubmit = data.afterSubmit || form.afterSubmit || {};

  const pages = (data.pages || []).filter(
    (p) => p.visible !== false
  );

  const fieldStyle = look.fieldStyle || "material-filled";
  const layout = look.formLayout || "inline";

  const font = String(look.fontFamily || "Roboto").replace(
    /["';{}<>]/g,
    ""
  );

  if (!pages.length) {
    container.replaceChildren(
      el("p", {
        class: "sf-error",
        text: "This form has no visible pages.",
      })
    );

    return;
  }

  // Load Google Fonts inside Shadow DOM.
  // System fonts are skipped automatically.
  loadFont(container, font);

  const position = look.imagePosition || "none";

  const root = el("div", {
    class: [
      "live-preview",
      "live-preview--customer",
      `live-preview--${look.theme || "classic"}`,
      `live-preview--layout-${layout}`,
      `live-preview--color-${look.colorScheme || "default"}`,
      `live-preview--field-${fieldStyle}`,
      `live-preview--text-${look.textSize || "medium"}`,
      `live-preview--image-${position}`,
      look.cardStyle ? "live-preview--card" : "",
    ].join(" "),
  });

  root.style.fontFamily = `"${font}", sans-serif`;

  // Apply selected and custom color scheme.
  
// Apply selected and custom color scheme.
const scheme = getStorefrontColorScheme(look);

const vars = {
  "--scheme-background": scheme.background,
  "--scheme-text": scheme.text,
  "--scheme-button": scheme.button,
  "--scheme-button-label": scheme.buttonLabel,
  "--scheme-outline-button": scheme.outlineButton,
};

Object.entries(vars).forEach(([key, value]) => {
  root.style.setProperty(key, value);
});

// Generate adaptive input background color.
const colorScheme = look.colorScheme;
const background = root.style
  .getPropertyValue("--scheme-background")
  .trim();

root.style.setProperty(
  "--scheme-input-background",
  !colorScheme || colorScheme === "default"
    ? "#ECECEC"
    : getAdaptiveColor(background, 12)
);


  const formWidth = Number(look.formWidth) || 600;

  root.style.setProperty("--form-width", `${formWidth}px`);

  root.style.setProperty(
    "--form-image-width",
    `${Math.min(
      394,
      Math.max(1, ((Number(look.imageWidth) || 40) * formWidth) / 100)
    )}px`
  );

  const ctx = {
    values: {},
    checks: {},
    otherText: {},
  };

  let current = 0;
  let nodes = [];
  let sending = false;

  const content = el("div", {
    class: "live-preview__content",
  });

  // REAL HTML FORM
  const formElement = el("form", {
    class: "live-preview__form",
  });

  formElement.noValidate = true;

  // --------------------------------------------------
  // VALIDATION
  // --------------------------------------------------

  function showErrors(pageNode) {
    let first = null;

    pageNode.querySelectorAll("[data-field]").forEach((node) => {
      node.querySelector(":scope > .sf-error")?.remove();

      const message = ctx.checks[node.dataset.field]?.();

      if (message) {
        node.append(
          el("div", {
            class: "sf-error",
            role: "alert",
            text: message,
          })
        );

        first = first || node;
      }
    });

    first?.scrollIntoView({
      block: "nearest",
    });

    return !first;
  }

  // --------------------------------------------------
  // MULTI-PAGE NAVIGATION
  // --------------------------------------------------

  const showPage = (index) => {
    const previous = current;

    current = Math.max(
      0,
      Math.min(index, nodes.length - 1)
    );

    nodes.forEach((node, i) => {
      node.hidden = i !== current;

      const progress = node.querySelector(".form-progress");

      if (progress) {
        updateProgress(progress, current, previous);
      }
    });
  };

  // --------------------------------------------------
  // FORM FOOTER
  // --------------------------------------------------

  function footerFor(page, index) {
    const footer =
      page.useCustomFooter === true
        ? page.footer
        : data.footer;

    if (!footer || footer.visible === false) return null;

    // Every button is explicitly assigned its type.
    const make = (text, onclick, type = "button") => {
      const node = button({
        class: "preview-footer-button",
        text,
        onclick,
        style:
          "background-color:var(--scheme-button);color:var(--scheme-button-label);width:auto",
      });

      node.type = type;

      if (footer.fullWidthButton) {
        node.style.width = "100%";
      }

      if (footer.buttonBackgroundColor) {
        node.style.background = footer.buttonBackgroundColor;
      }

      if (footer.buttonTextColor) {
        node.style.color = footer.buttonTextColor;
      }

      return node;
    };

    const last = index === pages.length - 1;

    const row = el(
      "div",
      {
        css:
          "display:flex;flex-wrap:wrap;gap:8px;width:100%;align-items:center",
      },

      index > 0 &&
        make(
          footer.previousText || "Previous",
          () => showPage(current - 1)
        ),

      !last &&
        make(
          footer.nextText || "Next",
          () => {
            if (showErrors(nodes[current])) {
              showPage(current + 1);
            }
          }
        ),

      last &&
        make(
          footer.submitText || "Send message",
          undefined,
          "submit"
        ),

      footer.showResetButton &&
        make(
          footer.resetButtonText || "Reset",
          () => build()
        )
    );

    if (footer.fullWidthButton) {
      row.style.flexDirection = "column";
      row.style.alignItems = "stretch";
    } else {
      row.style.justifyContent = {
        center: "center",
        right: "flex-end",
      }[footer.buttonAlignment] || "flex-start";
    }

    return el(
      "div",
      {
        class: "preview-element preview-fixed-element sf-footer",
        css: "margin-top:10px",
      },
      el(
        "div",
        {
          class: "sf-stack",
          css: "gap:12px",
        },

        footer.text && el("p", {
          text: footer.text,
        }),

        footer.content && rich(footer.content),

        footer.showDescriptionAtBottom &&
          footer.bottomDescription &&
          el("p", {
            class: "sf-desc",
            text: footer.bottomDescription,
          }),

        row
      )
    );
  }

  // --------------------------------------------------
  // BUILD FORM PAGES
  // --------------------------------------------------

  function build() {
    ctx.values = {};
    ctx.checks = {};
    ctx.otherText = {};

    nodes = pages.map((page, index) =>
      el(
        "div",
        {
          class: "preview-page",
          "data-page": page.id,
        },

        renderHeader(
          page.useCustomHeader === true
            ? page.header
            : data.header,
          pages,
          index
        ),

        renderRows(page, ctx),

        footerFor(page, index)
      )
    );

    content.replaceChildren(...nodes);

    showPage(0);
  }

  // --------------------------------------------------
  // SUCCESS MESSAGE
  // --------------------------------------------------

  function success() {
    const closeButton = button({
      class: "after-submit-preview__close",
      text: "×",
      "aria-label": "Close success message",
      onclick: () => box.remove(),
    });

    closeButton.type = "button";

    const box = el(
      "div",
      {
        class: "after-submit-preview",
        role: "status",
      },

      closeButton,

      el("h3", {
        text: afterSubmit.title || "Thank you!",
      }),

      el(
        "div",
        {
          class: "after-submit-preview__message",
        },
        safeHTML(
          afterSubmit.message ||
          "Your form has been submitted successfully."
        )
      )
    );

    return box;
  }

  // --------------------------------------------------
  // SUBMIT FORM
  // --------------------------------------------------

  async function submit(trigger) {
    if (sending) return;

    content
      .querySelectorAll(".sf-submit-error,.sf-success")
      .forEach((n) => n.remove());

    const results = nodes.map(showErrors);
    const invalid = results.indexOf(false);

    if (invalid !== -1) {
      showPage(invalid);
      return;
    }

    sending = true;
    trigger.disabled = true;

    try {
      const response = await fetch(submitUrl(formId), {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },

        body: JSON.stringify({
          answers: Object.fromEntries(
            Object.entries(ctx.values).map(([key, value]) => {
              const typed = ctx.otherText[key] || "";

              if (value === "__other__") {
                return [key, typed];
              }

              return [
                key,
                Array.isArray(value)
                  ? value.map((v) =>
                      v === "__other__" ? typed : v
                    )
                  : value,
              ];
            })
          ),
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to submit the form."
        );
      }

      const action = afterSubmit.action || "clear_form";

      if (action === "redirect") {
        const url = new URL(
          String(afterSubmit.redirectUrl || "").trim()
        );

        if (["http:", "https:"].includes(url.protocol)) {
          window.location.assign(url.href);
        }
      } else if (action === "hide_form") {
        content.replaceChildren(success());
      } else {
        build();

        const footer = nodes[0].querySelector(".sf-footer");

        if (footer) {
          footer.before(success());
        } else {
          nodes[0].append(success());
        }
      }
    } catch (error) {
      console.error("SyncForm submit failed:", error);

      trigger.before(
        el("div", {
          class: "sf-error sf-submit-error",
          role: "alert",
          text: error.message,
        })
      );
    } finally {
      sending = false;
      trigger.disabled = false;
    }
  }

  // NATIVE FORM SUBMISSION
  formElement.addEventListener("submit", (event) => {
    event.preventDefault();

    const trigger =
      event.submitter ||
      formElement.querySelector('button[type="submit"]');

    if (trigger) {
      submit(trigger);
    }
  });

  // --------------------------------------------------
  // BUILD INITIAL FORM
  // --------------------------------------------------

  build();

  // --------------------------------------------------
  // FORM IMAGE
  // --------------------------------------------------

  const imageUrl =
    look.formImage?.url ||
    (typeof look.formImage === "string"
      ? look.formImage
      : "");

  const image =
    position !== "none" &&
    imageUrl &&
    el(
      "div",
      {
        class: "live-preview__image",
      },
      el("img", {
        src: imageUrl,
        alt: look.formImage?.alt || "Form image",
      })
    );

  // Image and content both remain inside the actual form.
  const data_ = el(
    "div",
    {
      class: "live-preview__data",
    },
    el(
      "div",
      {
        class:
          `live-preview__image-layout live-preview__image-layout--${position} ${
            image
              ? "live-preview__image-layout--has-image"
              : ""
          }`,
      },

      position !== "right" && image,

      content,

      position === "right" && image
    )
  );

  // --------------------------------------------------
  // BACKGROUND IMAGE
  // --------------------------------------------------

  const backgroundImageUrl =
    look.backgroundImage?.url ||
    (typeof look.backgroundImage === "string"
      ? look.backgroundImage
      : "");

  if (backgroundImageUrl) {
    data_.classList.add(
      "live-preview__data--has-background-image"
    );

    data_.style.backgroundImage =
      `url(${JSON.stringify(backgroundImageUrl)})`;

    data_.style.backgroundSize = "cover";

    data_.style.backgroundPosition = {
      top: "center top",
      bottom: "center bottom",
    }[look.backgroundPosition] || "center center";
  }

  formElement.append(data_);

  // --------------------------------------------------
  // FORM BODY
  // --------------------------------------------------

  const body = el(
    "div",
    {
      class: "live-preview__body",
    },
    formElement
  );

  root.append(body);

  // --------------------------------------------------
  // POPUP AND FLOATING LAYOUTS
  // --------------------------------------------------

  if (layout === "popup" || layout === "float") {
    const floating = layout === "float";

    const style = floating
      ? "floating"
      : look.popupButtonStyle || "floating";

    const place =
      (floating
        ? look.floatingButtonPosition
        : look.popupButtonPosition) || "bottom-right";

    const text = floating
      ? look.floatingButtonText
      : look.popupButtonText;

    const iconName = floating
      ? look.floatingButtonIcon
      : look.popupButtonIcon;

    const open = (state) =>
      root.classList.toggle(
        "live-preview--popup-open",
        state
      );

    body.addEventListener("click", (e) => {
      if (e.target === body) open(false);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") open(false);
    });

    const closeButton = button({
      class: "preview-popup-close",
      text: "×",
      "aria-label": "Close",
      onclick: () => open(false),
    });

    closeButton.type = "button";

    formElement.prepend(closeButton);

    const launch = button(
      {
        class:
          `preview-popup-button preview-popup-button--${style} preview-popup-button--${place} ${
            text
              ? "preview-popup-button--has-text"
              : ""
          }`,
        "aria-label": text || "Open form",
        onclick: () => open(),
      },

      icon(iconName) || icon("EmailIcon"),

      text && el("span", { text })
    );

    // Popup launcher is outside the form to prevent
    // accidental form submission.
    launch.type = "button";

    if (style === "inline") {
      root.prepend(
        el(
          "div",
          {
            class:
              `preview-popup-button-inline preview-popup-button-inline--${place}`,
          },
          launch
        )
      );
    } else {
      root.append(launch);
    }
  }

  container.replaceChildren(root);
}

// --------------------------------------------------
// LOAD AND INITIALIZE
// --------------------------------------------------
