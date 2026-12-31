import {
  el,
  button,
  icon,
  shouldRender,
  rich,
  safeHTML,
  loadFont,
  getStorefrontColorScheme,
  updateProgress,
  getColumnWidth,
  getRowItems,
  getImageUrl,
  showFieldErrors,
  buildAnswers,
  postAnswers,
} from "./formHelpers.js";
import { renderField } from "./fieldRenderer.js";
import { submitUrl } from "./formService.js";

// --------------------------------------------------
// ROWS
// --------------------------------------------------

function renderRows(page, ctx) {
  const box = el("div", { class: "preview-standalone-elements" });

  const roots = (page.rootElements || []).filter(shouldRender);

  const appendStandalone = (element) => {
    const node = renderField(element, ctx);

    node.style.width = `${getColumnWidth(element)}%`;
    box.append(node);
  };

  const renderColumn = (item) => {
    const node = renderField(item, ctx);

    node.style.setProperty(
      "--element-column-width",
      `${getColumnWidth(item)}%`
    );

    return node;
  };

  const rendered = new Set();

  (page.rows || [])
    .filter((row) => row.visible !== false)
    .forEach((row) => {
      const items = getRowItems(row);

      if (!items.length) return;

      rendered.add(String(row.id));

      roots
        .filter((e) => String(e.insertBeforeRowId) === String(row.id))
        .forEach(appendStandalone);

      box.append(
        el(
          "div",
          { class: "preview-row" },
          el("div", { class: "preview-row-grid" }, items.map(renderColumn))
        )
      );

      roots
        .filter((e) => String(e.insertAfterRowId) === String(row.id))
        .forEach(appendStandalone);
    });

  // Elements with no anchor, or whose anchor row was not rendered.
  roots
    .filter((e) => {
      const anchor = e.insertBeforeRowId || e.insertAfterRowId;

      return !anchor || !rendered.has(String(anchor));
    })
    .forEach(appendStandalone);

  return el("div", { class: "preview-root-drop-area" }, box);
}

// --------------------------------------------------
// PROGRESS INDICATOR
// --------------------------------------------------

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
// HEADER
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
// FOOTER
// --------------------------------------------------

function renderFooter(footer, { index, total, onPrevious, onNext, onReset }) {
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

    if (footer.fullWidthButton) node.style.width = "100%";

    if (footer.buttonBackgroundColor) {
      node.style.background = footer.buttonBackgroundColor;
    }

    if (footer.buttonTextColor) node.style.color = footer.buttonTextColor;

    return node;
  };

  const last = index === total - 1;

  const row = el(
    "div",
    {
      css: "display:flex;flex-wrap:wrap;gap:8px;width:100%;align-items:center",
    },
    index > 0 && make(footer.previousText || "Previous", onPrevious),
    !last && make(footer.nextText || "Next", onNext),
    last && make(footer.submitText || "Send message", undefined, "submit"),
    footer.showResetButton &&
      make(footer.resetButtonText || "Reset", onReset)
  );

  if (footer.fullWidthButton) {
    row.style.flexDirection = "column";
    row.style.alignItems = "stretch";
  } else {
    row.style.justifyContent =
      { center: "center", right: "flex-end" }[footer.buttonAlignment] ||
      "flex-start";
  }

  return el(
    "div",
    {
      class: "preview-element preview-fixed-element sf-footer",
      css: "margin-top:10px",
    },
    el(
      "div",
      { class: "sf-stack", css: "gap:12px" },
      footer.text && el("p", { text: footer.text }),
      footer.content && rich(footer.content),
      footer.showDescriptionAtBottom &&
        footer.bottomDescription &&
        el("p", { class: "sf-desc", text: footer.bottomDescription }),
      row
    )
  );
}

// --------------------------------------------------
// SUCCESS MESSAGE
// --------------------------------------------------

