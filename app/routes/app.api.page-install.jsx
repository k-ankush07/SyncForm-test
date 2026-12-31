import { authenticate } from "../shopify.server";

const SCRIPT_URL = "/apps/syncform/syncform.js";

// Every SyncForm script tag, added by the app or pasted by hand
const SYNCFORM_SCRIPT =
  /<script[^>]*src="[^"]*\/(?:syncform-assets|apps\/syncform)\/syncform\.js"[^>]*>\s*<\/script>/g;

const SCRIPT_TAG = `<script type="module" src="${SCRIPT_URL}" data-syncform-script></script>`;

const hasForm = (html) => /class="[^"]*syncform-embed/.test(html);

// Removes only this form. Other forms and the merchant's content stay.
function removeForm(body, formId) {
  const ownBlock = new RegExp(
    `<div[^>]*data-form-id="${formId}"[^>]*>\\s*(?:<div[^>]*>[^<]*</div>\\s*)?</div>`,
    "g"
  );

  // The script is taken out here and added back once by the action
  return body.replace(ownBlock, "").replace(SYNCFORM_SCRIPT, "").trim();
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
    // The tag of this form, not just the first form on the page
    const tag = page.body
      .match(/<div[^>]*data-syncform-auto=[^>]*>/g)
      ?.find((t) => t.includes(`data-form-id="${formId}"`));

    // Counts both automatic and hand-pasted installs
    const installed =
      page.body.includes(`data-form-id="${formId}"`) &&
      page.body.includes(`src="${SCRIPT_URL}"`);

    return {
      pageId,
      formId,
      installed,
      // null means it was pasted by hand
      placement: installed
        ? tag?.match(/data-syncform-auto="(top|bottom)"/)?.[1] ?? null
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
    const block =
      intent === "remove"
        ? ""
        : `<div class="syncform-embed" data-form-id="${formId}" data-syncform-auto="${placement}"></div>`;

    const parts = (placement === "top" ? [block, rest] : [rest, block]).filter(
      Boolean
    );

    // One script at the end loads every form on the page
    if (parts.some(hasForm)) parts.push(SCRIPT_TAG);
    const body = parts.join("\n");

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