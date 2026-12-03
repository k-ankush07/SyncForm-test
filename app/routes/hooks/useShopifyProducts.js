// Fetech the products for the preview in shopify produccct selection modal 
import { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";

export function useShopifyProducts() {
  const productFetcher = useFetcher();

  const [shopifyProducts, setShopifyProducts] = useState([]);

  const [productPageInfo, setProductPageInfo] = useState({
    hasNextPage: false,
    endCursor: null,
  });

  // Determines whether the next response should append or replace products.
  const appendProductsRef = useRef(false);

  // Fetch the first 5 products on mount.
  useEffect(() => {
    if (productFetcher.state === "idle" && !productFetcher.data) {
      productFetcher.load("/app/products");
    }
  }, []);

  // Receive products from Shopify.
  useEffect(() => {
    if (!productFetcher.data) return;

    const newProducts = productFetcher.data.products || [];

    const shouldAppend = appendProductsRef.current;

    setShopifyProducts((previousProducts) => {
      if (!shouldAppend) {
        return newProducts;
      }

      const existingIds = new Set(
        previousProducts.map((product) => product.id)
      );

      const uniqueNewProducts = newProducts.filter(
        (product) => !existingIds.has(product.id)
      );

      return [...previousProducts, ...uniqueNewProducts];
    });

    setProductPageInfo(
      productFetcher.data.pageInfo || {
        hasNextPage: false,
        endCursor: null,
      }
    );

    appendProductsRef.current = false;
  }, [productFetcher.data]);

  // Fetch the next 5 products when Load More is clicked.
  const loadMoreProducts = () => {
    if (
      !productPageInfo.hasNextPage ||
      !productPageInfo.endCursor ||
      productFetcher.state !== "idle"
    ) {
      return;
    }

    appendProductsRef.current = true;

    const params = new URLSearchParams({
      after: productPageInfo.endCursor,
    });

    productFetcher.load(`/app/products?${params.toString()}`);
  };

  // Loading states.
  const productsLoading =
    productFetcher.state === "loading" &&
    shopifyProducts.length === 0;

  const productsLoadingMore =
    productFetcher.state === "loading" &&
    shopifyProducts.length > 0;

  return {
    shopifyProducts,
    productPageInfo,
    loadMoreProducts,
    productsLoading,
    productsLoadingMore,
  };
}
