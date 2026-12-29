import { fetchForm } from "./formService.js";
import { renderForm } from "./formRenderer.js";

if (!window.SyncFormInitialized) {
  window.SyncFormInitialized = true;

  const cssUrl = new URL("./syncform.css", import.meta.url).href;

  const processed = new WeakSet();

  // --------------------------------------------------
  // CREATE SHADOW ROOT
  // --------------------------------------------------
function createShadowContainer(container) {
  // --------------------------------------------------
  // PREVENT SHOPIFY THEME FROM HIDING EMPTY CONTAINER
  // --------------------------------------------------

  container.style.setProperty("display", "block", "important");
  container.style.setProperty("width", "100%");

  const shadowRoot =
    container.shadowRoot || container.attachShadow({ mode: "open" });

  let mount = shadowRoot.querySelector(".syncform-mount");

  let link = shadowRoot.querySelector('link[data-sf="styles"]');

  // --------------------------------------------------
  // LOAD SYNCFORM CSS
  // --------------------------------------------------

  if (!link) {
    link = document.createElement("link");

    link.rel = "stylesheet";
    link.href = cssUrl;
    link.dataset.sf = "styles";

    shadowRoot.appendChild(link);
  }

  // Wait for CSS to load.
  const cssReady = new Promise((resolve) => {
    if (link.sheet) {
      resolve();
      return;
    }

    link.onload = resolve;
    link.onerror = resolve;

    setTimeout(resolve, 4000);
  });

  // --------------------------------------------------
  // LOAD FLAG ICONS
  // --------------------------------------------------

  if (!shadowRoot.querySelector('link[data-sf="flags"]')) {
    const flagLink = document.createElement("link");

    flagLink.rel = "stylesheet";
    flagLink.href =
      "https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/css/flag-icons.min.css";

    flagLink.dataset.sf = "flags";

    shadowRoot.appendChild(flagLink);
  }

  // --------------------------------------------------
  // CREATE MOUNT CONTAINER
  // --------------------------------------------------

  if (!mount) {
    mount = document.createElement("div");
    mount.className = "syncform-mount";

    shadowRoot.appendChild(mount);
  }

  return {
    shadowRoot,
    mount,
    cssReady,
  };
}
  // --------------------------------------------------
  // LOAD FORM
  // --------------------------------------------------

  async function init(container) {
    if (processed.has(container)) return;

    processed.add(container);

    const formId = container.dataset.formId?.trim();

    if (!formId) {
      container.textContent = "Please provide a valid SyncForm Form ID.";
      return;
    }

    try {
      const { mount, cssReady } = createShadowContainer(container);

      mount.textContent = "Loading form...";

      // Wait for both form data and Shadow DOM CSS.
      const [form] = await Promise.all([fetchForm(formId), cssReady]);

      renderForm(mount, form, formId);
    } catch (error) {
      console.error("SyncForm error:", error);

      processed.delete(container);

      const mount = container.shadowRoot?.querySelector(".syncform-mount");

      if (mount) {
        mount.textContent = "Unable to load this form. Please try again later.";
      } else {
        container.textContent =
          "Unable to load this form. Please try again later.";
      }
    }
  }

  // --------------------------------------------------
  // FIND SYNCFORM CONTAINERS
  // --------------------------------------------------

  function scan(root) {
    if (root instanceof Element && root.matches(".syncform-embed")) {
      init(root);
    }

    root.querySelectorAll?.(".syncform-embed").forEach(init);
  }

  scan(document);

  // Detect dynamically added Shopify app blocks.
  new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof Element) {
          scan(node);
        }
      });
    });
  }).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}
