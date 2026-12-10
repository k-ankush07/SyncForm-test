import {
  Outlet,
  useLoaderData,
  useRouteError,
  useLocation
} from "react-router";
import "@shopify/polaris/build/esm/styles.css";
import { boundary } from "@shopify/shopify-app-react-router/server";
import {
  AppProvider as ShopifyAppProvider
} from "@shopify/shopify-app-react-router/react";
import { NavMenu } from "@shopify/app-bridge-react";
import {
  AppProvider as PolarisAppProvider,
} from "@shopify/polaris";

import en from "@shopify/polaris/locales/en.json";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  await authenticate.admin(request);

  return {
    apiKey: process.env.SHOPIFY_API_KEY || "",
  };
};

export default function App() {
  const { apiKey } = useLoaderData();

  const location = useLocation();

  const isFormEditor = location.pathname === "/app/form-editor";

  return (
    <ShopifyAppProvider embedded apiKey={apiKey}>
      <PolarisAppProvider i18n={en}>
        {!isFormEditor && (
          <NavMenu>
            <s-link href="/app" rel="home">Home</s-link>
            <s-link href="/app/forms">Forms</s-link>
            <s-link href="/app/submissions">Submisssions</s-link>
          </NavMenu>
        )}

        <Outlet />
      </PolarisAppProvider>
    </ShopifyAppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers = (args) => boundary.headers(args);