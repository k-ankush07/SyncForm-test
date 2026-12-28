import {
  el,
  button,
  icon,
  addAsset,
  shouldRender,
  rich,
  safeHTML,
} from "./formHelpers.js";
import { renderField } from "./fieldRenderer.js";
import { submitUrl } from "./formService.js";

function renderRows(page, ctx) {
  const box = el("div", { class: "preview-standalone-elements" });
  const roots = (page.rootElements || []).filter(shouldRender);
  const standalone = (e) => {
    const node = renderField(e, ctx);
    const width = Math.min(100, Math.max(1, Number(e.columnWidth) || 100));
    node.style.width = `${width}%`;
    return node;
  };
  const rendered = new Set();

  (page.rows || []).filter((row) => row.visible !== false).forEach((row) => {
    const items = [
      ...(row.fields || []).map((e) => ({ e, key: `field-${e.id}` })),
      ...(row.elements || []).map((e) => ({ e, key: `element-${e.id}` })),
    ].filter(({ e }) => shouldRender(e));

    const order = row.itemOrder || [];
    const rank = (key) => (order.indexOf(key) === -1 ? Infinity : order.indexOf(key));

    items.sort((a, b) => (rank(a.key) === rank(b.key) ? 0 : rank(a.key) - rank(b.key)));

    if (!items.length) return;

    rendered.add(String(row.id));

    roots.filter((e) => String(e.insertBeforeRowId) === String(row.id))
      .forEach((e) => box.append(standalone(e)));

    box.append(
      el("div", { class: "preview-row" },
        el("div", { class: "preview-row-grid" },
          items.map(({ e }) => {
            const node = renderField(e, ctx);
            const width = Math.min(100, Math.max(1, Number(e.columnWidth) || 100));
            node.style.setProperty("--element-column-width", `${width}%`);
            return node;
          })
        )
      )
    );

    roots.filter((e) => String(e.insertAfterRowId) === String(row.id))
      .forEach((e) => box.append(standalone(e)));
  });

  roots.filter((e) => {
    const anchor = e.insertBeforeRowId || e.insertAfterRowId;
    return !anchor || !rendered.has(String(anchor));
  }).forEach((e) => box.append(standalone(e)));

  return el("div", { class: "preview-root-drop-area" }, box);
}

function renderHeader(header, pages, index) {
  if (!header || header.visible === false || header.showHeader === false) return null;

  const sizes = { h1: 36, h2: 30, h3: 24, h4: 20, h5: 18, h6: 16 };
  const tag = sizes[String(header.headingTag).toLowerCase()]
    ? String(header.headingTag).toLowerCase()
    : "h2";

  const box = el("div", { css: "width:100%;color:var(--scheme-text)" });
  box.style.textAlign = header.alignment || "left";

  const heading = el(tag, {
    text: header.title || "Contact us",
    css: "margin:0;font-weight:100;line-height:1.3",
  });

  heading.style.fontSize = `${Number(header.headingFontSize) || sizes[tag]}px`;
  heading.style.color = header.headingColor || "var(--scheme-text)";
  box.append(heading);

  if (header.description) {
    const description = rich(header.description);
    description.style.marginTop = "8px";
    box.append(description);
  }

  // Simple stand-in for FormProgressIndicator.jsx
  if (pages.length > 1) {
    box.append(
      el("div", {
        class: "sf-desc",
        text: `Step ${index + 1} of ${pages.length}`,
      })
    );
  }

  return el("div", {
    class: "preview-element preview-fixed-element",
    css: "margin-bottom:10px",
  }, box);
}

// ------------------------------------------------------------------
// COMPLETE FORM
// ------------------------------------------------------------------

