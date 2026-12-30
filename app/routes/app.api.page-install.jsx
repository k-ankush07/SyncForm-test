import { authenticate } from "../shopify.server";

// Matches a block installed by the app, including older versions
const AUTO_BLOCK =
  /<div[^>]*data-syncform-auto=[^>]*>\s*(?:<div[^>]*>[^<]*<\/div>\s*)?<\/div>\s*(?:<script[^>]*data-syncform-script[^>]*>\s*<\/script>)?/g;

const scriptUrl = () =>
  `${process.env.SHOPIFY_APP_URL.replace(/\/$/, "")}/syncform-assets/syncform.js`;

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

// --------------------------------------------------
// CHECK STATUS
// --------------------------------------------------
export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const pageId = params.get("pageId");
  const formId = params.get("formId");

  try {
    const page = await getPage(admin, pageId);
    const tag = page.body.match(/<div[^>]*data-syncform-auto=[^>]*>/)?.[0];

    // Installed only if it's this form AND it uses the current script URL
    const installed =
      !!tag?.includes(`data-form-id="${formId}"`) &&
      page.body.includes(`src="${scriptUrl()}"`);

    return {
      pageId,
      formId,
      installed,
      placement: installed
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

// --------------------------------------------------
// INSTALL OR MOVE
// --------------------------------------------------
export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  const pageId = form.get("pageId");
  const formId = form.get("formId");
  const placement = form.get("placement") === "bottom" ? "bottom" : "top";

  if (!/^[\w-]+$/.test(formId)) return { pageId, error: "Invalid form ID" };

  try {
    const page = await getPage(admin, pageId);

    // Remove the old installed block and any pasted copy of this form
    const pasted = new RegExp(
      `<div[^>]*data-form-id="${formId}"[^>]*>\\s*</div>`,
      "g"
    );
    const rest = page.body.replace(AUTO_BLOCK, "").replace(pasted, "").trim();

    const blockId = `page-${formId}`;
    const block = `<div id="syncform-block-${blockId}" class="syncform-embed syncform-block" data-block-id="${blockId}" data-form-id="${formId}" data-render-mode="inline" data-syncform-auto="${placement}">
  <div id="syncform-container-${blockId}">Loading SyncForm...</div>
</div>
<script type="module" src="${scriptUrl()}" data-syncform-script></script>`;

    const body = (placement === "top" ? [block, rest] : [rest, block])
      .filter(Boolean)
      .join("\n");

    const data = await gql(
      admin,
      `#graphql
        mutation InstallForm($id: ID!, $page: PageUpdateInput!) {
          pageUpdate(id: $id, page: $page) { userErrors { message } }
        }`,
      { id: pageId, page: { body } }
    );

    return { pageId, error: data.pageUpdate.userErrors[0]?.message };
  } catch (error) {
    console.error("SyncForm install error:", error);
    return { pageId, error: error.message };
  }
}