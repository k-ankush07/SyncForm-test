import { authenticate } from "../shopify.server";

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const action = async ({ request }) => {
  if (request.method !== "POST") {
    return json({ success: false, message: "Method not allowed" }, 405);
  }

  const { admin } = await authenticate.admin(request);

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return json({ success: false, message: "No file received" }, 400);
    }
    if (!ALLOWED.includes(file.type)) {
      return json({ success: false, message: "Unsupported image type" }, 400);
    }
    if (file.size > MAX_SIZE) {
      return json({ success: false, message: "Image must be under 5 MB" }, 400);
    }

    // 1. Ask Shopify for a staged upload target
    const stagedResponse = await admin.graphql(
      `#graphql
      mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
        stagedUploadsCreate(input: $input) {
          stagedTargets {
            url
            resourceUrl
            parameters { name value }
          }
          userErrors { field message }
        }
      }`,
      {
        variables: {
          input: [
            {
              filename: file.name,
              mimeType: file.type,
              httpMethod: "POST",
              resource: "IMAGE",
            },
          ],
        },
      }
    );

    const stagedJson = await stagedResponse.json();
    const staged = stagedJson.data?.stagedUploadsCreate;

    if (staged?.userErrors?.length) {
      throw new Error(staged.userErrors[0].message);
    }

    const target = staged?.stagedTargets?.[0];
    if (!target) throw new Error("Could not create upload target");

    // 2. Upload the file to the staged target (the file field must come last)
    const uploadBody = new FormData();
    target.parameters.forEach(({ name, value }) =>
      uploadBody.append(name, value)
    );
    uploadBody.append("file", file);

    const uploadResponse = await fetch(target.url, {
      method: "POST",
      body: uploadBody,
    });

    if (!uploadResponse.ok) {
      throw new Error("Failed to upload image to Shopify");
    }

    // 3. Register it as a File in the store
    const createResponse = await admin.graphql(
      `#graphql
      mutation fileCreate($files: [FileCreateInput!]!) {
        fileCreate(files: $files) {
          files {
            id
            fileStatus
          }
          userErrors { field message }
        }
      }`,
      {
        variables: {
          files: [
            {
              originalSource: target.resourceUrl,
              contentType: "IMAGE",
              alt: "Form image",
            },
          ],
        },
      }
    );

    const createJson = await createResponse.json();
    const created = createJson.data?.fileCreate;

    if (created?.userErrors?.length) {
      throw new Error(created.userErrors[0].message);
    }

    const fileId = created?.files?.[0]?.id;
    if (!fileId) throw new Error("File was not created");

    // 4. Poll until Shopify finishes processing and the CDN URL exists
    let url = null;

    for (let attempt = 0; attempt < 15; attempt++) {
      const statusResponse = await admin.graphql(
        `#graphql
        query fileStatus($id: ID!) {
          node(id: $id) {
            ... on MediaImage {
              fileStatus
              image { url }
            }
          }
        }`,
        { variables: { id: fileId } }
      );

      const statusJson = await statusResponse.json();
      const node = statusJson.data?.node;

      if (node?.fileStatus === "FAILED") {
        throw new Error("Shopify failed to process the image");
      }
      if (node?.fileStatus === "READY" && node.image?.url) {
        url = node.image.url;
        break;
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    if (!url) throw new Error("Image is still processing, please try again");

    return json({ success: true, url, fileId });
  } catch (error) {
    console.error("Image upload error:", error);
    return json({ success: false, message: error.message }, 500);
  }
};