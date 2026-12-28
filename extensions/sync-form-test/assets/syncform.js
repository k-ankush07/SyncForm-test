
import { fetchForm } from "./formService.js";
import { renderForm } from "./formRenderer.js";

if (!window.SyncFormInitialized) {
  window.SyncFormInitialized = true;

  const cssUrl = new URL("./syncform.css", import.meta.url).href;

  // Load storefront CSS before rendering to avoid an unstyled form flash.
  const cssReady = new Promise((done) => {
    const existing = document.querySelector(`link[data-sf="${cssUrl}"]`);
    if (existing) return done();

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = cssUrl;
    link.dataset.sf = cssUrl;
    link.onload = link.onerror = () => done();
    document.head.appendChild(link);
    setTimeout(done, 4000);
  });

  const processed = new WeakSet();

  async function init(container) {
    if (processed.has(container)) return;
    processed.add(container);

    const formId = container.dataset.formId?.trim();
    if (!formId) {
      container.textContent = "Please provide a valid SyncForm Form ID.";
      return;
    }

    container.textContent = "Loading form...";

    try {
      const [form] = await Promise.all([fetchForm(formId), cssReady]);
      renderForm(container, form, formId);
    } catch (error) {
      console.error("SyncForm error:", error);
      processed.delete(container);
      container.textContent = "Unable to load this form. Please try again later.";
    }
  }

  function scan(root) {
    if (root instanceof Element && root.matches(".syncform-embed")) init(root);
    root.querySelectorAll?.(".syncform-embed").forEach(init);
  }

  scan(document);

  new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof Element) scan(node);
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
}
