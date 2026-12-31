import { authenticate } from "../shopify.server";

const SCRIPT_URL = "/apps/syncform/syncform.js";

// Every SyncForm script tag, added by the app or pasted by hand
const SYNCFORM_SCRIPT =
  /<script[^>]*src="[^"]*\/(?:syncform-assets|apps\/syncform)\/syncform\.js"[^>]*>\s*<\/script>/g;

const SCRIPT_TAG = `<script type="module" src="${SCRIPT_URL}" data-syncform-script></script>`;

const hasForm = (html) => /class="[^"]*syncform-embed/.test(html);

async function gql(admin, query, variables) {
  const res = await admin.graphql(query, { variables });
  return (await res.json()).data;
}

async function getProduct(admin, id) {
  const data = await gql(
    admin,
    `#graphql
      query ProductForInstall($id: ID!) {
        product(id: $id) { handle descriptionHtml status onlineStoreUrl }
        shop { primaryDomain { url } }
      }`,
    { id }
  );
  if (!data.product) throw new Error("Product not found");

  return {
    ...data.product,
    url:
      data.product.onlineStoreUrl ||
      `${data.shop.primaryDomain.url}/products/${data.product.handle}`,
  };
}

// Check status
export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const productId = params.get("productId");
  const formId = params.get("formId");

  try {
    const product = await getProduct(admin, productId);
    // The tag of this form, not just the first form in the description
    const tag = product.descriptionHtml
      .match(/<div[^>]*data-syncform-auto=[^>]*>/g)
      ?.find((t) => t.includes(`data-form-id="${formId}"`));
    // Counts both automatic and hand-pasted installs
    const installed =
      product.descriptionHtml.includes(`data-form-id="${formId}"`) &&
      product.descriptionHtml.includes(`src="${SCRIPT_URL}"`);

    return {
      productId,
      formId,
      installed,
      // null means it was pasted by hand
      placement: installed
        ? tag?.match(/data-syncform-auto="(top|bottom)"/)?.[1] ?? null
        : null,
      published: product.status === "ACTIVE",
      url: product.url,
    };
  } catch (error) {
    console.error("SyncForm product status error:", error);
    return { productId, formId, error: error.message };
  }
}

// Install or remove
export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = form.get("intent");
  const productId = form.get("productId");
  const formId = form.get("formId");
  const placement = form.get("placement") === "bottom" ? "bottom" : "top";

  if (!/^[\w-]+$/.test(formId)) return { productId, error: "Invalid form ID" };

  try {
    const product = await getProduct(admin, productId);

    // Remove only this form. Other forms and the description stay.
    const ownBlock = new RegExp(
      `<div[^>]*data-form-id="${formId}"[^>]*>\\s*</div>`,
      "g"
    );
    const rest = product.descriptionHtml
      .replace(ownBlock, "")
      .replace(SYNCFORM_SCRIPT, "")
      .trim();

    // No text inside the div, so nothing extra shows up in product feeds
    const block =
      intent === "install"
        ? `<div class="syncform-embed" data-form-id="${formId}" data-syncform-auto="${placement}"></div>`
        : "";

    const parts = (placement === "top" ? [block, rest] : [rest, block]).filter(
      Boolean
    );

    // One script at the end loads every form in the description
    if (parts.some(hasForm)) parts.push(SCRIPT_TAG);
    const descriptionHtml = parts.join("\n");

    const data = await gql(
      admin,
      `#graphql
        mutation InstallFormOnProduct($product: ProductUpdateInput!) {
          productUpdate(product: $product) { userErrors { message } }
        }`,
      { product: { id: productId, descriptionHtml } }
    );

    return { productId, error: data.productUpdate.userErrors[0]?.message };
  } catch (error) {
    console.error("SyncForm product install error:", error);
    return { productId, error: error.message };
  }
}