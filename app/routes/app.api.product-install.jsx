import { authenticate } from "../shopify.server";

const SCRIPT_URL = "/apps/syncform/syncform.js";

const AUTO_BLOCK =
  /<div[^>]*data-syncform-auto=[^>]*>\s*<\/div>\s*(?:<script[^>]*data-syncform-script[^>]*>\s*<\/script>)?/g;

// Script tags pasted by hand
const PASTED_SCRIPT =
  /<script[^>]*src="[^"]*\/(?:syncform-assets|apps\/syncform)\/syncform\.js"[^>]*>\s*<\/script>/g;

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
    const tag = product.descriptionHtml.match(
      /<div[^>]*data-syncform-auto=[^>]*>/
    )?.[0];
    // Counts both automatic and hand-pasted installs
    const installed =
      product.descriptionHtml.includes(`data-form-id="${formId}"`) &&
      product.descriptionHtml.includes(`src="${SCRIPT_URL}"`);

    return {
      productId,
      formId,
      installed,
      // null means it was pasted by hand
      placement: installed && tag?.includes(`data-form-id="${formId}"`)
        ? tag.match(/data-syncform-auto="(top|bottom)"/)?.[1]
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

    // Remove the old block and any pasted copy, keep the merchant's description
    const pasted = new RegExp(
      `<div[^>]*data-form-id="${formId}"[^>]*>\\s*</div>`,
      "g"
    );
    let rest = product.descriptionHtml
      .replace(AUTO_BLOCK, "")
      .replace(pasted, "");

    // Keep the script if another SyncForm is still in the description
    if (!rest.includes("syncform-embed")) {
      rest = rest.replace(PASTED_SCRIPT, "");
    }
    rest = rest.trim();

    let descriptionHtml = rest;

    if (intent === "install") {
      // No text inside the div, so nothing extra shows up in product feeds
      const block = `<div class="syncform-embed" data-form-id="${formId}" data-syncform-auto="${placement}"></div>
<script type="module" src="${SCRIPT_URL}" data-syncform-script></script>`;

      descriptionHtml = (placement === "top" ? [block, rest] : [rest, block])
        .filter(Boolean)
        .join("\n");
    }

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