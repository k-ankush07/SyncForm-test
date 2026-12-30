import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFetcher } from "react-router";

import {
    Badge,
    Banner,
    BlockStack,
    Button,
    Divider,
    Icon,
    InlineStack,
    Listbox,
    Modal,
    Spinner,
    Text,
    TextField,
} from "@shopify/polaris";

import {
    HomeIcon,
    PageIcon,
    ProductIcon,
    LinkIcon,
    SearchIcon,
    CheckIcon,
    ClipboardIcon,
    InfoIcon,
    ChevronDownIcon,
    ExternalIcon,
} from "@shopify/polaris-icons";

import "./AddFormToStore.css";

const DEFAULT_PRODUCT = {
    id: "all",
    title: "All products",
    sub: "Default template",
};

// --------------------------------------------------
// SPECIFIC PAGE POSITION PREVIEW
// UI ONLY
// --------------------------------------------------

function PagePositionPreview({ placement }) {
    const isTop = placement === "top";

    return (
        <div
            style={{
                width: "100%",
                height: "220px",
                padding: "14px",
                background: "#F6F6F7",
                border: "1px solid #E1E3E5",
                borderRadius: "8px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                boxSizing: "border-box",
            }}
        >
            {/* Browser header */}
            <div
                style={{
                    height: "12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "5px",
                    flexShrink: 0,
                }}
            >
                {[1, 2, 3].map((item) => (
                    <span
                        key={item}
                        style={{
                            width: "7px",
                            height: "7px",
                            borderRadius: "50%",
                            background: "#B5B5B5",
                        }}
                    />
                ))}
            </div>

            {/* Page content */}
            <div
                style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    justifyContent: "space-between",
                    minHeight: 0,
                }}
            >
                {isTop && (
                    <div
                        style={{
                            height: "27px",
                            width: "100%",
                            background: "#202223",
                            borderRadius: "3px",
                            flexShrink: 0,
                        }}
                    />
                )}

                <div
                    style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center",
                        gap: "9px",
                    }}
                >
                    <div
                        style={{
                            height: "7px",
                            width: "75%",
                            background: "#C9CCCF",
                            borderRadius: "3px",
                        }}
                    />

                    <div
                        style={{
                            height: "7px",
                            width: "100%",
                            background: "#E1E3E5",
                            borderRadius: "3px",
                        }}
                    />

                    <div
                        style={{
                            height: "7px",
                            width: "85%",
                            background: "#E1E3E5",
                            borderRadius: "3px",
                        }}
                    />

                    <div
                        style={{
                            height: "7px",
                            width: "65%",
                            background: "#E1E3E5",
                            borderRadius: "3px",
                        }}
                    />
                </div>

                {!isTop && (
                    <div
                        style={{
                            height: "27px",
                            width: "100%",
                            background: "#202223",
                            borderRadius: "3px",
                            flexShrink: 0,
                        }}
                    />
                )}
            </div>
        </div>
    );
}

