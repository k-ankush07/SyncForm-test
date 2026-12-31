import { authenticate } from "../shopify.server";

const SCRIPT_URL = "/apps/syncform/syncform.js";

// Blocks installed by the app, including older versions
const AUTO_BLOCK =
  /<div[^>]*data-syncform-auto=[^>]*>\s*(?:<div[^>]*>[^<]*<\/div>\s*)?<\/div>\s*(?:<script[^>]*data-syncform-script[^>]*>\s*<\/script>)?/g;

// Script tags pasted by hand
const PASTED_SCRIPT =
  /<script[^>]*src="[^"]*\/(?:syncform-assets|apps\/syncform)\/syncform\.js"[^>]*>\s*<\/script>/g;

// Removes this form and keeps the merchant's own content
function removeForm(body, formId) {
  const pasted = new RegExp(
    `<div[^>]*data-form-id="${formId}"[^>]*>\\s*</div>`,
    "g"
  );
  let rest = body.replace(AUTO_BLOCK, "").replace(pasted, "");

  // Keep the script if another SyncForm is still on the page
  if (!rest.includes("syncform-embed")) {
    rest = rest.replace(PASTED_SCRIPT, "");
  }
  return rest.trim();
}

async function gql(admin, query, variables) {
  const res = await admin.graphql(query, { variables });
  return (await res.json()).data;
}

async function getPage(admin, id) {
  const data = await gql(
    admin,
    `#graphql
      query PageForInstall($id: ID!) {
        page(id: $id) { handle body isPublished }
        shop { primaryDomain { url } }
      }`,
    { id }
  );
  if (!data.page) throw new Error("Page not found");

  return {
    ...data.page,
    url: `${data.shop.primaryDomain.url}/pages/${data.page.handle}`,
  };
}

async function getPages(admin, ids) {
  const data = await gql(
    admin,
    `#graphql
      query PagesForInstall($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on Page { id body }
        }
      }`,
    { ids }
  );
  return data.nodes.filter(Boolean);
}

// Check status
export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const pageId = params.get("pageId");
  const pageIds = params.get("pageIds");
  const formId = params.get("formId");

  try {
    if (pageIds) {
      const ids = pageIds.split(",").filter(Boolean);
      const pages = await getPages(admin, ids);
      const installedByPage = {};

      pages.forEach((page) => {
        installedByPage[page.id] =
          page.body.includes(`data-form-id="${formId}"`) &&
          page.body.includes(`src="${SCRIPT_URL}"`);
      });

      return { pageIds, formId, installedByPage };
    }

    const page = await getPage(admin, pageId);
    const tag = page.body.match(/<div[^>]*data-syncform-auto=[^>]*>/)?.[0];

    // Counts both automatic and hand-pasted installs
    const installed =
      page.body.includes(`data-form-id="${formId}"`) &&
      page.body.includes(`src="${SCRIPT_URL}"`);

    return {
      pageId,
      formId,
      installed,
      // null means it was pasted by hand
      placement:
        installed && tag?.includes(`data-form-id="${formId}"`)
          ? tag.match(/data-syncform-auto="(top|bottom)"/)?.[1]
          : null,
      published: page.isPublished,
      url: page.url,
    };
  } catch (error) {
    console.error("SyncForm status error:", error);
    return { pageId, formId, error: error.message };
  }
}

// Install, move or remove
export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = form.get("intent");
  const pageId = form.get("pageId");
  const formId = form.get("formId");
  const placement = form.get("placement") === "bottom" ? "bottom" : "top";

  if (!/^[\w-]+$/.test(formId)) return { pageId, error: "Invalid form ID" };

  try {
    const page = await getPage(admin, pageId);
    const rest = removeForm(page.body, formId);
    let body = rest;

    if (intent !== "remove") {
      const block = `<div class="syncform-embed" data-form-id="${formId}" data-syncform-auto="${placement}"></div>
<script type="module" src="${SCRIPT_URL}" data-syncform-script></script>`;

      body = (placement === "top" ? [block, rest] : [rest, block])
        .filter(Boolean)
        .join("\n");
    }

    const data = await gql(
      admin,
      `#graphql
        mutation UpdateFormOnPage($id: ID!, $page: PageUpdateInput!) {
          pageUpdate(id: $id, page: $page) { userErrors { message } }
        }`,
      { id: pageId, page: { body } }
    );

    return { pageId, error: data.pageUpdate.userErrors[0]?.message };
  } catch (error) {
    console.error("SyncForm page update error:", error);
    return { pageId, error: error.message };
  }
}