function renderSuccess(afterSubmit) {
  // const closeButton = button({
  //   class: "after-submit-preview__close",
  //   text: "×",
  //   "aria-label": "Close success message",
  //   onclick: () => box.remove(),
  // });

  // Get discount code from saved form settings.
  const discountCode = String(afterSubmit?.discount || "").trim();

  // Create discount component only when a code exists.
  let discountNode = null;

  if (discountCode) {
    const codeText = el("span", {
      class: "after-submit-discount__code",
      text: discountCode,
    });

    const copyButton = button({
      class: "after-submit-discount__copy",
      "aria-label": "Copy discount code",
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(discountCode);

          copyButton.replaceChildren(icon("CheckIcon"));
          copyButton.setAttribute("aria-label", "Discount code copied");

          setTimeout(() => {
            copyButton.replaceChildren(icon("ClipboardIcon"));
            copyButton.setAttribute("aria-label", "Copy discount code");
          }, 2000);
        } catch (error) {
          console.error("Failed to copy discount code:", error);
          copyButton.setAttribute("aria-label", "Copy failed");
        }
      },
    });

    copyButton.type = "button";
    copyButton.append(icon("ClipboardIcon"));

    discountNode = el(
      "div",
      {
        class: "after-submit-discount",
      },
      codeText,
      copyButton
    );
  }

  const box = el(
    "div",
    {
      class: "after-submit-preview",
      role: "status",
    },
    el("h3", {
      text: afterSubmit.title || "Thank you!",
    }),

    // Discount code appears between title and message.
    discountNode,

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
// ROOT, THEME AND IMAGES
// --------------------------------------------------

function renderRoot(look, font) {
  const root = el("div", {
    class: [
      "live-preview",
      "live-preview--customer",
      `live-preview--${look.theme || "classic"}`,
      `live-preview--layout-${look.formLayout || "inline"}`,
      `live-preview--color-${look.colorScheme || "default"}`,
      `live-preview--field-${look.fieldStyle || "material-filled"}`,
      `live-preview--text-${look.textSize || "medium"}`,
      `live-preview--image-${look.imagePosition || "none"}`,
      look.cardStyle ? "live-preview--card" : "",
    ].join(" "),
  });

  const scheme = getStorefrontColorScheme(look);
  const formWidth = Number(look.formWidth) || 600;
  const imageWidth = Math.min(
    394,
    Math.max(1, ((Number(look.imageWidth) || 40) * formWidth) / 100)
  );

  root.style.fontFamily = `"${font}", sans-serif`;

  Object.entries({
    "--scheme-background": scheme.background,
    "--scheme-text": scheme.text,
    "--scheme-button": scheme.button,
    "--scheme-button-label": scheme.buttonLabel,
    "--scheme-outline-button": scheme.outlineButton,
    "--scheme-input-background": scheme.input,
    "--form-width": `${formWidth}px`,
    "--form-image-width": `${imageWidth}px`,
  }).forEach(([key, value]) => root.style.setProperty(key, value));

  return root;
}

function renderFormData(look, content) {
  const position = look.imagePosition || "none";
  const imageUrl = getImageUrl(look.formImage);

  const image =
    position !== "none" &&
    imageUrl &&
    el(
      "div",
      { class: "live-preview__image" },
      el("img", { src: imageUrl, alt: look.formImage?.alt || "Form image" })
    );

  const wrapper = el(
    "div",
    { class: "live-preview__data" },
    el(
      "div",
      {
        class: `live-preview__image-layout live-preview__image-layout--${position} ${
          image ? "live-preview__image-layout--has-image" : ""
        }`,
      },
      position !== "right" && image,
      content,
      position === "right" && image
    )
  );

  const backgroundUrl = getImageUrl(look.backgroundImage);

  if (backgroundUrl) {
    wrapper.classList.add("live-preview__data--has-background-image");
    wrapper.style.backgroundImage = `url(${JSON.stringify(backgroundUrl)})`;
    wrapper.style.backgroundSize = "cover";
    wrapper.style.backgroundPosition =
      { top: "center top", bottom: "center bottom" }[look.backgroundPosition] ||
      "center center";
  }

  return wrapper;
}

// --------------------------------------------------
// POPUP AND FLOATING LAYOUTS
// --------------------------------------------------

function setupPopup({ root, body, formElement, look }) {
  const floating = look.formLayout === "float";

  const style = floating
    ? "floating"
    : look.popupButtonStyle || "floating";

  const place =
    (floating
      ? look.floatingButtonPosition
      : look.popupButtonPosition) || "bottom-right";

  const text = floating ? look.floatingButtonText : look.popupButtonText;
  const iconName = floating ? look.floatingButtonIcon : look.popupButtonIcon;

  const toggle = (state) =>
    root.classList.toggle("live-preview--popup-open", state);

  body.addEventListener("click", (e) => {
    if (e.target === body) toggle(false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") toggle(false);
  });

  formElement.prepend(
    button({
      class: "preview-popup-close",
      text: "×",
      "aria-label": "Close",
      onclick: () => toggle(false),
    })
  );

  // The launcher sits outside the form to prevent accidental submission.
  const launch = button(
    {
      class: `preview-popup-button preview-popup-button--${style} preview-popup-button--${place} ${
        text ? "preview-popup-button--has-text" : ""
      }`,
      "aria-label": text || "Open form",
      onclick: () => toggle(),
    },
    icon(iconName) || icon("EmailIcon"),
    text && el("span", { text })
  );

  if (style === "inline") {
    root.prepend(
      el(
        "div",
        {
          class: `preview-popup-button-inline preview-popup-button-inline--${place}`,
        },
        launch
      )
    );
  } else {
    root.append(launch);
  }
}

// --------------------------------------------------
// COMPLETE FORM
// --------------------------------------------------

export function renderForm(container, form, formId) {
  const data = form.formData || {};
  const look = data.formAppearance || {};
  const afterSubmit = data.afterSubmit || form.afterSubmit || {};
  const pages = (data.pages || []).filter((p) => p.visible !== false);

  if (!pages.length) {
    container.replaceChildren(
      el("p", { class: "sf-error", text: "This form has no visible pages." })
    );

    return;
  }

  const font = String(look.fontFamily || "Roboto").replace(/["';{}<>]/g, "");

  // Load Google Fonts inside Shadow DOM. System fonts are skipped.
  loadFont(container, font);

  const ctx = { values: {}, checks: {}, otherText: {} };
  const content = el("div", { class: "live-preview__content" });

  let current = 0;
  let nodes = [];
  let sending = false;

  const validate = (pageNode) => showFieldErrors(pageNode, ctx.checks);

  // ---------- Navigation ----------

  function showPage(index) {
    const previous = current;

    current = Math.max(0, Math.min(index, nodes.length - 1));

    nodes.forEach((node, i) => {
      node.hidden = i !== current;

      const progress = node.querySelector(".form-progress");

      if (progress) updateProgress(progress, current, previous);
    });
  }

  // ---------- Pages ----------

  function build() {
    ctx.values = {};
    ctx.checks = {};
    ctx.otherText = {};

    nodes = pages.map((page, index) =>
      el(
        "div",
        { class: "preview-page", "data-page": page.id },
        renderHeader(
          page.useCustomHeader === true ? page.header : data.header,
          pages,
          index
        ),
        renderRows(page, ctx),
        renderFooter(
          page.useCustomFooter === true ? page.footer : data.footer,
          {
            index,
            total: pages.length,
            onPrevious: () => showPage(current - 1),
            onNext: () => {
              if (validate(nodes[current])) showPage(current + 1);
            },
            onReset: build,
          }
        )
      )
    );

    content.replaceChildren(...nodes);
    showPage(0);
  }

  // ---------- Submission ----------

  function handleSuccess() {
    const action = afterSubmit.action || "clear_form";

    if (action === "redirect") {
      const url = new URL(String(afterSubmit.redirectUrl || "").trim());

      if (["http:", "https:"].includes(url.protocol)) {
        window.location.assign(url.href);
      }

      return;
    }

    const message = renderSuccess(afterSubmit);

    if (action === "hide_form") {
      content.replaceChildren(message);
      return;
    }

    build();

    const footer = nodes[0].querySelector(".sf-footer");

    if (footer) footer.after(message);
    else nodes[0].append(message);
  }

  async function submit(trigger) {
    if (sending) return;

    content
      .querySelectorAll(".sf-submit-error,.after-submit-preview")
      .forEach((n) => n.remove());

    const invalid = nodes.map(validate).indexOf(false);

    if (invalid !== -1) {
      showPage(invalid);
      return;
    }

    sending = true;
    trigger.disabled = true;

    try {
      await postAnswers(
        submitUrl(formId),
        buildAnswers(ctx.values, ctx.otherText)
      );

      handleSuccess();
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

  // ---------- Assembly ----------

  const root = renderRoot(look, font);
  const formElement = el("form", { class: "live-preview__form" });

  formElement.noValidate = true;

  formElement.addEventListener("submit", (event) => {
    event.preventDefault();

    const trigger =
      event.submitter ||
      formElement.querySelector('button[type="submit"]');

    if (trigger) submit(trigger);
  });

  build();

  formElement.append(renderFormData(look, content));

  const body = el("div", { class: "live-preview__body" }, formElement);

  root.append(body);

  if (look.formLayout === "popup" || look.formLayout === "float") {
    setupPopup({ root, body, formElement, look });
  }

  container.replaceChildren(root);
}