export default function AddFormToStore({
    formId,
    onAddToTheme,
    open: controlledOpen,
    onClose,
}) {
    // --------------------------------------------------
    // FETCHERS
    // --------------------------------------------------

    const pageFetcher = useFetcher();
    const productFetcher = useFetcher();
    const themeFetcher = useFetcher();
    const statusFetcher = useFetcher();
    const installFetcher = useFetcher();

    // --------------------------------------------------
    // MODAL STATE
    // --------------------------------------------------

    const [internalIsOpen, setInternalIsOpen] = useState(false);

    const isControlled = controlledOpen !== undefined;
    const isOpen = isControlled ? controlledOpen : internalIsOpen;

    // --------------------------------------------------
    // SELECTION STATE
    // --------------------------------------------------

    const [target, setTarget] = useState("home");
    const [selectedPage, setSelectedPage] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(DEFAULT_PRODUCT);

    // --------------------------------------------------
    // PAGE INSTALLATION UI STATE
    // --------------------------------------------------

    const [installationMode, setInstallationMode] = useState("automatic");
    const [placement, setPlacement] = useState("top");

    // --------------------------------------------------
    // DROPDOWN STATE
    // --------------------------------------------------

    const [openDropdown, setOpenDropdown] = useState(null);
    const [pageSearch, setPageSearch] = useState("");
    const [productSearch, setProductSearch] = useState("");

    // --------------------------------------------------
    // PAGINATION STATE
    // --------------------------------------------------

    const [pages, setPages] = useState([]);
    const [products, setProducts] = useState([]);

    const [pageCursor, setPageCursor] = useState(null);
    const [productCursor, setProductCursor] = useState(null);

    const [pageHasNext, setPageHasNext] = useState(false);
    const [productHasNext, setProductHasNext] = useState(false);

    const pageRequestRef = useRef(null);
    const productRequestRef = useRef(null);

    // --------------------------------------------------
    // FORM CODE
    // --------------------------------------------------

    const formCode = `<div class="syncform-embed" data-form-id="${formId}"></div>`;

    const copyFormCode = async () => {
        try {
            await navigator.clipboard.writeText(formCode);
        } catch (error) {
            console.error("Unable to copy form code:", error);
        }
    };

    // --------------------------------------------------
    // RESET WHEN MODAL OPENS
    // --------------------------------------------------

    useEffect(() => {
        if (!isOpen) return;

        setTarget("home");
        setSelectedPage(null);
        setSelectedProduct(DEFAULT_PRODUCT);

        setOpenDropdown(null);

        setPageSearch("");
        setProductSearch("");

        setPages([]);
        setProducts([]);

        setPageCursor(null);
        setProductCursor(null);

        setPageHasNext(false);
        setProductHasNext(false);

        setInstallationMode("automatic");
        setPlacement("top");

        pageRequestRef.current = null;
        productRequestRef.current = null;
    }, [isOpen, formId]);

    // --------------------------------------------------
    // CLOSE DROPDOWN ON OUTSIDE CLICK
    // --------------------------------------------------

    useEffect(() => {
        if (!openDropdown) return;

        const handleOutsideClick = (event) => {
            if (!event.target.closest(".afs-resource-picker")) {
                setOpenDropdown(null);
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
        };
    }, [openDropdown]);

    // --------------------------------------------------
    // FETCH PAGES
    // --------------------------------------------------

    useEffect(() => {
        if (!isOpen || openDropdown !== "page") return;

        const query = pageSearch.trim();

        const fetchPages = () => {
            setPages([]);
            setPageCursor(null);
            setPageHasNext(false);

            pageRequestRef.current = {
                append: false,
                query,
            };

            const params = new URLSearchParams({
                type: "pages",
            });

            if (query) {
                params.set("query", query);
            }

            pageFetcher.load(
                `/app/api/store-resources?${params.toString()}`
            );
        };

        if (!query) {
            fetchPages();
            return;
        }

        const timer = setTimeout(fetchPages, 300);

        return () => clearTimeout(timer);
    }, [isOpen, openDropdown, pageSearch]);

    // --------------------------------------------------
    // FETCH PRODUCTS
    // --------------------------------------------------

    useEffect(() => {
        if (!isOpen || openDropdown !== "product") return;

        const query = productSearch.trim();

        const fetchProducts = () => {
            setProducts([]);
            setProductCursor(null);
            setProductHasNext(false);

            productRequestRef.current = {
                append: false,
                query,
            };

            const params = new URLSearchParams({
                type: "products",
            });

            if (query) {
                params.set("query", query);
            }

            productFetcher.load(
                `/app/api/store-resources?${params.toString()}`
            );
        };

        if (!query) {
            fetchProducts();
            return;
        }

        const timer = setTimeout(fetchProducts, 300);

        return () => clearTimeout(timer);
    }, [isOpen, openDropdown, productSearch]);

    // --------------------------------------------------
    // HANDLE THEME ID
    // EXISTING HOME PAGE LOGIC PRESERVED
    // --------------------------------------------------

    useEffect(() => {
        if (!isOpen) return;

        themeFetcher.load("/app/api/main-theme");
    }, [isOpen]);

    // --------------------------------------------------
    // HANDLE PAGES RESPONSE
    // --------------------------------------------------

    useEffect(() => {
        const data = pageFetcher.data;
        const request = pageRequestRef.current;

        if (!data || !request || !Array.isArray(data.items)) {
            return;
        }

        if (
            request.query !== pageSearch.trim() ||
            openDropdown !== "page"
        ) {
            return;
        }

        setPages((previous) => {
            if (!request.append) {
                return data.items;
            }

            const existingIds = new Set(
                previous.map((item) => String(item.id))
            );

            const newItems = data.items.filter(
                (item) => !existingIds.has(String(item.id))
            );

            return [...previous, ...newItems];
        });

        setPageCursor(data.endCursor || null);
        setPageHasNext(Boolean(data.hasNextPage));

        pageRequestRef.current = null;
    }, [pageFetcher.data, pageSearch, openDropdown]);

    // --------------------------------------------------
    // HANDLE PRODUCTS RESPONSE
    // --------------------------------------------------

    useEffect(() => {
        const data = productFetcher.data;
        const request = productRequestRef.current;

        if (!data || !request || !Array.isArray(data.items)) {
            return;
        }

        if (
            request.query !== productSearch.trim() ||
            openDropdown !== "product"
        ) {
            return;
        }

        setProducts((previous) => {
            if (!request.append) {
                return data.items;
            }

            const existingIds = new Set(
                previous.map((item) => String(item.id))
            );

            const newItems = data.items.filter(
                (item) => !existingIds.has(String(item.id))
            );

            return [...previous, ...newItems];
        });

        setProductCursor(data.endCursor || null);
        setProductHasNext(Boolean(data.hasNextPage));

        productRequestRef.current = null;
    }, [productFetcher.data, productSearch, openDropdown]);

    // --------------------------------------------------
    // LOAD MORE PAGES
    // --------------------------------------------------

    const loadMorePages = () => {
        if (
            !pageHasNext ||
            !pageCursor ||
            pageFetcher.state !== "idle" ||
            pageRequestRef.current
        ) {
            return;
        }

        const query = pageSearch.trim();

        pageRequestRef.current = {
            append: true,
            query,
        };

        const params = new URLSearchParams({
            type: "pages",
            cursor: pageCursor,
        });

        if (query) {
            params.set("query", query);
        }

        pageFetcher.load(
            `/app/api/store-resources?${params.toString()}`
        );
    };

    // --------------------------------------------------
    // LOAD MORE PRODUCTS
    // --------------------------------------------------

    const loadMoreProducts = () => {
        if (
            !productHasNext ||
            !productCursor ||
            productFetcher.state !== "idle" ||
            productRequestRef.current
        ) {
            return;
        }

        const query = productSearch.trim();

        productRequestRef.current = {
            append: true,
            query,
        };

        const params = new URLSearchParams({
            type: "products",
            cursor: productCursor,
        });

        if (query) {
            params.set("query", query);
        }

        productFetcher.load(
            `/app/api/store-resources?${params.toString()}`
        );
    };

    // --------------------------------------------------
    // INFINITE SCROLL
    // --------------------------------------------------

    const handlePageScroll = (event) => {
        const element = event.currentTarget;

        const nearBottom =
            element.scrollHeight -
                element.scrollTop -
                element.clientHeight <
            40;

        if (nearBottom) {
            loadMorePages();
        }
    };

    const handleProductScroll = (event) => {
        const element = event.currentTarget;

        const nearBottom =
            element.scrollHeight -
                element.scrollTop -
                element.clientHeight <
            40;

        if (nearBottom) {
            loadMoreProducts();
        }
    };

    // --------------------------------------------------
    // CLOSE MODAL
    // --------------------------------------------------

    const closeModal = () => {
        if (!isControlled) {
            setInternalIsOpen(false);
        }

        setOpenDropdown(null);
        onClose?.();
    };

    // --------------------------------------------------
    // CONFIGURATION
    // --------------------------------------------------

    const config = useMemo(() => {
        switch (target) {
            case "page": {
                const pageName = selectedPage?.title;

                return {
                    title: pageName
                        ? `How to add the form to the ${pageName}`
                        : "How to add the form to a specific page",

                    editor: pageName
                        ? `Open the theme editor on ${pageName}.`
                        : "Choose a page above, then click Add form to open the theme editor.",

                    note: pageName
                        ? `Your form will be displayed on the ${pageName} page.`
                        : "Pick a page from the dropdown to continue.",

                    button: pageName
                        ? `Add form to ${pageName}`
                        : "Add form to page",

                    disabled: !selectedPage,
                };
            }

            case "product": {
                const isAllProducts = selectedProduct.id === "all";

                return {
                    title: "How to add the form to your product pages",

                    editor: isAllProducts
                        ? "Open the theme editor on your product pages."
                        : `Open the theme editor on ${selectedProduct.title}.`,

                    note: isAllProducts
                        ? "Shows on every product that uses the default template."
                        : `Shows only on the "${selectedProduct.title}" product page.`,

                    button: "Add form to product page",
                    disabled: false,
                };
            }

            case "link":
                return {
                    title: "Share your form with a link",
                    editor: "Share links are available in the Pro plan.",
                    note: "Upgrade to share your form by email, social media or any website.",
                    button: "Upgrade to Pro",
                    disabled: true,
                    isLink: true,
                };

            default:
                return {
                    title: "How to add the form to your home page",
                    editor: "Open the theme editor on your home page.",
                    note: "Shows on your storefront home page.",
                    button: "Add form to home page",
                    disabled: false,
                };
        }
    }, [target, selectedPage, selectedProduct]);

    // --------------------------------------------------
    // SPECIFIC PAGE INSTALLATION STATUS
    // --------------------------------------------------

    const pageResult =
        statusFetcher.data?.pageId === selectedPage?.id &&
        statusFetcher.data?.formId === String(formId)
            ? statusFetcher.data
            : null;

    const isAutoPageMode =
        target === "page" &&
        installationMode === "automatic" &&
        Boolean(selectedPage);

    const needsMove =
        Boolean(pageResult?.placement) && pageResult.placement !== placement;

    const showSuccess = Boolean(pageResult?.installed) && !needsMove;

    const isPageBusy =
        statusFetcher.state !== "idle" || installFetcher.state !== "idle";

    const installError =
        pageResult?.error ||
        (installFetcher.data?.pageId === selectedPage?.id
            ? installFetcher.data?.error
            : null);

    // Check the status whenever the selected page changes
    useEffect(() => {
        if (!isOpen || !selectedPage) return;

        const params = new URLSearchParams({
            pageId: selectedPage.id,
            formId,
        });

        statusFetcher.load(`/app/api/page-install?${params.toString()}`);
    }, [isOpen, selectedPage?.id, formId]);

    // Show the saved position of an installed form
    useEffect(() => {
        if (statusFetcher.data?.placement) {
            setPlacement(statusFetcher.data.placement);
        }
    }, [statusFetcher.data]);

    // --------------------------------------------------
    // TARGET SELECTION
    // --------------------------------------------------

    const handleTargetChange = (newTarget) => {
        // Specific page:
        // Only open the page dropdown.
        // Do not switch the target until a page is selected.

        if (newTarget === "page") {
            setOpenDropdown((current) =>
                current === "page" ? null : "page"
            );

            return;
        }

        setTarget(newTarget);
        setInstallationMode("automatic");

        if (newTarget === "product") {
            setOpenDropdown((current) =>
                current === "product" ? null : "product"
            );
        } else {
            setOpenDropdown(null);
        }
    };

    // --------------------------------------------------
    // PAGE SELECTION
    // --------------------------------------------------

    const handlePageSelect = (value) => {
        const page = pages.find(
            (item) => String(item.id) === String(value)
        );

        if (!page) return;

        // Keep the position when the same page is selected again
        if (page.id !== selectedPage?.id) {
            setPlacement("top");
        }

        setSelectedPage(page);
        setTarget("page");
        setInstallationMode("automatic");

        setOpenDropdown(null);
        setPageSearch("");
    };

    // --------------------------------------------------
    // PRODUCT SELECTION
    // --------------------------------------------------

    const handleProductSelect = (value) => {
        const availableProducts = [
            DEFAULT_PRODUCT,
            ...products.filter((item) => String(item.id) !== "all"),
        ];

        const product = availableProducts.find(
            (item) => String(item.id) === String(value)
        );

        if (!product) return;

        setSelectedProduct(product);
        setTarget("product");
        setOpenDropdown(null);
        setProductSearch("");
    };

    // --------------------------------------------------
    // ADD FORM
    // EXISTING HOME PAGE LOGIC PRESERVED
    // --------------------------------------------------

    const handleAddForm = () => {
        if (config.disabled) return;

        if (target === "home") {
            const mainThemeId = themeFetcher.data?.mainThemeId;

            if (!mainThemeId) {
                console.error("Main theme ID not available");
                return;
            }

            const blockId = `${window.shopify.config.apiKey}/syncform-block`;

            const themeEditorUrl =
                `shopify:admin/themes/${mainThemeId}/editor` +
                `?template=index` +
                `&addAppBlockId=${encodeURIComponent(blockId)}` +
                `&target=newAppsSection`;

            window.open(
                themeEditorUrl,
                "_blank",
                "noopener,noreferrer"
            );

            return;
        }

        if (isAutoPageMode) {
            if (isPageBusy) return;

            if (showSuccess) {
                window.open(pageResult.url, "_blank", "noopener,noreferrer");
                return;
            }

            installFetcher.submit(
                { pageId: selectedPage.id, formId, placement },
                { method: "post", action: "/app/api/page-install" }
            );

            return;
        }

        onAddToTheme?.({
            formId,
            target,
            page: selectedPage,
            product: selectedProduct,
        });

        closeModal();
    };

    // --------------------------------------------------
    // OPTION CARD
    // --------------------------------------------------

    const renderOption = ({
        type,
        title,
        subtitle,
        icon,
        active,
        dropdown,
    }) => {
        const isDropdownOpen = openDropdown === type;

        const optionButton = (
            <button
                type="button"
                className={`afs-option ${
                    active ? "afs-option--active" : ""
                }`}
                onClick={() => handleTargetChange(type)}
                aria-haspopup={dropdown ? "listbox" : undefined}
                aria-expanded={dropdown ? isDropdownOpen : undefined}
            >
                <span className="afs-option__icon">
                    <Icon source={icon} />
                </span>

                <span className="afs-option__text">
                    <Text
                        as="span"
                        variant="bodySm"
                        fontWeight="semibold"
                    >
                        {title}
                    </Text>

                    <Text
                        as="span"
                        variant="bodyXs"
                        tone="subdued"
                    >
                        {subtitle}
                    </Text>
                </span>

                {dropdown && (
                    <span
                        className={`afs-chevron ${
                            isDropdownOpen ? "afs-chevron--open" : ""
                        }`}
                    >
                        <Icon source={ChevronDownIcon} />
                    </span>
                )}
            </button>
        );

        if (!dropdown) {
            return (
                <div className="afs-option-wrap" key={type}>
                    {optionButton}
                </div>
            );
        }

        const isPage = type === "page";

        const search = isPage ? pageSearch : productSearch;
        const setSearch = isPage ? setPageSearch : setProductSearch;

        const fetcher = isPage ? pageFetcher : productFetcher;

        const items = isPage
            ? pages
            : [
                  DEFAULT_PRODUCT,
                  ...products.filter(
                      (item) => String(item.id) !== "all"
                  ),
              ];

        const selectedItem = isPage
            ? selectedPage
            : selectedProduct;

        const handleSelect = isPage
            ? handlePageSelect
            : handleProductSelect;

        const hasNext = isPage
            ? pageHasNext
            : productHasNext;

        const isLoading = fetcher.state !== "idle";

        const handleScroll = isPage
            ? handlePageScroll
            : handleProductScroll;

        return (
            <div
                className={`afs-option-wrap afs-resource-picker ${
                    isDropdownOpen ? "afs-option-wrap--open" : ""
                }`}
                key={type}
            >
                {optionButton}

                <div
                    className={`afs-dropdown ${
                        isDropdownOpen ? "afs-dropdown--open" : ""
                    }`}
                    aria-hidden={!isDropdownOpen}
                >
                    <div className="afs-popover-content">
                        <div className="afs-search">
                            <TextField
                                prefix={<Icon source={SearchIcon} />}
                                value={search}
                                onChange={setSearch}
                                placeholder={
                                    isPage
                                        ? "Search pages"
                                        : "Search products"
                                }
                                autoComplete="off"
                                label={
                                    isPage
                                        ? "Search pages"
                                        : "Search products"
                                }
                                labelHidden
                            />
                        </div>

                        <div
                            className="afs-listbox-scroll"
                            onScroll={handleScroll}
                        >
                            {items.length > 0 ? (
                                <Listbox onSelect={handleSelect}>
                                    {items.map((item) => {
                                        const isSelected =
                                            String(selectedItem?.id) ===
                                            String(item.id);

                                        return (
                                            <Listbox.Option
                                                key={item.id}
                                                value={String(item.id)}
                                                selected={isSelected}
                                            >
                                                <div className="afs-list-option">
                                                    <div className="afs-list-option__content">
                                                        <Text
                                                            as="span"
                                                            variant="bodySm"
                                                            fontWeight="medium"
                                                        >
                                                            {item.title}
                                                        </Text>

                                                        {item.sub && (
                                                            <Text
                                                                as="span"
                                                                variant="bodyXs"
                                                                tone="subdued"
                                                            >
                                                                {item.sub}
                                                            </Text>
                                                        )}
                                                    </div>

                                                    {isSelected && (
                                                        <span className="afs-selected-check">
                                                            <Icon
                                                                source={CheckIcon}
                                                            />
                                                        </span>
                                                    )}
                                                </div>
                                            </Listbox.Option>
                                        );
                                    })}
                                </Listbox>
                            ) : isLoading ? (
                                <div className="afs-empty">
                                    <InlineStack
                                        align="center"
                                        gap="200"
                                    >
                                        <Spinner size="small" />

                                        <Text
                                            as="span"
                                            tone="subdued"
                                            variant="bodySm"
                                        >
                                            Loading{" "}
                                            {isPage ? "pages" : "products"}...
                                        </Text>
                                    </InlineStack>
                                </div>
                            ) : (
                                <div className="afs-empty">
                                    <Text
                                        as="p"
                                        tone="subdued"
                                        alignment="center"
                                    >
                                        No results found
                                    </Text>
                                </div>
                            )}

                            {items.length > 0 && isLoading && (
                                <div className="afs-loading">
                                    <Spinner size="small" />

                                    <Text
                                        as="span"
                                        tone="subdued"
                                        variant="bodySm"
                                    >
                                        Loading more...
                                    </Text>
                                </div>
                            )}

                            {!isLoading &&
                                items.length > 0 &&
                                !hasNext && (
                                    <div className="afs-scroll-hint">
                                        <Text
                                            as="span"
                                            tone="subdued"
                                            variant="bodyXs"
                                        >
                                            No more results
                                        </Text>
                                    </div>
                                )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // --------------------------------------------------
    // SPECIFIC PAGE UI
    // --------------------------------------------------

    const renderSpecificPageUI = () => {
        // MANUAL INSTALLATION VIEW

        if (installationMode === "manual") {
            return (
                <BlockStack gap="400">
                    <BlockStack gap="200">
                        <Text as="h3" variant="headingSm">
                            Add your form manually
                        </Text>

                        <Text
                            as="p"
                            variant="bodySm"
                            tone="subdued"
                        >
                            Copy the code below and paste it into your Shopify
                            page using a Custom Liquid block.
                        </Text>
                    </BlockStack>

                    <div className="afs-code-box">
                        <code>{formCode}</code>

                        <Button
                            size="slim"
                            icon={ClipboardIcon}
                            onClick={copyFormCode}
                        >
                            Copy
                        </Button>
                    </div>

                    <BlockStack gap="300">
                        <InlineStack gap="300" blockAlign="center">
                            <span className="afs-step-icon afs-step-icon--done">
                                <Icon source={CheckIcon} />
                            </span>

                            <Text as="span" variant="bodyMd">
                                Open the theme editor on{" "}
                                <strong>{selectedPage?.title}</strong>.
                            </Text>
                        </InlineStack>

                        <InlineStack gap="300" blockAlign="center">
                            <span className="afs-step-icon">
                                <Icon source={ClipboardIcon} />
                            </span>

                            <Text as="span" variant="bodyMd">
                                Add a <strong>Custom Liquid</strong> block to
                                your selected page.
                            </Text>
                        </InlineStack>

                        <InlineStack gap="300" blockAlign="center">
                            <span className="afs-step-icon">
                                <Icon source={ClipboardIcon} />
                            </span>

                            <Text as="span" variant="bodyMd">
                                Paste your copied form code into the block.
                            </Text>
                        </InlineStack>

                        <InlineStack gap="300" blockAlign="center">
                            <span className="afs-step-icon">
                                <Icon source={CheckIcon} />
                            </span>

                            <Text as="span" variant="bodyMd">
                                Click <strong>Save</strong> to publish your
                                changes.
                            </Text>
                        </InlineStack>
                    </BlockStack>

                    <Divider />

                    {/* SWITCH BACK TO AUTOMATIC INSTALLATION */}

                    <InlineStack gap="100" blockAlign="center" wrap>
                        <Text
                            as="span"
                            variant="bodySm"
                            tone="subdued"
                        >
                            Rather not edit the page?
                        </Text>

                        <Button
                            variant="plain"
                            onClick={() =>
                                setInstallationMode("automatic")
                            }
                        >
                            Let us add it for you
                        </Button>
                    </InlineStack>

                    <Banner tone="info" icon={InfoIcon}>
                        Your form will be displayed on{" "}
                        <strong>{selectedPage?.title}</strong>.
                    </Banner>
                </BlockStack>
            );
        }

        // AUTOMATIC INSTALLATION VIEW

        return (
            <BlockStack gap="400">
                {showSuccess && (
                    <Banner tone="success" title="Form added successfully">
                        {pageResult.published
                            ? `Your form is on ${selectedPage?.title}.`
                            : "This page is hidden. Make it visible in Shopify before viewing it."}
                    </Banner>
                )}

                {installError && (
                    <Banner tone="critical">{installError}</Banner>
                )}

                <Text as="h3" variant="headingSm">
                    How to add the form to the {selectedPage?.title}
                </Text>

                <div
                    className="afs-page-install-layout"
                    style={{
                        display: "grid",
                        gridTemplateColumns:
                            "minmax(0, 1fr) minmax(0, 1fr)",
                        gap: "24px",
                        alignItems: "center",
                    }}
                >
                    {/* LEFT SIDE */}

                    <BlockStack gap="300">
                        <Text
                            as="p"
                            variant="bodySm"
                            tone="subdued"
                        >
                            Choose where you want your form to appear on this
                            page.
                        </Text>

                        <button
                            type="button"
                            onClick={() => setPlacement("top")}
                            aria-pressed={placement === "top"}
                            style={{
                                width: "100%",
                                padding: "14px",
                                borderRadius: "8px",
                                border:
                                    placement === "top"
                                        ? "2px solid #303030"
                                        : "1px solid #E1E3E5",
                                background:
                                    placement === "top"
                                        ? "#F6F6F7"
                                        : "#FFFFFF",
                                cursor: "pointer",
                                textAlign: "left",
                            }}
                        >
                            <BlockStack gap="100">
                                <InlineStack
                                    align="space-between"
                                    blockAlign="center"
                                >
                                    <Text
                                        as="span"
                                        variant="bodyMd"
                                        fontWeight="semibold"
                                    >
                                        Top of page
                                    </Text>

                                    {placement === "top" && (
                                        <Icon source={CheckIcon} />
                                    )}
                                </InlineStack>

                                <Text
                                    as="span"
                                    variant="bodySm"
                                    tone="subdued"
                                >
                                    Display your form before the page content.
                                </Text>
                            </BlockStack>
                        </button>

                        <button
                            type="button"
                            onClick={() => setPlacement("bottom")}
                            aria-pressed={placement === "bottom"}
                            style={{
                                width: "100%",
                                padding: "14px",
                                borderRadius: "8px",
                                border:
                                    placement === "bottom"
                                        ? "2px solid #303030"
                                        : "1px solid #E1E3E5",
                                background:
                                    placement === "bottom"
                                        ? "#F6F6F7"
                                        : "#FFFFFF",
                                cursor: "pointer",
                                textAlign: "left",
                            }}
                        >
                            <BlockStack gap="100">
                                <InlineStack
                                    align="space-between"
                                    blockAlign="center"
                                >
                                    <Text
                                        as="span"
                                        variant="bodyMd"
                                        fontWeight="semibold"
                                    >
                                        Bottom of page
                                    </Text>

                                    {placement === "bottom" && (
                                        <Icon source={CheckIcon} />
                                    )}
                                </InlineStack>

                                <Text
                                    as="span"
                                    variant="bodySm"
                                    tone="subdued"
                                >
                                    Display your form after the page content.
                                </Text>
                            </BlockStack>
                        </button>

                        <BlockStack gap="200">
                            <InlineStack
                                gap="200"
                                blockAlign="center"
                            >
                                <span className="afs-step-icon afs-step-icon--done">
                                    <Icon source={CheckIcon} />
                                </span>

                                <Text as="span" variant="bodySm">
                                    Select your preferred position.
                                </Text>
                            </InlineStack>

                            <InlineStack
                                gap="200"
                                blockAlign="center"
                            >
                                <span className="afs-step-icon">
                                    <Icon source={ExternalIcon} />
                                </span>

                                <Text as="span" variant="bodySm">
                                    Click the button below to install it on{" "}
                                    <strong>{selectedPage?.title}</strong>.
                                </Text>
                            </InlineStack>
                        </BlockStack>
                    </BlockStack>

                    {/* RIGHT SIDE: PAGE PREVIEW */}

                    <BlockStack gap="200">
                        <Text
                            as="span"
                            variant="bodySm"
                            fontWeight="semibold"
                            alignment="center"
                        >
                            Page preview
                        </Text>

                        <PagePositionPreview placement={placement} />
                    </BlockStack>
                </div>

                <Banner tone="info" icon={InfoIcon}>
                    Your form will be displayed on{" "}
                    <strong>{selectedPage?.title}</strong>.
                </Banner>

                <Divider />

                <InlineStack gap="100" blockAlign="center" wrap>
                    <Text
                        as="span"
                        variant="bodySm"
                        tone="subdued"
                    >
                        Prefer to install it yourself?
                    </Text>

                    <Button
                        variant="plain"
                        onClick={() =>
                            setInstallationMode("manual")
                        }
                    >
                        Paste the form code yourself
                    </Button>
                </InlineStack>
            </BlockStack>
        );
    };

    // --------------------------------------------------
    // MODAL
    // --------------------------------------------------

    const isManualPageMode =
        target === "page" && installationMode === "manual";

    return (
        <>
            {!isControlled && (
                <Button onClick={() => setInternalIsOpen(true)}>
                    Add form to store
                </Button>
            )}

            <Modal
                open={isOpen}
                onClose={closeModal}
                title="Add Contact form to your store"
                size="large"
                primaryAction={{
                    content: isManualPageMode
                        ? "Open page"
                        : isAutoPageMode && showSuccess
                          ? "View page"
                          : isAutoPageMode && needsMove
                            ? "Move form"
                            : config.button,

                    loading: isAutoPageMode && isPageBusy,

                    onAction: handleAddForm,

                    disabled:
                        config.disabled ||
                        (!isManualPageMode &&
                            target === "home" &&
                            (themeFetcher.state !== "idle" ||
                                !themeFetcher.data?.mainThemeId)),

                    icon: ExternalIcon,
                }}
                secondaryActions={[
                    {
                        content: "Close",
                        onAction: closeModal,
                    },
                ]}
            >
                <Modal.Section>
                    <BlockStack gap="400">
                        <Text as="h3" variant="headingSm">
                            Where should customers find this form?
                        </Text>

                        <div className="afs-options">
                            {renderOption({
                                type: "home",
                                title: "Home page",
                                subtitle: "Your storefront",
                                icon: HomeIcon,
                                active: target === "home",
                            })}

                            {renderOption({
                                type: "page",
                                title: "Specific page",
                                subtitle:
                                    selectedPage?.title || "Choose a page",
                                icon: PageIcon,
                                active: target === "page",
                                dropdown: true,
                            })}

                            {renderOption({
                                type: "product",
                                title: "Product page",
                                subtitle: selectedProduct.title,
                                icon: ProductIcon,
                                active: target === "product",
                                dropdown: true,
                            })}

                            {/* SHARE LINK PRO OPTION
                            <div className="afs-option-wrap">
                                <button
                                    type="button"
                                    className={`afs-option ${
                                        target === "link"
                                            ? "afs-option--active"
                                            : ""
                                    }`}
                                    onClick={() =>
                                        handleTargetChange("link")
                                    }
                                >
                                    <span className="afs-option__icon">
                                        <Icon source={LinkIcon} />
                                    </span>

                                    <span className="afs-option__text">
                                        <InlineStack
                                            gap="100"
                                            blockAlign="center"
                                        >
                                            <Text
                                                as="span"
                                                variant="bodySm"
                                                fontWeight="semibold"
                                            >
                                                Share link
                                            </Text>

                                            <Badge tone="info">
                                                Pro
                                            </Badge>
                                        </InlineStack>

                                        <Text
                                            as="span"
                                            variant="bodyXs"
                                            tone="subdued"
                                        >
                                            Email, social, any site
                                        </Text>
                                    </span>
                                </button>
                            </div>
                            */}
                        </div>
                    </BlockStack>
                </Modal.Section>

                <Divider />

                {/* SPECIFIC PAGE UI */}

                {target === "page" ? (
                    selectedPage ? (
                        <Modal.Section>
                            {renderSpecificPageUI()}
                        </Modal.Section>
                    ) : null
                ) : (
                    /* EXISTING HOME, PRODUCT AND SHARE LINK UI */

                    <Modal.Section>
                        <BlockStack gap="400">
                            <Text as="h3" variant="headingSm">
                                {config.title}
                            </Text>

                            <BlockStack gap="300">
                                <InlineStack
                                    gap="300"
                                    blockAlign="center"
                                >
                                    <span className="afs-step-icon afs-step-icon--done">
                                        <Icon source={CheckIcon} />
                                    </span>

                                    <Text as="span" variant="bodyMd">
                                        Choose where the form shows
                                    </Text>
                                </InlineStack>

                                <InlineStack
                                    gap="300"
                                    blockAlign="start"
                                >
                                    <span className="afs-step-icon">
                                        <Icon source={ClipboardIcon} />
                                    </span>

                                    <BlockStack gap="200">
                                        <Text as="span" variant="bodyMd">
                                            Copy your form code
                                        </Text>

                                        <div className="afs-code-box">
                                            <code>{formCode}</code>

                                            <Button
                                                size="slim"
                                                icon={ClipboardIcon}
                                                onClick={copyFormCode}
                                            >
                                                Copy
                                            </Button>
                                        </div>
                                    </BlockStack>
                                </InlineStack>

                                <InlineStack
                                    gap="300"
                                    blockAlign="start"
                                >
                                    <span className="afs-step-icon">
                                        <Icon source={CheckIcon} />
                                    </span>

                                    <Text as="span" variant="bodyMd">
                                        {config.editor}
                                    </Text>
                                </InlineStack>

                                {!config.isLink && (
                                    <>
                                        <InlineStack
                                            gap="300"
                                            blockAlign="start"
                                        >
                                            <span className="afs-step-icon">
                                                <Icon source={CheckIcon} />
                                            </span>

                                            <Text as="span" variant="bodyMd">
                                                In the <strong>Apps</strong>{" "}
                                                section, choose your{" "}
                                                <strong>SyncForm</strong> app
                                                block.
                                            </Text>
                                        </InlineStack>

                                        <InlineStack
                                            gap="300"
                                            blockAlign="start"
                                        >
                                            <span className="afs-step-icon">
                                                <Icon source={CheckIcon} />
                                            </span>

                                            <Text as="span" variant="bodyMd">
                                                Configure the block settings
                                                and click <strong>Save</strong>.
                                            </Text>
                                        </InlineStack>
                                    </>
                                )}
                            </BlockStack>

                            <Banner tone="info" icon={InfoIcon}>
                                {config.note}
                            </Banner>
                        </BlockStack>
                    </Modal.Section>
                )}
            </Modal>
        </>
    );
}