export function renderForm(container, form, formId) {
  const data = form.formData || {};
  const look = data.formAppearance || {};
  const afterSubmit = data.afterSubmit || form.afterSubmit || {};
  const pages = (data.pages || []).filter((p) => p.visible !== false);

  const fieldStyle = look.fieldStyle || "material-filled";
  const layout = look.formLayout || "inline";
  const font = String(look.fontFamily || "Roboto").replace(/["';{}<>]/g, "");

  if (!pages.length) {
    container.replaceChildren(
      el("p", {
        class: "sf-error",
        text: "This form has no visible pages.",
      })
    );
    return;
  }

  addAsset("link", {
    rel: "stylesheet",
    href: `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, "+")}:wght@100;400;500;600&display=swap`,
  });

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

  // Colours. Custom schemes from getActiveColorScheme.js are not included.
  const sage = look.colorScheme === "sage";
  const isDefault = !look.colorScheme || look.colorScheme === "default";

  const scheme = {
    bg: "#ffffff",
    text: "#303030",
    btn: sage ? "#2E4E49" : "#303030",
    label: "#ffffff",
    outline: sage ? "#2E4E49" : "#303030",
    input: isDefault ? "#ECECEC" : "#F6F6F7",
  };

  const vars = {
    "--scheme-background": scheme.bg,
    "--scheme-text": scheme.text,
    "--scheme-button": scheme.btn,
    "--scheme-button-label": scheme.label,
    "--scheme-outline-button": scheme.outline,
    "--scheme-input-background": scheme.input,
  };

  Object.entries(vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  const formWidth = Number(look.formWidth) || 600;

  root.style.setProperty("--form-width", `${formWidth}px`);

  root.style.setProperty(
    "--form-image-width",
    `${Math.min(394, Math.max(1, ((Number(look.imageWidth) || 40) * formWidth) / 100))}px`
  );

  const ctx = {
    values: {},
    checks: {},
    otherText: {},
  };

  let current = 0;

  const content = el("div", {
    class: "live-preview__content",
  });

  const formElement = el("div", {
    class: "live-preview__form",
    role: "form",
  });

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

    first?.scrollIntoView({ block: "nearest" });

    return !first;
  }

  let nodes = [];

  const showPage = (index) => {
    current = index;

    nodes.forEach((node, i) => {
      node.hidden = i !== current;
    });
  };

  function footerFor(page, index) {
    const footer = page.useCustomFooter === true
      ? page.footer
      : data.footer;

    if (!footer || footer.visible === false) return null;

    const make = (text, onclick) => {
      const node = button({
        class: "preview-footer-button",
        text,
        onclick,
        style: "background-color:var(--scheme-button);color:var(--scheme-button-label);width:auto",
      });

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
        css: "display:flex;flex-wrap:wrap;gap:8px;width:100%;align-items:center",
      },

      index > 0 && make(
        footer.previousText || "Previous",
        () => showPage(current - 1)
      ),

      !last && make(
        footer.nextText || "Next",
        () => {
          if (showErrors(nodes[current])) {
            showPage(current + 1);
          }
        }
      ),

      last && make(
        footer.submitText || "Send message",
        (e) => submit(e.currentTarget)
      ),

      footer.showResetButton && make(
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
        footer.text && el("p", { text: footer.text }),
        footer.content && rich(footer.content),
        footer.showDescriptionAtBottom && footer.bottomDescription &&
          el("p", {
            class: "sf-desc",
            text: footer.bottomDescription,
          }),
        row
      )
    );
  }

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
          page.useCustomHeader === true ? page.header : data.header,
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

  function success() {
    const box = el(
      "div",
      {
        class: "after-submit-preview",
        role: "status",
      },

      button({
        class: "after-submit-preview__close",
        text: "×",
        "aria-label": "Close success message",
        onclick: () => box.remove(),
      }),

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

  let sending = false;

  async function submit(trigger) {
    if (sending) return;

    content.querySelectorAll(".sf-submit-error,.sf-success")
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
                  ? value.map((v) => (v === "__other__" ? typed : v))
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

        // Show on the last page's position: above the first page footer.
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

  build();

  // Images
  const imageUrl = look.formImage?.url ||
    (typeof look.formImage === "string" ? look.formImage : "");

  const image = position !== "none" && imageUrl &&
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

  const data_ = el(
    "div",
    {
      class: "live-preview__data",
    },
    el(
      "div",
      {
        class: `live-preview__image-layout live-preview__image-layout--${position} ${image ? "live-preview__image-layout--has-image" : ""}`,
      },
      position !== "right" && image,
      content,
      position === "right" && image
    )
  );

  const background = look.backgroundImage?.url ||
    (typeof look.backgroundImage === "string" ? look.backgroundImage : "");

  if (background) {
    data_.classList.add("live-preview__data--has-background-image");
    data_.style.backgroundImage = `url(${JSON.stringify(background)})`;
    data_.style.backgroundSize = "cover";

    data_.style.backgroundPosition = {
      top: "center top",
      bottom: "center bottom",
    }[look.backgroundPosition] || "center center";
  }

  formElement.append(data_);

  const body = el(
    "div",
    {
      class: "live-preview__body",
    },
    formElement
  );

  root.append(body);

  // Popup and floating layouts
  if (layout === "popup" || layout === "float") {
    const floating = layout === "float";
    const style = floating ? "floating" : look.popupButtonStyle || "floating";

    const place = (floating
      ? look.floatingButtonPosition
      : look.popupButtonPosition) || "bottom-right";

    const text = floating
      ? look.floatingButtonText
      : look.popupButtonText;

    const iconName = floating
      ? look.floatingButtonIcon
      : look.popupButtonIcon;

    const open = (state) =>
      root.classList.toggle("live-preview--popup-open", state);

    body.addEventListener("click", (e) => {
      if (e.target === body) open(false);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") open(false);
    });

    formElement.prepend(
      button({
        class: "preview-popup-close",
        text: "×",
        "aria-label": "Close",
        onclick: () => open(false),
      })
    );

    const launch = button(
      {
        class: `preview-popup-button preview-popup-button--${style} preview-popup-button--${place} ${text ? "preview-popup-button--has-text" : ""}`,
        "aria-label": text || "Open form",
        onclick: () => open(),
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

  container.replaceChildren(root);
}

// ------------------------------------------------------------------
// LOAD AND INITIALIZE
// ------------------------------------------------------------------