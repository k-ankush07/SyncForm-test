
(() => {
  // Prevent duplicate initialization.
  if (window.SyncFormInitialized) return;
  window.SyncFormInitialized = true;

  const processedContainers = new WeakSet();
  const formRequests = new Map();

  // --------------------------------------------------
  // 1. BASIC STYLES
  // --------------------------------------------------

  function addStyles() {
    if (document.getElementById("syncform-styles")) return;

    const style = document.createElement("style");
    style.id = "syncform-styles";

    style.textContent = `
      .syncform-rendered {
        width: 100%;
        max-width: 100%;
        margin: 0 auto;
        font-family: Arial, sans-serif;
        color: #303030;
      }

      .syncform-rendered,
      .syncform-rendered * {
        box-sizing: border-box;
      }

      .syncform-header {
        margin-bottom: 24px;
      }

      .syncform-header h2 {
        margin: 0 0 10px;
        font-size: 26px;
        font-weight: 600;
      }

      .syncform-header p {
        margin: 0;
        color: #666;
        line-height: 1.5;
      }

      .syncform-row {
        display: flex;
        flex-wrap: wrap;
        gap: 16px;
        margin-bottom: 18px;
      }

      .syncform-field {
        min-width: 0;
        flex: 0 0 100%;
      }

      .syncform-field label {
        display: block;
        margin-bottom: 7px;
        font-size: 14px;
        font-weight: 500;
      }

      .syncform-field input,
      .syncform-field select,
      .syncform-field textarea {
        width: 100%;
        min-height: 44px;
        padding: 11px 12px;
        border: 1px solid #d1d5db;
        border-radius: 6px;
        background: #fff;
        color: #303030;
        font: inherit;
      }

      .syncform-field textarea {
        min-height: 110px;
        resize: vertical;
      }

      .syncform-field input:focus,
      .syncform-field select:focus,
      .syncform-field textarea:focus {
        outline: 2px solid #647b70;
        outline-offset: 1px;
      }

      .syncform-description {
        display: block;
        margin-top: 6px;
        color: #777;
        font-size: 13px;
      }

      .syncform-choice {
        display: flex !important;
        align-items: center;
        gap: 8px;
        margin: 8px 0 !important;
        font-weight: 400 !important;
      }

      .syncform-choice input {
        width: auto;
        min-height: auto;
      }

      .syncform-footer {
        margin-top: 24px;
      }

      .syncform-footer-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .syncform-button {
        padding: 12px 22px;
        border: 0;
        border-radius: 6px;
        background: #303030;
        color: white;
        font-size: 14px;
        cursor: pointer;
      }

      .syncform-button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .syncform-secondary {
        background: #eeeeee;
        color: #303030;
      }

      .syncform-status {
        margin-top: 14px;
        font-size: 14px;
      }

      .syncform-error {
        color: #b42318;
      }

      .syncform-success {
        color: #26734d;
      }

      @media (max-width: 600px) {
        .syncform-rendered {
          width: 100%;
        }
      }
    `;

    document.head.appendChild(style);
  }

  // --------------------------------------------------
  // 2. FETCH FORM
  // --------------------------------------------------

  async function fetchForm(formId) {
    if (!formRequests.has(formId)) {
      const request = fetch(
        `/apps/syncform/forms/${encodeURIComponent(formId)}`
      )
        .then(async (response) => {
          const result = await response.json();

          if (!response.ok || !result.success) {
            throw new Error(
              result.message || "Unable to load form."
            );
          }

          return result.form;
        })
        .catch((error) => {
          formRequests.delete(formId);
          throw error;
        });

      formRequests.set(formId, request);
    }

    return formRequests.get(formId);
  }

  // --------------------------------------------------
  // 3. HELPER FUNCTIONS
  // --------------------------------------------------

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined) {
      element.textContent = text;
    }

    return element;
  }

  function getOptions(options = []) {
    return options.map((option) => {
      if (typeof option === "object" && option !== null) {
        return {
          label: String(option.label ?? option.value ?? ""),
          value: String(option.value ?? option.label ?? ""),
        };
      }

      return {
        label: String(option),
        value: String(option),
      };
    });
  }

  function getOrderedFields(row) {
    const fields = row.fields || [];
    const itemOrder = row.itemOrder || [];

    if (!itemOrder.length) return fields;

    const orderMap = new Map(
      itemOrder.map((item, index) => [
        item.replace(/^field-/, ""),
        index,
      ])
    );

    return [...fields].sort((a, b) => {
      const aIndex = orderMap.get(a.id) ?? Infinity;
      const bIndex = orderMap.get(b.id) ?? Infinity;

      return aIndex - bIndex;
    });
  }

  // --------------------------------------------------
  // 4. RENDER INDIVIDUAL FIELD
  // --------------------------------------------------

  function renderField(field) {
    if (!field || field.visible === false) return null;

    const wrapper = createElement("div", "syncform-field");

    const fieldId = `syncform-${String(field.id || Math.random()).replace(/[^a-zA-Z0-9_-]/g, "")}`;

    if (field.customClass) {
      field.customClass
        .split(/\s+/)
        .filter((className) => /^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(className))
        .forEach((className) => wrapper.classList.add(className));
    }

    // Respect field width.
    const width = Number(field.columnWidth);

    if (Number.isFinite(width) && width > 0) {
      wrapper.style.flexBasis = `${Math.min(width, 100)}%`;
    }

    const type = field.type || "text";
    const labelText = field.label || "";
    const required = field.required === true;

    // Add label.
    if (!field.hideLabel && labelText) {
      const label = createElement("label", "", labelText);
      label.htmlFor = fieldId;
      wrapper.appendChild(label);
    }

    let input;

    // TEXTAREA
    if (type === "textarea") {
      input = document.createElement("textarea");

      input.placeholder = field.placeholder || "";
      input.value = field.defaultValue || "";
      input.id = fieldId;
      input.required = required;

      wrapper.appendChild(input);
    }

    // SELECT / DROPDOWN / COUNTRY
    else if (
      ["select", "dropdown", "country"].includes(type)
    ) {
      input = document.createElement("select");
      input.id = fieldId;
      input.required = required;

      const placeholder = createElement(
        "option",
        "",
        field.placeholder || "Select an option"
      );

      placeholder.value = "";
      input.appendChild(placeholder);

      getOptions(field.options).forEach((option) => {
        const optionElement = createElement(
          "option",
          "",
          option.label
        );

        optionElement.value = option.value;
        input.appendChild(optionElement);
      });

      if (field.defaultValue) {
        input.value = field.defaultValue;
      }

      wrapper.appendChild(input);
    }

    // RADIO BUTTONS
    else if (type === "radio") {
      getOptions(field.options).forEach((option, index) => {
        const choiceLabel = createElement(
          "label",
          "syncform-choice"
        );

        const radio = document.createElement("input");

        radio.type = "radio";
        radio.name = `syncform-${field.id}`;
        radio.value = option.value;
        radio.id = `${fieldId}-${index}`;
        radio.required = required;

        if (field.defaultValue === option.value) {
          radio.checked = true;
        }

        choiceLabel.append(radio, document.createTextNode(option.label));
        wrapper.appendChild(choiceLabel);
      });
    }

    // CHECKBOX
    else if (type === "checkbox") {
      input = document.createElement("input");

      input.type = "checkbox";
      input.id = fieldId;
      input.required = required;
      input.checked = Boolean(field.defaultValue);

      const choiceLabel = createElement(
        "label",
        "syncform-choice"
      );

      choiceLabel.append(
        input,
        document.createTextNode(labelText || field.placeholder || "Yes")
      );

      wrapper.appendChild(choiceLabel);
    }

    // MULTIPLE CHECKBOXES
    else if (type === "checkboxes") {
      getOptions(field.options).forEach((option, index) => {
        const choiceLabel = createElement(
          "label",
          "syncform-choice"
        );

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.name = `syncform-${field.id}`;
        checkbox.value = option.value;
        checkbox.id = `${fieldId}-${index}`;

        choiceLabel.append(
          checkbox,
          document.createTextNode(option.label)
        );

        wrapper.appendChild(choiceLabel);
      });
    }

    // FILE
    else if (type === "file" || type === "image") {
      input = document.createElement("input");

      input.type = "file";
      input.id = fieldId;
      input.required = required;

      wrapper.appendChild(input);
    }

    // COMMON INPUT TYPES
    else {
      input = document.createElement("input");

      const inputTypes = {
        email: "email",
        phone: "tel",
        number: "number",
        date: "date",
        time: "time",
        url: "url",
        first_name: "text",
        last_name: "text",
        name: "text",
        country: "text",
      };

      input.type = inputTypes[type] || "text";
      input.id = fieldId;
      input.placeholder = field.placeholder || "";
      input.value = field.defaultValue || "";
      input.required = required;

      wrapper.appendChild(input);
    }

    // Description.
    if (field.description) {
      const description = createElement(
        "small",
        "syncform-description",
        field.description
      );

      wrapper.appendChild(description);
    }

    return wrapper;
  }

  // --------------------------------------------------
  // 5. RENDER ROWS AND ROOT ELEMENTS
  // --------------------------------------------------

  function renderPageContent(page, pageContainer) {
    const rows = page.rows || [];
    const rootElements = page.rootElements || [];

    const rootElementsByRow = new Map();

    rootElements.forEach((field) => {
      const rowId = field.insertAfterRowId;

      if (!rootElementsByRow.has(rowId)) {
        rootElementsByRow.set(rowId, []);
      }

      rootElementsByRow.get(rowId).push(field);
    });

    function appendFields(fields, rowContainer) {
      fields.forEach((field) => {
        const fieldElement = renderField(field);

        if (fieldElement) {
          rowContainer.appendChild(fieldElement);
        }
      });
    }

    rows.forEach((row) => {
      const rowContainer = createElement(
        "div",
        "syncform-row"
      );

      appendFields(getOrderedFields(row), rowContainer);

      if (rowContainer.children.length) {
        pageContainer.appendChild(rowContainer);
      }

      // Render root elements after their configured row.
      const rootFields = rootElementsByRow.get(row.id) || [];

      if (rootFields.length) {
        const rootRow = createElement(
          "div",
          "syncform-row"
        );

        appendFields(rootFields, rootRow);

        if (rootRow.children.length) {
          pageContainer.appendChild(rootRow);
        }

        rootElementsByRow.delete(row.id);
      }
    });

    // Render root elements without a matching row at the end.
    rootElementsByRow.forEach((fields) => {
      const rowContainer = createElement(
        "div",
        "syncform-row"
      );

      appendFields(fields, rowContainer);

      if (rowContainer.children.length) {
        pageContainer.appendChild(rowContainer);
      }
    });
  }

  // --------------------------------------------------
  // 6. RENDER COMPLETE FORM
  // --------------------------------------------------

  function renderForm(container, form) {
    addStyles();

    const formData = form.formData || {};
    const header = formData.header || {};
    const footer = formData.footer || {};

    const pages = (formData.pages || []).filter(
      (page) => page.visible !== false
    );

    const wrapper = createElement(
      "div",
      "syncform-rendered"
    );

    const formElement = document.createElement("form");

    formElement.noValidate = false;

    // Header.
    if (header.visible !== false && header.showHeader !== false) {
      const headerElement = createElement(
        "div",
        "syncform-header"
      );

      if (header.title) {
        const headingTag = /^h[1-6]$/.test(header.headingTag)
          ? header.headingTag
          : "h2";

        const heading = createElement(
          headingTag,
          "",
          header.title
        );

        headerElement.appendChild(heading);
      }

      if (header.description) {
        headerElement.appendChild(
          createElement("p", "", header.description)
        );
      }

      wrapper.appendChild(headerElement);
    }

    // Empty form handling.
    if (!pages.length) {
      wrapper.appendChild(
        createElement(
          "p",
          "syncform-error",
          "This form has no visible pages."
        )
      );

      container.replaceChildren(wrapper);
      return;
    }

    // Create pages.
    const pageElements = pages.map((page) => {
      const pageContainer = createElement(
        "div",
        "syncform-page"
      );

      pageContainer.dataset.pageId = page.id;

      renderPageContent(page, pageContainer);

      formElement.appendChild(pageContainer);

      return {
        page,
        element: pageContainer,
      };
    });

    let activePageIndex = 0;

    // Footer.
    const footerElement = createElement(
      "div",
      "syncform-footer"
    );

    const buttonsContainer = createElement(
      "div",
      "syncform-footer-buttons"
    );

    const previousButton = createElement(
      "button",
      "syncform-button syncform-secondary",
      footer.previousText || "Previous"
    );

    previousButton.type = "button";

    const nextButton = createElement(
      "button",
      "syncform-button",
      footer.nextText || "Next"
    );

    nextButton.type = "button";

    const submitButton = createElement(
      "button",
      "syncform-button",
      footer.submitText || "Submit"
    );

    submitButton.type = "submit";

    const statusElement = createElement(
      "p",
      "syncform-status"
    );

    statusElement.setAttribute("role", "status");
    statusElement.setAttribute("aria-live", "polite");

    function updatePage() {
      pageElements.forEach((item, index) => {
        item.element.hidden = index !== activePageIndex;
      });

      const isFirstPage = activePageIndex === 0;
      const isLastPage =
        activePageIndex === pageElements.length - 1;

      previousButton.hidden =
        isFirstPage || footer.showPreviousButton === false;

      nextButton.hidden =
        isLastPage || footer.showNextButton === false;

      submitButton.hidden = !isLastPage;

      // Respect the page's submit button settings.
      const currentPage = pageElements[activePageIndex].page;
      const pageSubmit = currentPage.submitButton;

      if (pageSubmit?.enabled === false) {
        submitButton.hidden = true;
      }

      if (pageSubmit?.label) {
        submitButton.textContent = pageSubmit.label;
      } else {
        submitButton.textContent =
          footer.submitText || "Submit";
      }
    }

    // Previous page.
    previousButton.addEventListener("click", () => {
      if (activePageIndex > 0) {
        activePageIndex--;
        statusElement.textContent = "";
        updatePage();
      }
    });

    // Next page.
    nextButton.addEventListener("click", () => {
      const currentPage = pageElements[activePageIndex].element;

      const invalidField = currentPage.querySelector(
        ":invalid"
      );

      if (invalidField) {
        invalidField.reportValidity();
        return;
      }

      if (activePageIndex < pageElements.length - 1) {
        activePageIndex++;
        statusElement.textContent = "";
        updatePage();
      }
    });

    // Footer buttons.
    if (footer.visible !== false) {
      if (footer.showResetButton) {
        const resetButton = createElement(
          "button",
          "syncform-button syncform-secondary",
          footer.resetButtonText || "Reset"
        );

        resetButton.type = "reset";
        buttonsContainer.appendChild(resetButton);
      }

      buttonsContainer.append(
        previousButton,
        nextButton,
        submitButton
      );

      footerElement.append(
        buttonsContainer
      );

      if (
        footer.showDescriptionAtBottom &&
        footer.bottomDescription
      ) {
        footerElement.appendChild(
          createElement(
            "p",
            "syncform-description",
            footer.bottomDescription
          )
        );
      }

      formElement.appendChild(footerElement);
    } else {
      // Keep submission possible even when footer visibility is off.
      buttonsContainer.appendChild(submitButton);
      footerElement.appendChild(buttonsContainer);
      formElement.appendChild(footerElement);
    }

    formElement.appendChild(statusElement);

    // Basic browser validation and submission placeholder.
    formElement.addEventListener("submit", (event) => {
      event.preventDefault();

      if (!formElement.reportValidity()) return;

      statusElement.className =
        "syncform-status syncform-success";

      statusElement.textContent =
        "Your form is valid. Submission API is not connected yet.";
    });

    formElement.addEventListener("reset", () => {
      statusElement.textContent = "";
    });

    updatePage();

    wrapper.appendChild(formElement);
    container.replaceChildren(wrapper);
  }

  // --------------------------------------------------
  // 7. ERROR HANDLING
  // --------------------------------------------------

  function renderError(container, message) {
    const error = createElement(
      "p",
      "syncform-error",
      message
    );

    container.replaceChildren(error);
  }

  // --------------------------------------------------
  // 8. INITIALIZE ONE CONTAINER
  // --------------------------------------------------

  async function initializeContainer(container) {
    if (processedContainers.has(container)) return;

    const formId = container.dataset.formId?.trim();

    if (!formId) {
      processedContainers.add(container);

      renderError(
        container,
        "Please provide a valid SyncForm Form ID."
      );

      return;
    }

    processedContainers.add(container);
    container.textContent = "Loading form...";

    try {
      const form = await fetchForm(formId);

      renderForm(container, form);
    } catch (error) {
      console.error("SyncForm error:", error);

      processedContainers.delete(container);

      renderError(
        container,
        "Unable to load this form. Please try again later."
      );
    }
  }

  // --------------------------------------------------
  // 9. FIND ALL EMBED CONTAINERS
  // --------------------------------------------------

  function scanContainers(root = document) {
    if (
      root instanceof Element &&
      root.matches(".syncform-embed")
    ) {
      initializeContainer(root);
    }

    root.querySelectorAll?.(".syncform-embed").forEach(
      initializeContainer
    );
  }

  // Initial page load.
  scanContainers();

  // Detect dynamically added Shopify sections.
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof Element) {
          scanContainers(node);
        }
      });
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
})();
