// Get the active Shopify theme ID and shop details
import { authenticate } from "../shopify.server";

const shopCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const SHOP_QUERY = `
  query GetShopAndTheme {
    shop {
      name
      email
      currencyCode
      plan {
        displayName
        partnerDevelopment
        shopifyPlus
      }
    }
    themes(first: 1, roles: [MAIN]) {
      nodes { id }
    }
  }
`;

const errorResponse = (message, status) =>
  Response.json({ error: message }, { status });

export async function loader({ request }) {
  try {
    // Authenticate before reading the cache
    const { admin, session } = await authenticate.admin(request);

    const cached = shopCache.get(session.shop);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      return Response.json(cached.data);
    }

    const response = await admin.graphql(SHOP_QUERY);
    const { data: result, errors } = await response.json();

    if (errors?.length) {
      console.error("Shop GraphQL Error:", errors);
      return errorResponse("Unable to fetch shop data.", 500);
    }

    const themeGid = result?.themes?.nodes?.[0]?.id;
    if (!themeGid) {
      return errorResponse("Main theme not found.", 404);
    }

    const { name, email, currencyCode, plan } = result.shop;

    const data = {
      mainThemeId: themeGid.split("/").pop(),
      name,
      email,
      currency: currencyCode,
      plan,
    };

    shopCache.set(session.shop, { data, cachedAt: Date.now() });

    return Response.json(data);
  } catch (error) {
    // Let Shopify's auth redirects pass through
    if (error instanceof Response) throw error;

    console.error("Shop API Error:", error);
    return errorResponse("Unable to fetch shop data.", 500);
  }
}