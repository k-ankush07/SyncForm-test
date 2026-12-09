
import { authenticate } from "../shopify.server";

export async function loader({ request }) {
    try {
        const { admin } = await authenticate.admin(request);

        const url = new URL(request.url);
        const cursor = url.searchParams.get("cursor");

        const response = await admin.graphql(
            `#graphql
            query GetShopifyImages($first: Int!, $after: String) {
                files(
                    first: $first,
                    after: $after,
                    query: "media_type:IMAGE",
                    sortKey: CREATED_AT,
                    reverse: true
                ) {
                    edges {
                        cursor
                        node {
                            __typename
                            id
                            alt
                            createdAt
                            fileStatus

                            ... on MediaImage {
                                mimeType
                                image {
                                    url
                                    width
                                    height
                                }
                            }
                        }
                    }

                    pageInfo {
                        hasNextPage
                        endCursor
                    }
                }
            }`,
            {
                variables: {
                    first: 100,
                    after: cursor,
                },
            }
        );

        const result = await response.json();

        // Handle GraphQL errors
        if (result.errors?.length) {
            console.error(
                "Shopify images GraphQL errors:",
                result.errors
            );

            return Response.json(
                {
                    success: false,
                    message: "Failed to fetch Shopify images.",
                    images: [],
                },
                { status: 500 }
            );
        }

        const edges = result.data?.files?.edges || [];

        // Return only processed images
        const images = edges
            .filter(({ node }) =>
                node?.__typename === "MediaImage" &&
                node?.fileStatus === "READY" &&
                node?.image?.url
            )
            .map(({ node }) => ({
                id: node.id,
                fileId: node.id,
                url: node.image.url,
                filename: node.alt || "Shopify image",
                alt: node.alt || "",
                width: node.image.width,
                height: node.image.height,
                type: node.mimeType,
                status: node.fileStatus,
                createdAt: node.createdAt,
            }));

        return Response.json({
            success: true,
            images,
            pageInfo: result.data?.files?.pageInfo,
        });

    } catch (error) {
        console.error("GET Shopify images error:", error);

        return Response.json(
            {
                success: false,
                message: error.message || "Unable to fetch images.",
                images: [],
            },
            { status: 500 }
        );
    }
}
