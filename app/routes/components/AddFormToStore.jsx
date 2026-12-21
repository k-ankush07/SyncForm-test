
import React, { useEffect, useMemo, useState } from "react";
import { useFetcher } from "react-router";

import {
    Badge,
    Banner,
    BlockStack,
    Box,
    Button,
    Card,
    Combobox,
    Divider,
    Icon,
    InlineStack,
    Listbox,
    Modal,
    Popover,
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

// ======================================================
// CONSTANTS
// ======================================================

const DEFAULT_PRODUCT = {
    id: "all",
    title: "All products",
    sub: "Default template",
};

// ======================================================
// COMPONENT
// ======================================================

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
    // DROPDOWN STATE
    // --------------------------------------------------

    const [openDropdown, setOpenDropdown] = useState(null);
    const [pageSearch, setPageSearch] = useState("");
    const [productSearch, setProductSearch] = useState("");

    // --------------------------------------------------
    // API DATA
    // --------------------------------------------------

    const pages = pageFetcher.data?.items || [];
    const products = productFetcher.data?.items || [];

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
    }, [isOpen, formId]);

    // --------------------------------------------------
    // FETCH PAGES
    // --------------------------------------------------

    useEffect(() => {
        if (!isOpen || openDropdown !== "page") return;

        const timer = setTimeout(() => {
            pageFetcher.load(
                `/app/api/store-resources?type=pages&query=${encodeURIComponent(pageSearch)}`
            );
        }, 300);

        return () => clearTimeout(timer);
    }, [isOpen, openDropdown, pageSearch]);

    // --------------------------------------------------
    // FETCH PRODUCTS
    // --------------------------------------------------

    useEffect(() => {
        if (!isOpen || openDropdown !== "product") return;

        const timer = setTimeout(() => {
            productFetcher.load(
                `/app/api/store-resources?type=products&query=${encodeURIComponent(productSearch)}`
            );
        }, 300);

        return () => clearTimeout(timer);
    }, [isOpen, openDropdown, productSearch]);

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
                    title: "How to add the form to a specific page",
                    editor: pageName
                        ? `Open the theme editor on ${pageName}.`
                        : "Choose a page above, then click Add form to open the theme editor.",
                    note: pageName
                        ? `Shows only on the "${pageName}" page.`
                        : "Pick a page from the dropdown to continue.",
                    button: "Add form to page",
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
    // TARGET SELECTION
    // --------------------------------------------------

    const handleTargetChange = (newTarget) => {
        setTarget(newTarget);

        if (newTarget === "page" || newTarget === "product") {
            setOpenDropdown((current) =>
                current === newTarget ? null : newTarget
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

        setSelectedPage(page);
        setTarget("page");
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
    // --------------------------------------------------

    const handleAddForm = () => {
        if (config.disabled || !onAddToTheme) return;

        onAddToTheme({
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
        children,
    }) => {
        const optionButton = (
            <button
                type="button"
                className={`afs-option ${active ? "afs-option--active" : ""}`}
                onClick={() => handleTargetChange(type)}
            >
                <span className="afs-option-icon">
                    <Icon source={icon} />
                </span>

                <span className="afs-option-content">
                    <Text as="span" variant="bodySm" fontWeight="semibold">
                        {title}
                    </Text>

                    <Text as="span" variant="bodyXs" tone="subdued">
                        {subtitle}
                    </Text>
                </span>

                {dropdown && (
                    <Icon source={ChevronDownIcon} />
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
                ...products.filter((item) => String(item.id) !== "all"),
            ];

        const selectedItem = isPage ? selectedPage : selectedProduct;
        const handleSelect = isPage
            ? handlePageSelect
            : handleProductSelect;

        return (
            <div className="afs-option-wrap" key={type}>
                <Popover
                    active={openDropdown === type}
                    activator={optionButton}
                    onClose={() => setOpenDropdown(null)}
                    autofocusTarget="none"
                    preferredAlignment="left"
                    preferredPosition="below"
                    fluidContent={false}
                >
                    <div className="afs-popover-content">
                        <Combobox
                            activator={
                                <Combobox.TextField
                                    prefix={<Icon source={SearchIcon} />}
                                    value={search}
                                    onChange={setSearch}
                                    placeholder={
                                        isPage ? "Search pages" : "Search products"
                                    }
                                    autoComplete="off"
                                    label={
                                        isPage ? "Search pages" : "Search products"
                                    }
                                    labelHidden
                                />
                            }
                        >
                            <div className="afs-listbox">
                                {fetcher.state !== "idle" ? (
                                    <Box padding="300">
                                        <InlineStack align="center">
                                            <Text as="span" tone="subdued">
                                                Loading...
                                            </Text>
                                        </InlineStack>
                                    </Box>
                                ) : items.length > 0 ? (
                                    <Listbox onSelect={handleSelect}>
                                        {items.map((item) => (
                                            <Listbox.Option
                                                key={item.id}
                                                value={String(item.id)}
                                                selected={
                                                    String(selectedItem?.id) ===
                                                    String(item.id)
                                                }
                                            >
                                                <InlineStack
                                                    align="space-between"
                                                    blockAlign="center"
                                                >
                                                    <BlockStack gap="050">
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
                                                    </BlockStack>

                                                    {String(selectedItem?.id) ===
                                                        String(item.id) && (
                                                            <Icon source={CheckIcon} />
                                                        )}
                                                </InlineStack>
                                            </Listbox.Option>
                                        ))}
                                    </Listbox>
                                ) : (
                                    <Box padding="300">
                                        <Text
                                            as="p"
                                            tone="subdued"
                                            alignment="center"
                                        >
                                            No results found
                                        </Text>
                                    </Box>
                                )}
                            </div>
                        </Combobox>
                    </div>
                </Popover>
            </div>
        );
    };

    // --------------------------------------------------
    // MODAL
    // --------------------------------------------------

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
                    content: config.button,
                    onAction: handleAddForm,
                    disabled: config.disabled,
                    icon: ExternalIcon,
                }}
                secondaryActions={[
                    {
                        content: "Close",
                        onAction: closeModal,
                    },
                ]}
            >
                {/* LOCATION OPTIONS */}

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
                                subtitle: selectedPage?.title || "Choose a page",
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

                            <div className="afs-option-wrap">
                                <button
                                    type="button"
                                    className={`afs-option ${target === "link"
                                            ? "afs-option--active"
                                            : ""
                                        }`}
                                    onClick={() => handleTargetChange("link")}
                                >
                                    <span className="afs-option-icon">
                                        <Icon source={LinkIcon} />
                                    </span>

                                    <span className="afs-option-content">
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

                                            <Badge tone="info">Pro</Badge>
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
                        </div>
                    </BlockStack>
                </Modal.Section>

                <Divider />

                {/* INSTRUCTIONS */}

                <Modal.Section>
                    <BlockStack gap="400">
                        <Text as="h3" variant="headingSm">
                            {config.title}
                        </Text>

                        <BlockStack gap="300">

                            {/* STEP 1 */}

                            <InlineStack gap="300" blockAlign="center">
                                <span className="afs-step-icon afs-step-icon--done">
                                    <Icon source={CheckIcon} />
                                </span>

                                <Text as="span" variant="bodyMd">
                                    Choose where the form shows
                                </Text>
                            </InlineStack>

                            {/* STEP 2 */}

                            <InlineStack gap="300" blockAlign="start">
                                <span className="afs-step-icon">
                                    <Icon source={ClipboardIcon} />
                                </span>

                                <BlockStack gap="200">
                                    <Text as="span" variant="bodyMd">
                                        Copy your form code
                                    </Text>

                                    <div className="afs-code-box">
                                        <Text
                                            as="span"
                                            variant="bodySm"
                                            tone="subdued"
                                        >
                                            SyncForm embed code will be available
                                            after storefront integration.
                                        </Text>

                                        <Button
                                            size="slim"
                                            icon={ClipboardIcon}
                                            disabled
                                        >
                                            Copy
                                        </Button>
                                    </div>
                                </BlockStack>
                            </InlineStack>

                            {/* STEP 3 */}

                            <InlineStack gap="300" blockAlign="start">
                                <span className="afs-step-icon">
                                    <Icon source={CheckIcon} />
                                </span>

                                <Text as="span" variant="bodyMd">
                                    {config.editor}
                                </Text>
                            </InlineStack>

                            {/* STEP 4 */}

                            {!config.isLink && (
                                <>
                                    <InlineStack gap="300" blockAlign="start">
                                        <span className="afs-step-icon">
                                            <Icon source={CheckIcon} />
                                        </span>

                                        <Text as="span" variant="bodyMd">
                                            In the <strong>Apps</strong> section,
                                            choose your <strong>SyncForm</strong> app block.
                                        </Text>
                                    </InlineStack>

                                    <InlineStack gap="300" blockAlign="start">
                                        <span className="afs-step-icon">
                                            <Icon source={CheckIcon} />
                                        </span>

                                        <Text as="span" variant="bodyMd">
                                            Configure the block settings and click
                                            <strong> Save</strong>.
                                        </Text>
                                    </InlineStack>
                                </>
                            )}
                        </BlockStack>

                        {/* INFORMATION NOTE */}

                        <Banner
                            tone="info"
                            icon={InfoIcon}
                        >
                            {config.note}
                        </Banner>
                    </BlockStack>
                </Modal.Section>
            </Modal>
        </>
    );
}
