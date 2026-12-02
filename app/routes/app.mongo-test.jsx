
import { useState } from "react";
import { useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { connectMongoDB } from "../../backend/config/mongo.server";

export async function loader() {
  try {
    await connectMongoDB();

    console.log("MongoDB connected successfully!");

    return {
      success: true,
      message: "MongoDB connected successfully!",
    };
  } catch (error) {
    console.error("MongoDB connection error:", error);

    return {
      success: false,
      message: error.message,
    };
  }
}

export default function MongoTest() {
  const data = useLoaderData();
  const shopify = useAppBridge();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const testSaveAPI = async () => {
    try {
      setLoading(true);
      setResult(null);

      // Get Shopify session token
      const token = await shopify.idToken();

      // Send test form to our backend API
      const response = await fetch("/app/api/forms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: "API Test Form",
          templateId: 1,
          status: "draft",
          formData: {
            pages: [],
            header: {
              title: "Contact Us",
            },
            footer: {
              submitText: "Send message",
            },
            formSettings: {},
          },
        }),
      });

      const responseData = await response.json();

      setResult({
        status: response.status,
        data: responseData,
      });
    } catch (error) {
      console.error("API test error:", error);

      setResult({
        error: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: "20px" }}>
      <h2>MongoDB Connection Test</h2>

      <pre>{JSON.stringify(data, null, 2)}</pre>

      <hr />

      <h2>Save Form API Test</h2>

      <button onClick={testSaveAPI} disabled={loading}>
        {loading ? "Saving..." : "Test Save Form API"}
      </button>

      {result && (
        <pre style={{ marginTop: "20px" }}>
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}
