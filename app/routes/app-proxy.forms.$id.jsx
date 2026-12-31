
import { authenticate } from "../shopify.server";
import { connectMongoDB } from "../../backend/config/mongo.server.js";
import Form from "../../backend/models/Form.server.js";

const PRODUCT_BATCH_SIZE = 250;

class ProductFetchError extends Error {}

function normalizeType(type) {
  return String(type || "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
}

function getSelectedProductIds(field) {
  const direct = field.selectedProductIds;
  const settings = field.settings?.selectedProductIds;
  const legacyProducts = Array.isArray(field.products)
    ? field.products.filter((product) => typeof product === "string")
    : [];

  if (Array.isArray(direct)) {
    return direct;
  }

  if (Array.isArray(settings)) {
    return settings;
  }

  return legacyProducts;
}

function collectProductFields(formData) {
  const fields = [];

  const addField = (field) => {
    if (
      field &&
      typeof field === "object" &&
      normalizeType(field.type) === "product"
    ) {
      fields.push(field);
    }
  };

  for (const page of formData?.pages || []) {
    for (const row of page.rows || []) {
      for (const field of row.fields || []) addField(field);
      for (const element of row.elements || []) addField(element);
    }

    for (const element of page.rootElements || []) addField(element);
  }

  return fields;
}

function mapShopifyProduct(product) {
  if (!product) return null;

  const variant = product.variants?.nodes?.[0];

  return {
    id: product.id,
    title: product.title,
    description: product.description || "",
    image: product.featuredImage?.url || "",
    imageAlt: product.featuredImage?.altText || product.title,
    price: variant?.price || "0",
    variantId: variant?.id || null,
  };
}

async function fetchSelectedProducts(admin, ids) {
  const productsById = new Map();

  try {
    for (let index = 0; index < ids.length; index += PRODUCT_BATCH_SIZE) {
      const batch = ids.slice(index, index + PRODUCT_BATCH_SIZE);
      const response = await admin.graphql(
        `#graphql
        query GetSelectedProducts($ids: [ID!]!) {
          nodes(ids: $ids) {
            ... on Product {
              id
              title
              description
              featuredImage {
                url
                altText
              }
              variants(first: 1) {
                nodes {
                  id
                  price
                }
              }
            }
          }
        }
        `,
        { variables: { ids: batch } }
      );
      const result = await response.json();

      if (result.errors) {
        throw new Error(
          `Shopify product query failed: ${JSON.stringify(result.errors)}`
        );
      }

      for (const product of result.data?.nodes || []) {
        const mapped = mapShopifyProduct(product);
        if (mapped) productsById.set(mapped.id, mapped);
      }
    }
  } catch (error) {
    throw new ProductFetchError(error.message || "Unable to fetch products");
  }

  return productsById;
}

async function enrichProductFields(admin, formData) {
  const fields = collectProductFields(formData);
  const ids = [
    ...new Set(
      fields.flatMap((field) =>
        getSelectedProductIds(field)
          .map((id) => String(id || "").trim())
          .filter(Boolean)
      )
    ),
  ];

  if (!ids.length) return;

  const productsById = await fetchSelectedProducts(admin, ids);

  for (const field of fields) {
    const selectedIds = getSelectedProductIds(field);
    field.products = selectedIds
      .map((id) => productsById.get(String(id || "").trim()))
      .filter(Boolean);
  }
}


export async function loader({ request, params }) {
  // 1. Verify that the request came through Shopify App Proxy.
  const { session, admin } = await authenticate.public.appProxy(request);

  // 2. Ensure we have a verified Shopify shop.
  if (!session?.shop) {
    return Response.json(
      {
        success: false,
        message: "Unauthorized shop",
      },
      { status: 401 }
    );
  }

 const formId = params.id;

if (!formId) {
  return Response.json(
    {
      success: false,
      message: "Form ID is required",
    },
    { status: 400 }
  );
}

  try {
    // 4. Connect to MongoDB.
    await connectMongoDB();

    // 5. Find a published form using UUID.
    // Ensure the form belongs to the verified Shopify shop.
    const form = await Form.findOne({
      formId,
      shop: session.shop,
      status: "published",
    })
      .select("formId name title status formData")
      .lean();

    // 6. Handle missing or unpublished forms.
    if (!form) {
      return Response.json(
        {
          success: false,
          message: "Published form not found",
        },
        { status: 404 }
      );
    }

    await enrichProductFields(admin, form.formData);

    // 7. Return the form configuration.
    return Response.json(
      {
        success: true,
        form: {
          id: form.formId,
          formId: form.formId,
          name: form.name || form.title,
          title: form.title,
          formData: form.formData,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Storefront form fetch error:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof ProductFetchError
            ? "Unable to fetch selected products"
            : "Unable to fetch form",
      },
      { status: 500 }
    );
  }
}
