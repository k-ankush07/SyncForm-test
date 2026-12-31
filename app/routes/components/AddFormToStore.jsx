import React, { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { Icon, Spinner } from "@shopify/polaris";
import {
    CheckIcon,
    ChevronDownIcon,
    ClipboardIcon,
    ExternalIcon,
    HomeIcon,
    InfoIcon,
    LinkIcon,
    LockIcon,
    PageDownIcon,
    PageIcon,
    PageUpIcon,
    PlayIcon,
    ProductIcon,
    SearchIcon,
    XIcon,
} from "@shopify/polaris-icons";

import "./AddFormToStore.css";

const ALL_PRODUCTS = {
    id: "all",
    title: "All products",
    sub: "Every product on the default template",
};

const openTab = (url) => window.open(url, "_blank", "noopener,noreferrer");
const numericId = (gid) => String(gid).split("/").pop();

// --------------------------------------------------
// PAGINATED RESOURCE LIST (pages / products)
// --------------------------------------------------

function useResourceList(type, active) {
    const fetcher = useFetcher();
    const [search, setSearch] = useState("");
    const [list, setList] = useState({ items: [], cursor: null, hasNext: false });
    const requestRef = useRef(null);

    const load = (cursor) => {
        const query = search.trim();
        requestRef.current = { append: Boolean(cursor), query };

        const params = new URLSearchParams({ type });
        if (query) params.set("query", query);
        if (cursor) params.set("cursor", cursor);

        fetcher.load(`/app/api/store-resources?${params.toString()}`);
    };

    useEffect(() => {
        if (!active) return;

        const timer = setTimeout(
            () => {
                setList({ items: [], cursor: null, hasNext: false });
                load();
            },
            search.trim() ? 300 : 0
        );

        return () => clearTimeout(timer);
    }, [active, search]);

    // Runs only when a new response arrives, so old data is never re-applied
    useEffect(() => {
        const data = fetcher.data;
        const request = requestRef.current;

        if (!request || !Array.isArray(data?.items)) return;
        if (request.query !== search.trim()) return;

        setList((previous) => {
            const known = new Set(previous.items.map((i) => String(i.id)));

            return {
                items: request.append
                    ? [
                          ...previous.items,
                          ...data.items.filter((i) => !known.has(String(i.id))),
                      ]
                    : data.items,
                cursor: data.endCursor || null,
                hasNext: Boolean(data.hasNextPage),
            };
        });

        requestRef.current = null;
    }, [fetcher.data]);

    const onScroll = (event) => {
        const el = event.currentTarget;
        const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;

        if (
            nearBottom &&
            list.hasNext &&
            list.cursor &&
            fetcher.state === "idle" &&
            !requestRef.current
        ) {
            load(list.cursor);
        }
    };

    const reset = () => {
        setSearch("");
        setList({ items: [], cursor: null, hasNext: false });
        requestRef.current = null;
    };

    return {
        items: list.items,
        loading: fetcher.state !== "idle",
        search,
        setSearch,
        onScroll,
        reset,
    };
}

// --------------------------------------------------
// SMALL PIECES
// --------------------------------------------------

function Step({ done, children }) {
    return (
        <div className="afs-step">
            <span className={`afs-step__icon ${done ? "afs-step__icon--done" : ""}`}>
                <Icon source={CheckIcon} />
            </span>
            <div className="afs-step__body">{children}</div>
        </div>
    );
}

function Note({ children }) {
    return (
        <div className="afs-note">
            <span className="afs-note__icon">
                <Icon source={InfoIcon} />
            </span>
            <p>{children}</p>
        </div>
    );
}

function VideoCard({ video }) {
    const [playing, setPlaying] = useState(false);

    if (playing && video?.url) {
        return (
            <div className="afs-video">
                <video src={video.url} controls autoPlay />
            </div>
        );
    }

    return (
        <button
            type="button"
            className="afs-video"
            disabled={!video?.url}
            onClick={() => setPlaying(true)}
            aria-label="Watch how it's done"
        >
            {video?.poster && <img src={video.poster} alt="" />}
            <span className="afs-video__tag">Step by step</span>
            <span className="afs-video__play">
                <Icon source={PlayIcon} />
            </span>
            <span className="afs-video__caption">Watch how it&apos;s done</span>
            {video?.duration && (
                <span className="afs-video__time">{video.duration}</span>
            )}
        </button>
    );
}

function StorePreview({ path, placement, isProduct }) {
    const form = (
        <div className="afs-mock__form">
            <i />
            <i />
            <b />
        </div>
    );
    const lines = (
        <div className="afs-mock__lines">
            <i />
            <i />
            <i />
            <i />
            <i />
        </div>
    );

    return (
        <div className="afs-preview" aria-hidden="true">
            <div className="afs-mock">
                <div className="afs-mock__bar">
                    <span />
                    <span />
                    <span />
                    <p>{path}</p>
                </div>

                <div className="afs-mock__nav">
                    <b />
                    <span />
                    <span />
                    <span />
                </div>

                {isProduct ? (
                    <div className="afs-mock__product">
                        <div className="afs-mock__image" />
                        <div>
                            <div className="afs-mock__title" />
                            <div className="afs-mock__price" />
                            <div className="afs-mock__buy" />
                            {placement === "top" && form}
                            {lines}
                            {placement === "bottom" && form}
                        </div>
                    </div>
                ) : (
                    <div className="afs-mock__page">
                        <div className="afs-mock__title" />
                        {placement === "top" && form}
                        {lines}
                        {placement === "bottom" && form}
                    </div>
                )}
            </div>
        </div>
    );
}

function PlacementPicker({ value, onChange, suffix }) {
    return (
        <div className="afs-segments">
            {[
                ["top", "Top", PageUpIcon],
                ["bottom", "Bottom", PageDownIcon],
            ].map(([key, label, icon]) => (
                <button
                    key={key}
                    type="button"
                    className={`afs-segment ${value === key ? "afs-segment--active" : ""}`}
                    aria-pressed={value === key}
                    onClick={() => onChange(key)}
                >
                    <Icon source={icon} />
                    {label} of {suffix}
                </button>
            ))}
        </div>
    );
}

function InstalledView({ title, placement, anchor, hint, children }) {
    return (
        <>
            <div className="afs-installed">
                <span className="afs-installed__icon">
                    <Icon source={CheckIcon} />
                </span>
                <div>
                    <h3>This form is already on {title}</h3>
                    <p>
                        {placement
                            ? `It sits ${placement === "top" ? "above" : "below"} the ${anchor}.`
                            : `You added it to the ${anchor} yourself.`}
                    </p>
                    {children}
                </div>
            </div>
            <Note>{hint}</Note>
        </>
    );
}

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

export default function AddFormToStore({
    formId,
    formName = "Contact",
    onUpgrade,
    homeVideo, // { url, poster, duration }
    productVideo, // { url, poster, duration }
    open: controlledOpen,
    onClose,
}) {
    const themeFetcher = useFetcher();
    const statusFetcher = useFetcher();
    const bulkPageStatusFetcher = useFetcher();
    const installFetcher = useFetcher();
    const productStatusFetcher = useFetcher();
    const productInstallFetcher = useFetcher();

    const [internalOpen, setInternalOpen] = useState(false);
    const isControlled = controlledOpen !== undefined;
    const isOpen = isControlled ? controlledOpen : internalOpen;

    const [target, setTarget] = useState("home");
    const [dropdown, setDropdown] = useState(null);
    const [page, setPage] = useState(null);
    const [product, setProduct] = useState(ALL_PRODUCTS);
    const [manual, setManual] = useState(false);
    const [placement, setPlacement] = useState("top");
    const [productPlacement, setProductPlacement] = useState("top");
    const [copied, setCopied] = useState(false);

    const pageList = useResourceList("pages", isOpen && dropdown === "page");
    const productList = useResourceList("products", isOpen && dropdown === "product");

    const dialogRef = useRef(null);

    const isSpecificProduct = target === "product" && product.id !== "all";

    const formCode = `<div class="syncform-embed" data-form-id="${formId}"></div>`;
    // The app proxy path stays the same when the server URL changes
    const pageCode = `${formCode}
<script type="module" src="/apps/syncform/syncform.js"></script>`;

    const copy = async (code) => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch (error) {
            console.error("Unable to copy form code:", error);
        }
    };

    // ---------- open / close ----------

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (isOpen && !dialog.open) {
            dialog.showModal();
            dialog.focus(); // no focus ring on the close button at open
        }
        if (!isOpen && dialog.open) dialog.close();
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;

        setTarget("home");
        setDropdown(null);
        setPage(null);
        setProduct(ALL_PRODUCTS);
        setManual(false);
        setPlacement("top");
        setProductPlacement("top");
        setCopied(false);
        pageList.reset();
        productList.reset();

        themeFetcher.load("/app/api/main-theme");
    }, [isOpen, formId]);

    const closeModal = () => {
        if (!isControlled) setInternalOpen(false);
        setDropdown(null);
        onClose?.();
    };

    useEffect(() => {
        if (!dropdown) return;

        const handleOutside = (event) => {
            if (!event.target.closest(".afs-picker")) setDropdown(null);
        };

        document.addEventListener("mousedown", handleOutside);
        return () => document.removeEventListener("mousedown", handleOutside);
    }, [dropdown]);

    // ---------- page install status ----------

    useEffect(() => {
        if (!isOpen || !page) return;

        const params = new URLSearchParams({ pageId: page.id, formId });
        statusFetcher.load(`/app/api/page-install?${params.toString()}`);
    }, [isOpen, page?.id, formId]);

    useEffect(() => {
        if (!isOpen || dropdown !== "page" || pageList.items.length === 0) return;

        const ids = pageList.items.map((item) => item.id).join(",");
        bulkPageStatusFetcher.load(
            `/app/api/page-install?${new URLSearchParams({ pageIds: ids, formId }).toString()}`
        );
    }, [isOpen, dropdown, pageList.items, formId]);

    useEffect(() => {
        if (statusFetcher.data?.placement) {
            setPlacement(statusFetcher.data.placement);
        }
    }, [statusFetcher.data]);

    const pageResult =
        statusFetcher.data?.pageId === page?.id &&
        statusFetcher.data?.formId === String(formId)
            ? statusFetcher.data
            : null;

    const bulkPageResult =
        bulkPageStatusFetcher.data?.formId === String(formId)
            ? bulkPageStatusFetcher.data
            : null;
    const bulkPageInstalled = bulkPageResult?.installedByPage || {};

    const needsMove =
        Boolean(pageResult?.placement) && pageResult.placement !== placement;
    const pageInstalled = Boolean(pageResult?.installed);
    const showPageSuccess = pageInstalled && !needsMove;
    const pageBusy =
        statusFetcher.state !== "idle" || installFetcher.state !== "idle";
    const installError =
        pageResult?.error ||
        (installFetcher.data?.pageId === page?.id
            ? installFetcher.data?.error
            : null);

    const removeFromPage = () => {
        if (pageBusy) return;

        installFetcher.submit(
            { intent: "remove", pageId: page.id, formId },
            { method: "post", action: "/app/api/page-install" }
        );
    };

    // ---------- product install status ----------

    useEffect(() => {
        if (!isOpen || !isSpecificProduct) return;

        const params = new URLSearchParams({ productId: product.id, formId });
        productStatusFetcher.load(`/app/api/product-install?${params.toString()}`);
    }, [isOpen, isSpecificProduct, product.id, formId]);

    useEffect(() => {
        if (productStatusFetcher.data?.placement) {
            setProductPlacement(productStatusFetcher.data.placement);
        }
    }, [productStatusFetcher.data]);

    const productResult =
        productStatusFetcher.data?.productId === product.id &&
        productStatusFetcher.data?.formId === String(formId)
            ? productStatusFetcher.data
            : null;

    const productInstalled = Boolean(productResult?.installed);
    const productNeedsMove =
        Boolean(productResult?.placement) &&
        productResult.placement !== productPlacement;
    const showProductSuccess = productInstalled && !productNeedsMove;
    const productBusy =
        productStatusFetcher.state !== "idle" ||
        productInstallFetcher.state !== "idle";
    const productError =
        productResult?.error ||
        (productInstallFetcher.data?.productId === product.id
            ? productInstallFetcher.data?.error
            : null);

    const submitProduct = (intent) => {
        if (productBusy) return;

        productInstallFetcher.submit(
            { intent, productId: product.id, formId, placement: productPlacement },
            { method: "post", action: "/app/api/product-install" }
        );
    };

    const pasteOnProduct = () => {
        copy(pageCode);
        openTab(`shopify:admin/products/${numericId(product.id)}`);
    };

    // ---------- theme editor ----------

    const themeId = themeFetcher.data?.mainThemeId;

    const openThemeEditor = (template, blockTarget) => {
        const blockId = `${window.shopify.config.apiKey}/syncform-block`;

        openTab(
            `shopify:admin/themes/${themeId}/editor?template=${template}` +
                `&addAppBlockId=${encodeURIComponent(blockId)}` +
                `&target=${blockTarget}`
        );
    };

    // ---------- primary button ----------

    let primary;

    if (target === "link") {
        primary = {
            label: "Upgrade to Pro",
            disabled: !onUpgrade,
            run: () => onUpgrade?.(),
        };
    } else if (target === "page" && page && manual) {
        primary = {
            label: "Open page",
            icon: true,
            run: () => openTab(`shopify:admin/pages/${numericId(page.id)}`),
        };
    } else if (target === "page" && page) {
        primary = showPageSuccess
            ? { label: "View page", icon: true, run: () => openTab(pageResult.url) }
            : {
                  label: needsMove ? "Move form" : `Add form to ${page.title}`,
                  loading: pageBusy,
                  run: () =>
                      installFetcher.submit(
                          { pageId: page.id, formId, placement },
                          { method: "post", action: "/app/api/page-install" }
                      ),
              };
    } else if (isSpecificProduct) {
        primary = showProductSuccess
            ? {
                  label: "View product",
                  icon: true,
                  loading: productBusy,
                  run: () => openTab(productResult.url),
              }
            : {
                  label: productNeedsMove ? "Move form" : `Add form to ${product.title}`,
                  loading: productBusy,
                  run: () => submitProduct("install"),
              };
    } else if (target === "product") {
        primary = {
            label: "Add form to product page",
            icon: true,
            disabled: !themeId,
            run: () => openThemeEditor("product", "mainSection"),
        };
    } else {
        primary = {
            label: "Add form to home page",
            icon: true,
            disabled: !themeId,
            run: () => openThemeEditor("index", "newAppsSection"),
        };
    }

    // ---------- option cards ----------

    const selectTarget = (type) => {
        setManual(false);

        if (type === "page") {
            if (page) setTarget("page");
            setDropdown((current) => (current === "page" ? null : "page"));
            return;
        }

        setTarget(type);
        setDropdown((current) =>
            type === "product" && current !== "product" ? "product" : null
        );
    };

    const selectPage = (item) => {
        if (item.id !== page?.id) setPlacement("top");
        setPage(item);
        setTarget("page");
        setManual(false);
        setDropdown(null);
        pageList.setSearch("");
    };

    const selectProduct = (item) => {
        setProduct(item);
        setTarget("product");
        if (item.id !== product.id) setProductPlacement("top");
        setDropdown(null);
        productList.setSearch("");
    };

    const renderCard = ({ type, title, sub, icon, hasMenu, badge }) => (
        <button
            type="button"
            className={`afs-card ${target === type ? "afs-card--active" : ""}`}
            onClick={() => selectTarget(type)}
            aria-haspopup={hasMenu ? "listbox" : undefined}
            aria-expanded={hasMenu ? dropdown === type : undefined}
        >
            <span className="afs-card__icon">
                <Icon source={icon} />
            </span>
            <span className="afs-card__text">
                <span className="afs-card__title">
                    {title}
                    {badge}
                </span>
                <span className="afs-card__sub">{sub}</span>
            </span>
            {hasMenu && (
                <span className="afs-card__chevron">
                    <Icon source={ChevronDownIcon} />
                </span>
            )}
        </button>
    );

    // ---------- dropdowns ----------

    const renderSearch = (list, label) => (
        <label className="afs-search">
            <Icon source={SearchIcon} />
            <input
                type="search"
                value={list.search}
                placeholder={label}
                aria-label={label}
                autoComplete="off"
                onChange={(event) => list.setSearch(event.target.value)}
            />
        </label>
    );

    const renderRow = ({ item, selected, added, onSelect, leading, sub }) => (
        <button
            key={item.id}
            type="button"
            role="option"
            aria-selected={selected}
            className="afs-row"
            onClick={() => onSelect(item)}
        >
            {leading}
            <span className="afs-row__text">
                <span>{item.title}</span>
                {sub && <small>{sub}</small>}
            </span>
            {added && <span className="afs-badge">Added</span>}
            {selected && (
                <span className="afs-row__check">
                    <Icon source={CheckIcon} />
                </span>
            )}
        </button>
    );

    const renderStatus = (list) => {
        if (list.loading) {
            return (
                <div className="afs-empty">
                    <Spinner size="small" accessibilityLabel="Loading" />
                </div>
            );
        }

        return list.items.length === 0 ? (
            <div className="afs-empty">No results found</div>
        ) : null;
    };

    const rowIcon = (source) => (
        <span className="afs-row__icon">
            <Icon source={source} />
        </span>
    );

    const pageMenu = (
        <div className="afs-menu" role="listbox" onScroll={pageList.onScroll}>
            {renderSearch(pageList, "Search pages")}
            {pageList.items.map((item) =>
                renderRow({
                    item,
                    selected: page?.id === item.id,
                    added:
                        item.added ||
                        bulkPageInstalled[item.id] ||
                        (page?.id === item.id && pageInstalled),
                    onSelect: selectPage,
                    leading: rowIcon(PageIcon),
                    sub: item.sub,
                })
            )}
            {renderStatus(pageList)}
        </div>
    );

    const productMenu = (
        <div className="afs-menu" role="listbox" onScroll={productList.onScroll}>
            {renderRow({
                item: ALL_PRODUCTS,
                selected: product.id === "all",
                onSelect: selectProduct,
                leading: rowIcon(ProductIcon),
                sub: ALL_PRODUCTS.sub,
            })}
            <div className="afs-menu__label">Or just one product</div>
            {renderSearch(productList, "Search products")}
            {productList.items
                .filter((item) => item.id !== "all")
                .map((item) =>
                    renderRow({
                        item,
                        selected: product.id === item.id,
                        added: item.added || (product.id === item.id && productInstalled),
                        onSelect: selectProduct,
                        leading: (
                            <span className="afs-thumb">
                                {item.image ? (
                                    <img src={item.image} alt="" />
                                ) : (
                                    <Icon source={ProductIcon} />
                                )}
                            </span>
                        ),
                    })
                )}
            {renderStatus(productList)}
        </div>
    );

    // ---------- body panels ----------

    const themeSteps = () => {
        const isProduct = target === "product";

        return (
            <>
                <div className="afs-columns">
                    <div>
                        <h3>
                            How to add the form to your{" "}
                            {isProduct ? "product pages" : "home page"}
                        </h3>
                        <Step done>Choose where the form shows</Step>
                        <Step>
                            Copy your form code
                            <div className="afs-code">
                                <code title={formCode}>{formCode}</code>
                                <button type="button" onClick={() => copy(formCode)}>
                                    <Icon source={ClipboardIcon} />
                                    {copied ? "Copied" : "Copy"}
                                </button>
                            </div>
                        </Step>
                        <Step>
                            Click <strong>Add form</strong> to open the theme editor on
                            your {isProduct ? "product pages" : "home page"}
                        </Step>
                        <Step>
                            In the <strong>Apps</strong> section, choose{" "}
                            <strong>SyncForm</strong> (search for it if you don&apos;t see
                            it)
                        </Step>
                        <Step>
                            In the block settings, paste the form code, then click{" "}
                            <strong>Save</strong>
                        </Step>
                    </div>

                    <VideoCard
                        key={target}
                        video={isProduct ? productVideo : homeVideo}
                    />
                </div>

                {isProduct && (
                    <Note>
                        Shows on every product that uses the default template. For one
                        product only, pick it above.
                    </Note>
                )}
            </>
        );
    };

    const placementPanel = (item, isProduct) => {
        const value = isProduct ? productPlacement : placement;
        const noun = isProduct ? "product" : "page";
        const error = isProduct ? productError : installError;

        return (
            <>
                {error && (
                    <p className="afs-error" role="alert">
                        {error}
                    </p>
                )}

                <div className="afs-columns">
                    <div>
                        <h3>
                            How to add the form to{" "}
                            {isProduct ? item.title : `the ${item.title} page`}
                        </h3>
                        <Step done>Choose where the form shows</Step>
                        <Step done>
                            Choose where on the {noun}
                            <PlacementPicker
                                value={value}
                                onChange={isProduct ? setProductPlacement : setPlacement}
                                suffix={isProduct ? "description" : "page"}
                            />
                            <p className="afs-help">
                                {isProduct
                                    ? "Inside the product description, wherever your theme shows it."
                                    : "Above or below the text already on the page."}
                            </p>
                        </Step>
                        <Step>
                            Click <strong>Add form</strong>. We add it to{" "}
                            {isProduct ? item.title : `the ${item.title} page`} for you, and it shows
                            right away
                        </Step>
                        <p className="afs-alt">
                            Want it somewhere else on the {noun}?{" "}
                            <button
                                type="button"
                                className="afs-link"
                                onClick={() =>
                                    isProduct ? pasteOnProduct() : setManual(true)
                                }
                            >
                                {isProduct && copied
                                    ? "Code copied"
                                    : "Paste the form code yourself"}
                            </button>
                        </p>
                    </div>

                    <StorePreview
                        isProduct={isProduct}
                        placement={value}
                        path={item.sub || `/${noun}s/${item.handle || "your-" + noun}`}
                    />
                </div>

                <Note>
                    Only {isProduct ? item.title : `the ${item.title} page`} gets this
                    form. Other {noun}s that use the same template stay as they are.
                </Note>
            </>
        );
    };

    const manualPanel = () => (
        <>
            <h3>Add your form manually</h3>
            <Step done>
                Click <strong>Open page</strong> to edit <strong>{page.title}</strong>
            </Step>
            <Step>
                Copy your form code
                <div className="afs-code">
                    <code title={pageCode}>{pageCode}</code>
                    <button type="button" onClick={() => copy(pageCode)}>
                        <Icon source={ClipboardIcon} />
                        {copied ? "Copied" : "Copy"}
                    </button>
                </div>
            </Step>
            <Step>
                In the Content box, click <strong>&lt;/&gt;</strong> (Show HTML)
            </Step>
            <Step>
                Paste the code where you want the form, then click <strong>Save</strong>
            </Step>
            <p className="afs-alt">
                Rather not edit the page?{" "}
                <button type="button" className="afs-link" onClick={() => setManual(false)}>
                    Let us add it for you
                </button>
            </p>
        </>
    );

    let body;

    if (target === "link") {
        body = (
            <>
                <h3>Share your form with a link</h3>
                <Note>
                    Share links are available in the Pro plan. Upgrade to share your form
                    by email, social media or any website.
                </Note>
            </>
        );
    } else if (target === "page" && page) {
        if (manual) {
            body = manualPanel();
        } else if (showPageSuccess) {
            body = (
                <InstalledView
                    title={page.title}
                    placement={pageResult.placement}
                    anchor="page text"
                    hint="To show it on another page too, pick that page above."
                >
                    {pageResult.published === false && (
                        <p>This page is hidden. Make it visible in Shopify to view it.</p>
                    )}
                    {installError && (
                        <p className="afs-error" role="alert">
                            {installError}
                        </p>
                    )}
                    <button
                        type="button"
                        className="afs-link afs-link--critical"
                        disabled={pageBusy}
                        onClick={removeFromPage}
                    >
                        {pageBusy ? "Removing..." : "Remove from page"}
                    </button>
                    {pageResult.placement && (
                        <>
                            {" · "}
                            <button
                                type="button"
                                className="afs-link"
                                disabled={pageBusy}
                                onClick={() =>
                                    setPlacement(placement === "top" ? "bottom" : "top")
                                }
                            >
                                Move to {placement === "top" ? "bottom" : "top"}
                            </button>
                        </>
                    )}
                </InstalledView>
            );
        } else {
            body = placementPanel(page, false);
        }
    } else if (isSpecificProduct) {
        body = showProductSuccess ? (
            <InstalledView
                title={product.title}
                placement={productResult.placement}
                anchor="product description"
                hint="To show it on another product too, pick that product above."
            >
                {!productResult.published && (
                    <p>This product is not active. Make it active in Shopify to view it.</p>
                )}
                {productError && (
                    <p className="afs-error" role="alert">
                        {productError}
                    </p>
                )}
                <button
                    type="button"
                    className="afs-link afs-link--critical"
                    disabled={productBusy}
                    onClick={() => submitProduct("remove")}
                >
                    {productBusy ? "Removing..." : "Remove from product"}
                </button>
                {productResult.placement && (
                    <>
                        {" · "}
                        <button
                            type="button"
                            className="afs-link"
                            disabled={productBusy}
                            onClick={() =>
                                setProductPlacement(
                                    productPlacement === "top" ? "bottom" : "top"
                                )
                            }
                        >
                            Move to {productPlacement === "top" ? "bottom" : "top"}
                        </button>
                    </>
                )}
            </InstalledView>
        ) : (
            placementPanel(product, true)
        );
    } else {
        body = themeSteps();
    }

    return (
        <>
            {!isControlled && (
                <button
                    type="button"
                    className="afs-button afs-button--primary"
                    onClick={() => setInternalOpen(true)}
                >
                    Add form to store
                </button>
            )}

            <dialog
                ref={dialogRef}
                tabIndex={-1}
                className={`afs-modal ${dropdown ? "afs-modal--menu-open" : ""}`}
                aria-labelledby="afs-title"
                onCancel={(event) => {
                    event.preventDefault();
                    if (dropdown) setDropdown(null);
                    else closeModal();
                }}
            >
                <header className="afs-header">
                    <h2 id="afs-title">Add {formName} form to your store</h2>
                    <button
                        type="button"
                        className="afs-close"
                        aria-label="Close"
                        onClick={closeModal}
                    >
                        <Icon source={XIcon} />
                    </button>
                </header>

                <div className="afs-top">
                    <h3>Where should customers find this form?</h3>
                    <div className="afs-cards">
                        {renderCard({
                            type: "home",
                            title: "Home page",
                            sub: "Your storefront",
                            icon: HomeIcon,
                        })}
                        <div className="afs-picker">
                            {renderCard({
                                type: "page",
                                title: "Specific page",
                                sub: page?.title || "Choose a page",
                                icon: PageIcon,
                                hasMenu: true,
                            })}
                            {dropdown === "page" && pageMenu}
                        </div>
                        <div className="afs-picker">
                            {renderCard({
                                type: "product",
                                title: "Product page",
                                sub: product.title,
                                icon: ProductIcon,
                                hasMenu: true,
                            })}
                            {dropdown === "product" && productMenu}
                        </div>
                        {renderCard({
                            type: "link",
                            title: "Share link",
                            sub: "Email, social, any site",
                            icon: LinkIcon,
                            badge: (
                                <span className="afs-badge afs-badge--pro">
                                    <Icon source={LockIcon} />
                                    Pro
                                </span>
                            ),
                        })}
                    </div>
                </div>

                <div className="afs-body">{body}</div>

                <footer className="afs-footer">
                    <button type="button" className="afs-button" onClick={closeModal}>
                        Close
                    </button>
                    <button
                        type="button"
                        className="afs-button afs-button--primary"
                        disabled={primary.disabled || primary.loading}
                        onClick={primary.run}
                    >
                        {primary.loading ? (
                            <Spinner size="small" accessibilityLabel="Working" />
                        ) : (
                            <>
                                {primary.icon && <Icon source={ExternalIcon} />}
                                <span>{primary.label}</span>
                            </>
                        )}
                    </button>
                </footer>
            </dialog>
        </>
    );
}