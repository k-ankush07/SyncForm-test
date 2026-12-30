
import { authenticate } from "../shopify.server";

export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);

  const url = new URL(request.url);

  const type = url.searchParams.get("type");
  const search = url.searchParams.get("query")?.trim() || "";
  const cursor = url.searchParams.get("cursor") || null;

  if (!["pages", "products"].includes(type)) {
    return Response.json(
      { items: [], hasNextPage: false, endCursor: null },
      { status: 400 }
    );
  }

  // Shopify search query
  const searchQuery = search
    ? `title:${JSON.stringify(search)}`
    : undefined;

  // Fetch only 10 records per request
  const resourceQuery =
    type === "pages"
      ? `
        pages(first: $first, after: $after, query: $query) {
          nodes {
            id
            title
            handle
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      `
      : `
        products(
          first: $first
          after: $after
          query: $query
          sortKey: TITLE
          reverse: false
        ) {
          nodes {
            id
            title
            handle
            featuredImage {
              url
              altText
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      `;

  const response = await admin.graphql(
    `#graphql
      query GetStoreResources(
        $first: Int!
        $after: String
        $query: String
      ) {
        ${resourceQuery}
      }
    `,
    {
      variables: {
        first: 10,
        after: cursor,
        query: searchQuery,
      },
    }
  );

  const result = await response.json();

  if (result.errors) {
    console.error("Shopify GraphQL error:", result.errors);

    return Response.json(
      { items: [], hasNextPage: false, endCursor: null },
      { status: 500 }
    );
  }

  const connection =
    type === "pages"
      ? result.data.pages
      : result.data.products;

  const items = connection.nodes.map((item) => ({
    id: item.id,
    title: item.title,
    image:
      type === "products" ? item.featuredImage?.url || "" : "",
    imageAlt:
      type === "products"
        ? item.featuredImage?.altText || item.title
        : "",
    sub:
      type === "pages"
        ? `/pages/${item.handle}`
        : `/products/${item.handle}`,
  }));

  return Response.json({
    items,
    hasNextPage: connection.pageInfo.hasNextPage,
    endCursor: connection.pageInfo.endCursor,
  });
}
