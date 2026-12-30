// Get the actiive shopify them Id 

import { authenticate } from "../shopify.server";

export async function loader({ request }) {
    try {
        const { admin } = await authenticate.admin(request);

        const response = await admin.graphql(`
            query GetMainTheme {
                themes(first: 1, roles: [MAIN]) {
                    nodes {
                        id
                    }
                }
            }
        `);

        const result = await response.json();

        if (result.errors?.length) {
            console.error("Theme GraphQL Error:", result.errors);

            return Response.json(
                { error: "Unable to fetch main theme." },
                { status: 500 }
            );
        }

        const themeGid = result?.data?.themes?.nodes?.[0]?.id;

        if (!themeGid) {
            return Response.json(
                { error: "Main theme not found." },
                { status: 404 }
            );
        }

        const mainThemeId = themeGid.split("/").pop();

        return Response.json({ mainThemeId });

   } catch (error) {
  console.error("MAIN THEME ERROR:", error);

  return Response.json(
    {
      error: error.message || "Something went wrong.",
      details: error.stack,
    },
    { status: 500 }
  );
}
}