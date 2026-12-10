import React, { useEffect, useMemo, useState } from "react";
import { useFetcher, useNavigate, useSearchParams } from "react-router";
import {
    Modal as PolarisModal,
    Text,
    BlockStack,
    Box,
    Badge,
    InlineStack,
    Image,
    Spinner,
} from "@shopify/polaris";
import { Modal, TitleBar } from "@shopify/app-bridge-react";

// --------------------------------------------------
// Dummy stats (static for now)
// --------------------------------------------------
const STATS = [
    {
        id: "submissions",
        label: "MONTHLY SUBMISSIONS",
        value: "4,812",
        trend: "+14.2%",
        arrow: true,
        icon: "clipboard",
        tile: "#f1f1f1",
        iconColor: "#303030",
    },
    {
        id: "views",
        label: "ACTIVE FORM VIEWS",
        value: "28.4k",
        trend: "+8.6%",
        arrow: true,
        icon: "eye",
        tile: "#f1f1f1",
        iconColor: "#303030",
    },
    {
        id: "webhooks",
        label: "SYNC WEBHOOKS",
        value: "99.98%",
        trend: "Optimal",
        arrow: false,
        icon: "check",
        tile: "#c7f5db",
        iconColor: "#1b7f4a",
    },
];

// ==================================================
// CSS (pixel-matched to the design)
// ==================================================
const css = `
.fp-root{font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f7f8fc;min-height:100vh;padding:40px 15px;color:#1a1a1a;-webkit-font-smoothing:antialiased;box-sizing:border-box}
.fp-root *{box-sizing:border-box}
.fp-container{width:100%;max-width:998px;margin:0 auto}
.fp-root button{font-family:inherit;cursor:pointer}

/* header */
.fp-header{display:flex;align-items:center;justify-content:space-between;height:26px;margin-bottom:17px}
.fp-title-wrap{display:flex;align-items:center;gap:8px}
.fp-title{font-size:22px;line-height:26px;font-weight:700;letter-spacing:-0.02em;margin:0;color:#1a1a1a}
.fp-count{font-size:10px;line-height:14px;font-weight:500;color:#616161;background:#e9e9ec;border-radius:6px;padding:1px 7px;margin-top:2px}
.fp-actions{display:flex;gap:7px}
.fp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:26px;padding:0 10px;border-radius:8px;font-size:12px;font-weight:500;line-height:1;white-space:nowrap;border:1px solid transparent}
.fp-btn-outline{background:#fff;border-color:#c9cccf;color:#1a1a1a;box-shadow:0 1px 0 rgba(0,0,0,.05)}
.fp-btn-dark{background:#1a1a1a;color:#fff;border-color:#1a1a1a}
.fp-btn-light{background:#f1f1f1;color:#303030;border-color:#f1f1f1}

/* cards */
.fp-card{background:#fff;border:1px solid #eceef3;border-radius:10px}

/* stats */
.fp-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.fp-stat{height:62px;padding:13px 12px 0 13px;display:flex;align-items:flex-start;justify-content:space-between}
.fp-stat-label{font-size:10px;line-height:12px;font-weight:500;letter-spacing:0.06em;color:#616161;text-transform:uppercase}
.fp-stat-row{display:flex;align-items:baseline;gap:6px;margin-top:3px}
.fp-stat-value{font-size:18px;line-height:24px;font-weight:600;letter-spacing:-0.02em;color:#1a1a1a}
.fp-stat-trend{display:inline-flex;align-items:center;gap:1px;font-size:10px;line-height:12px;font-weight:500;color:#0b7a4b}
.fp-stat-tile{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:-0px;align-self:center;position:relative;top:-6px}

/* table card */
.fp-table-card{margin-top:16px;overflow:hidden}
.fp-toolbar{display:flex;align-items:center;justify-content:space-between;padding:6px 14px 7px}
.fp-tabs{display:inline-flex;gap:2px;padding:2px;background:#f1f1f1;border-radius:8px}
.fp-tab{height:18px;padding:0 8px;border:0;border-radius:6px;background:transparent;font-size:11px;font-weight:500;color:#616161;line-height:18px}
.fp-tab.is-active{background:#fff;color:#1a1a1a;font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.14)}
.fp-tools{display:flex;align-items:center;gap:3px}
.fp-search{width:172px;height:24px;display:flex;align-items:center;gap:6px;padding:0 8px;background:#f1f1f1;border-radius:8px;color:#616161}
.fp-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;font-family:inherit;font-size:11px;color:#1a1a1a;padding:0}
.fp-search input::placeholder{color:#7a7a7a}
.fp-sort{width:24px;height:24px;border:0;border-radius:8px;background:#f1f1f1;display:flex;align-items:center;justify-content:center;color:#303030;padding:0}

.fp-row{display:grid;grid-template-columns:40px 96px minmax(0,1.5fr) 110px minmax(0,1fr) auto;align-items:center;height:38.5px;border-top:1px solid #ebebeb}
.fp-row>div{min-width:0}
.fp-row:hover:not(.fp-head){background:#fafafa}
.fp-head{height:29px;background:#f6f6f7;border-top:0;font-size:11px;font-weight:500;color:#616161}
.fp-cell-check{padding-left:12px;display:flex;align-items:center}
.fp-cell-action{padding-right:13px;text-align:right;display:flex;justify-content:flex-end;align-items:center;gap:3px;min-width:90px}
.fp-check{-webkit-appearance:none;appearance:none;width:12px;height:12px;border:1.2px solid #8c9196;border-radius:3px;background:#fff;margin:0;display:block;cursor:pointer}
.fp-check:checked{background:#1a1a1a url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'><path d='M2.5 6.2l2.4 2.4 4.6-5' fill='none' stroke='white' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/></svg>") center/10px no-repeat;border-color:#1a1a1a}

.fp-id{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;letter-spacing:0.02em;color:#616161}
.fp-title-cell{display:flex;align-items:center;gap:6px;min-width:0}
.fp-form-title{border:0;background:none;padding:0;font-size:12px;font-weight:600;color:#1a1a1a;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.fp-version{font-size:9.5px;line-height:14px;font-weight:500;color:#616161;background:#f1f1f1;border-radius:4px;padding:0 5px}
.fp-date{font-size:11px;color:#4a4a4a;font-variant-numeric:tabular-nums;white-space:nowrap}
.fp-link{border:0;background:none;padding:0;font-size:11px;font-weight:500;color:#303030}
.fp-star{color:#e06c00;display:inline-flex}

.fp-pill{display:inline-flex;align-items:center;gap:5px;height:17px;padding:0 7px;border-radius:6px;font-size:10px;font-weight:500;line-height:1}
.fp-pill i{width:6px;height:6px;border-radius:50%;display:block;flex-shrink:0}
.fp-pill.active{background:#cdfee1;color:#0c5132}
.fp-pill.active i{background:#29845a}
.fp-pill.limited{background:#f1f1f1;color:#4a4a4a}
.fp-pill.limited i{border:1.2px solid #616161}
.fp-pill.draft{background:#e3e3e3;color:#303030}
.fp-pill.draft i{background:#616161}

.fp-footer{display:flex;align-items:center;justify-content:space-between;height:43px;padding:0 20px 0 12px;border-top:1px solid #ebebeb;font-size:11px;color:#4a4a4a}
.fp-pager{display:flex;gap:16px;color:#a8a8a8}
.fp-pager button{border:0;background:none;padding:0;color:inherit;display:flex}

.fp-state{padding:28px;text-align:center;border-top:1px solid #ebebeb;font-size:12px;color:#616161}

/* promo card */
.fp-promo{margin-top:16px;padding:15px 16px 15px 14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px}
.fp-promo-left{display:flex;align-items:flex-start;gap:12px;align-self:flex-start}
.fp-promo-tile{width:32px;height:32px;border-radius:8px;background:#dce9fb;color:#2c6ecb;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:-2px}
.fp-promo-title{font-size:13px;line-height:18px;font-weight:600;color:#1a1a1a;margin:0}
.fp-promo-desc{font-size:12px;line-height:15px;color:#616161;margin:3px 0 0;max-width:232px}
.fp-promo-actions{display:flex;gap:7px}
`;

// ==================================================
// ICONS (inline SVG, no external icon package needed)
// ==================================================
const Svg = ({ size = 14, sw = 1.6, children, ...rest }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...rest}
    >
        {children}
    </svg>
);

const DownloadIcon = () => (
    <Svg size={13} sw={1.7}>
        <path d="M10 3v9m0 0L6.5 8.5M10 12l3.5-3.5M4 14v2a1 1 0 001 1h10a1 1 0 001-1v-2" />
    </Svg>
);
const PlusIcon = () => (
    <Svg size={12} sw={2}>
        <path d="M10 4v12M4 10h12" />
    </Svg>
);
const SearchGlyph = () => (
    <Svg size={13} sw={1.7}>
        <circle cx="9" cy="9" r="5.5" />
        <path d="M13.5 13.5L17 17" />
    </Svg>
);
const SortGlyph = () => (
    <Svg size={13} sw={1.7}>
        <path d="M7 16V4m0 0L4 7m3-3l3 3M13 4v12m0 0l-3-3m3 3l3-3" />
    </Svg>
);
const ChevronLeft = () => (
    <Svg size={14} sw={1.8}>
        <path d="M12 5l-5 5 5 5" />
    </Svg>
);
const ChevronRight = () => (
    <Svg size={14} sw={1.8}>
        <path d="M8 5l5 5-5 5" />
    </Svg>
);
const ArrowUp = () => (
    <Svg size={9} sw={2.4}>
        <path d="M10 16V4m0 0L5 9m5-5l5 5" />
    </Svg>
);
const ClipboardIcon = () => (
    <Svg size={16}>
        <rect x="4" y="4.5" width="12" height="13" rx="2" />
        <path d="M7.5 4.5V4a1 1 0 011-1h3a1 1 0 011 1v.5" />
        <path d="M7.5 11l2 2 3.5-4" />
    </Svg>
);
const EyeIcon = () => (
    <Svg size={16}>
        <path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z" />
        <circle cx="10" cy="10" r="2.3" />
    </Svg>
);
const CheckCircleIcon = () => (
    <Svg size={16}>
        <circle cx="10" cy="10" r="7.5" />
        <path d="M6.8 10.2l2.2 2.2 4.2-4.6" />
    </Svg>
);
const HelpIcon = () => (
    <Svg size={16}>
        <circle cx="10" cy="10" r="7.5" />
        <path d="M8 8a2 2 0 113 1.7c-.7.4-1 .9-1 1.6" />
        <circle cx="10" cy="14" r=".6" fill="currentColor" />
    </Svg>
);
const InfoIcon = () => (
    <Svg size={12} sw={1.8} style={{ color: "#e06c00" }}>
        <circle cx="10" cy="10" r="7.5" />
        <path d="M10 9v4.5" />
        <circle cx="10" cy="6.6" r=".7" fill="currentColor" />
    </Svg>
);
const StarIcon = ({ size = 11 }) => (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M10 1.8l2.5 5.3 5.7.8-4.1 4 1 5.7L10 14.9l-5.1 2.7 1-5.7-4.1-4 5.7-.8z" />
    </svg>
);
const PaperclipIcon = () => (
    <Svg size={12} sw={1.8} style={{ color: "#2c6ecb" }}>
        <path d="M16 9.5l-5.8 5.8a3.5 3.5 0 01-5-5L11 4a2.3 2.3 0 013.3 3.3L8.5 13a1.2 1.2 0 01-1.7-1.7L12 6" />
    </Svg>
);

const STAT_ICONS = {
    clipboard: ClipboardIcon,
    eye: EyeIcon,
    check: CheckCircleIcon,
};

// ==================================================
// HELPERS
// ==================================================
const STATUS_MAP = {
    published: { label: "Active", cls: "active" },
    limited: { label: "Limited", cls: "limited" },
    draft: { label: "Draft", cls: "draft" },
};

const pad = (n) => String(n).padStart(2, "0");

// Returns "YYYY-MM-DD HH:mm:ss"
function formatDate(value) {
    if (!value) return "—";
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) {
        return value;
    }
    const d = new Date(value);
    if (isNaN(d.getTime())) return "—";
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
        d.getHours()
    )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function StatCard({ stat }) {
    const Icon = STAT_ICONS[stat.icon];
    return (
        <div className="fp-card fp-stat">
            <div>
                <div className="fp-stat-label">{stat.label}</div>
                <div className="fp-stat-row">
                    <span className="fp-stat-value">{stat.value}</span>
                    <span className="fp-stat-trend">
                        {stat.arrow && <ArrowUp />}
                        {stat.trend}
                    </span>
                </div>
            </div>
            <div
                className="fp-stat-tile"
                style={{ background: stat.tile, color: stat.iconColor }}
            >
                <Icon />
            </div>
        </div>
    );
}

// ==================================================
// PAGE
// ==================================================
export default function FormsPage() {
    // --------------------------------------------------
    // 1. Hooks and state
    // --------------------------------------------------
    const navigate = useNavigate();
    const formsFetcher = useFetcher();
    const [searchParams, setSearchParams] = useSearchParams();

    // Create form modal
    const [active, setActive] = useState(false);

    // Saved form editor modal
    const [activeFormId, setActiveFormId] = useState(searchParams.get("formId"));

    // Tabs / search / sort / selection
    const [activeTab, setActiveTab] = useState(0);
    const [searchValue, setSearchValue] = useState("");
    const [sortDesc, setSortDesc] = useState(true);
    const [selectedIds, setSelectedIds] = useState([]);

    // --------------------------------------------------
    // 2. Fetch forms data
    // --------------------------------------------------
    const forms = formsFetcher.data?.forms ?? [];
    // loading until the first response arrives (data is undefined before that)
    const loading = formsFetcher.state !== "idle" || formsFetcher.data === undefined;
    const loadError = formsFetcher.data?.success === false;

    useEffect(() => {
        formsFetcher.load("/app/api/forms");
    }, []);

    // --------------------------------------------------
    // 3. Handle editor messages
    // --------------------------------------------------
    useEffect(() => {
        const channel = new BroadcastChannel("form-editor");

        channel.onmessage = (event) => {
            if (event.data?.type === "SAVE_SUCCESS") {
                console.log("Form updated successfully:", event.data.form);
                setActiveFormId(null);
                formsFetcher.load("/app/api/forms");
            }

            if (event.data?.type === "SAVE_ERROR") {
                console.error("Form save failed:", event.data.error);
            }
        };

        return () => {
            channel.close();
        };
    }, []);

    // --------------------------------------------------
    // 4. Tabs + filtering + sorting
    // --------------------------------------------------
    const tabs = ["All", "Active", "Draft"];

    const filteredForms = useMemo(() => {
        const search = searchValue.trim().toLowerCase();

        const list = forms.filter((form) => {
            const matchesTab =
                activeTab === 0 ||
                (activeTab === 1 && form.status === "published") ||
                (activeTab === 2 && form.status === "draft");

            const matchesSearch =
                !search ||
                form.title?.toLowerCase().includes(search) ||
                form.id?.toLowerCase().includes(search);

            return matchesTab && matchesSearch;
        });

        return list.sort((a, b) => {
            const da = formatDate(a.createdAt);
            const db = formatDate(b.createdAt);
            return sortDesc ? db.localeCompare(da) : da.localeCompare(db);
        });
    }, [forms, activeTab, searchValue, sortDesc]);

    // --------------------------------------------------
    // 5. Selection
    // --------------------------------------------------
    const allSelected =
        filteredForms.length > 0 &&
        filteredForms.every((f) => selectedIds.includes(f.id));

    const toggleAll = () =>
        setSelectedIds(allSelected ? [] : filteredForms.map((f) => f.id));

    const toggleOne = (id) =>
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );

    // --------------------------------------------------
    // 6. Handlers
    // --------------------------------------------------
    const handleOpen = () => setActive(true);
    const handleClose = () => setActive(false);

    const handleEditForm = (formId) => {
        setActiveFormId(formId);
        setSearchParams((previous) => {
            const params = new URLSearchParams(previous);
            params.set("formId", formId);
            return params;
        });
    };

    const handleCloseEditor = () => {
        setActiveFormId(null);
        setSearchParams((previous) => {
            const params = new URLSearchParams(previous);
            params.delete("formId");
            return params;
        });
    };

    // TODO: hook these up to your real routes / actions
    const handleImport = () => console.log("Import forms clicked");
    const handleViewInsight = (formId) => console.log("View insight:", formId);
    const handleDocumentation = () => console.log("Documentation clicked");
    const handleExploreIntegrations = () => console.log("Explore App Integrations clicked");

    // --------------------------------------------------
    // 7. Render
    // --------------------------------------------------
    return (
        <div className="fp-root">
            <style>{css}</style>
            <div className="fp-container">

            {/* ---------------- Header ---------------- */}
            <div className="fp-header">
                <div className="fp-title-wrap">
                    <h1 className="fp-title">Forms</h1>
                    <span className="fp-count">{forms.length} total</span>
                </div>

                <div className="fp-actions">
                    <button className="fp-btn fp-btn-outline" onClick={handleImport}>
                        <DownloadIcon />
                        Import forms
                    </button>
                    <button className="fp-btn fp-btn-dark" onClick={handleOpen}>
                        <PlusIcon />
                        Create new form
                    </button>
                </div>
            </div>

            {/* ---------------- Stats ---------------- */}
            <div className="fp-stats">
                {STATS.map((stat) => (
                    <StatCard key={stat.id} stat={stat} />
                ))}
            </div>

            {/* ---------------- Forms table ---------------- */}
            <div className="fp-card fp-table-card">
                {/* Tabs + search + sort */}
                <div className="fp-toolbar">
                    <div className="fp-tabs" role="tablist">
                        {tabs.map((label, i) => (
                            <button
                                key={label}
                                role="tab"
                                aria-selected={activeTab === i}
                                className={`fp-tab${activeTab === i ? " is-active" : ""}`}
                                onClick={() => setActiveTab(i)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <div className="fp-tools">
                        <label className="fp-search">
                            <SearchGlyph />
                            <input
                                type="text"
                                placeholder="Search forms by title or ID..."
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                                autoComplete="off"
                            />
                        </label>
                        <button
                            className="fp-sort"
                            aria-label="Sort by date created"
                            onClick={() => setSortDesc((v) => !v)}
                        >
                            <SortGlyph />
                        </button>
                    </div>
                </div>

                {/* Table header */}
                <div className="fp-row fp-head">
                    <div className="fp-cell-check">
                        <input
                            type="checkbox"
                            className="fp-check"
                            aria-label="Select all forms"
                            checked={allSelected}
                            onChange={toggleAll}
                        />
                    </div>
                    <div>Id</div>
                    <div>Title</div>
                    <div>Status</div>
                    <div>Date created</div>
                    <div className="fp-cell-action">Action</div>
                </div>

                {/* States / rows */}
                {loading ? (
                    <div className="fp-state">
                        <Spinner size="small" />
                        <div style={{ marginTop: 6 }}>Loading forms...</div>
                    </div>
                ) : loadError ? (
                    <div className="fp-state" style={{ color: "#b5281c" }}>
                        {formsFetcher.data.message || "Unable to load forms."}
                    </div>
                ) : filteredForms.length === 0 ? (
                    <div className="fp-state">
                        <div style={{ fontWeight: 600, color: "#1a1a1a", fontSize: 13 }}>
                            No forms found
                        </div>
                        <div style={{ marginTop: 4 }}>
                            Try changing your search or selecting another tab.
                        </div>
                    </div>
                ) : (
                    filteredForms.map((form) => {
                        const status = STATUS_MAP[form.status] || STATUS_MAP.draft;
                        const isDraft = form.status === "draft";

                        return (
                            <div className="fp-row" key={form.id}>
                                <div className="fp-cell-check">
                                    <input
                                        type="checkbox"
                                        className="fp-check"
                                        aria-label={`Select ${form.title}`}
                                        checked={selectedIds.includes(form.id)}
                                        onChange={() => toggleOne(form.id)}
                                    />
                                </div>

                                <div className="fp-id" title={form.id}>
                                    {String(form.id).slice(-8).toUpperCase()}
                                </div>

                                <div className="fp-title-cell">
                                    <button
                                        className="fp-form-title"
                                        onClick={() => handleEditForm(form.id)}
                                    >
                                        {form.title}
                                    </button>
                                    {form.badge === "info" && <InfoIcon />}
                                    {form.badge === "star" && (
                                        <span className="fp-star">
                                            <StarIcon />
                                        </span>
                                    )}
                                    {form.badge === "attach" && <PaperclipIcon />}
                                    {form.version && (
                                        <span className="fp-version">{form.version}</span>
                                    )}
                                </div>

                                <div>
                                    <span className={`fp-pill ${status.cls}`}>
                                        <i />
                                        {status.label}
                                    </span>
                                </div>

                                <div className="fp-date">{formatDate(form.createdAt)}</div>

                                <div className="fp-cell-action">
                                    {isDraft ? (
                                        <button
                                            className="fp-link"
                                            onClick={() => handleEditForm(form.id)}
                                        >
                                            Edit draft
                                        </button>
                                    ) : (
                                        <>
                                            <button
                                                className="fp-link"
                                                onClick={() => handleViewInsight(form.id)}
                                            >
                                                View insight
                                            </button>
                                            <span className="fp-star">
                                                <StarIcon />
                                            </span>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}

                {/* Footer / pagination */}
                <div className="fp-footer">
                    <span>
                        {filteredForms.length > 0
                            ? `1-${filteredForms.length} of ${filteredForms.length} forms`
                            : "0 forms"}
                    </span>
                    <div className="fp-pager">
                        <button aria-label="Previous page" disabled>
                            <ChevronLeft />
                        </button>
                        <button aria-label="Next page" disabled>
                            <ChevronRight />
                        </button>
                    </div>
                </div>
            </div>

            {/* ---------------- Promo card ---------------- */}
            <div className="fp-card fp-promo">
                <div className="fp-promo-left">
                    <div className="fp-promo-tile">
                        <HelpIcon />
                    </div>
                    <div>
                        <h3 className="fp-promo-title">
                            Need custom form logic or Klaviyo integration?
                        </h3>
                        <p className="fp-promo-desc">
                            Connect your forms directly to Shopify Flow, Mailchimp, or Klaviyo
                            with multi-language liquid snippets.
                        </p>
                    </div>
                </div>

                <div className="fp-promo-actions">
                    <button className="fp-btn fp-btn-light" onClick={handleDocumentation}>
                        Documentation
                    </button>
                    <button className="fp-btn fp-btn-dark" onClick={handleExploreIntegrations}>
                        Explore App Integrations
                    </button>
                </div>
            </div>

            {/* ---------------- Create form modal ---------------- */}
            <PolarisModal
                open={active}
                onClose={handleClose}
                title="Create new form"
                size="medium"
            >
                <PolarisModal.Section>
                    <BlockStack gap="400">
                        <Text as="p" variant="bodyMd">
                            How do you want to create your form?
                        </Text>

                        {/* AI-powered form builder option */}
                        <Box
                            borderColor="border"
                            borderWidth="025"
                            borderRadius="300"
                            padding="400"
                        >
                            <InlineStack align="space-between">
                                <BlockStack gap="200">
                                    <Text as="h3" variant="headingSm">
                                        AI-powered form builder{" "}
                                        <Badge tone="info">Beta</Badge>
                                    </Text>

                                    <Text as="p" tone="subdued">
                                        Create a form with AI assistance.
                                    </Text>
                                </BlockStack>

                                <Image
                                    source="sync-form-test/public/images/ai-agent.6144c7639612f84b3865.svg"
                                    alt="AI-powered form builder"
                                    width={90}
                                />
                            </InlineStack>
                        </Box>

                        {/* Browse pre-built forms option */}
                        <div
                            onClick={() => navigate("/app/forms/formtemplate")}
                            style={{ cursor: "pointer" }}
                        >
                            <Box
                                borderColor="border"
                                borderWidth="025"
                                borderRadius="300"
                                padding="400"
                            >
                                <InlineStack align="space-between">
                                    <BlockStack gap="200">
                                        <Text as="h3" variant="headingSm">
                                            Browse pre-built forms
                                        </Text>

                                        <Text as="p" tone="subdued">
                                            Choose from a variety of pre-built forms to get started.
                                        </Text>
                                    </BlockStack>

                                    <Image
                                        source="sync-form-test/public/images/templatesform.d12ce8b2dadc1d212cf5.svg"
                                        alt="Pre-built form builder"
                                        width={90}
                                    />
                                </InlineStack>
                            </Box>
                        </div>
                    </BlockStack>
                </PolarisModal.Section>
            </PolarisModal>

            {/* ---------------- Edit saved form - full-screen modal ---------------- */}
            {activeFormId && (
                <Modal
                    id="saved-form-editor"
                    variant="max"
                    open={true}
                    src={`/app/form-editor?formId=${activeFormId}`}
                    onHide={handleCloseEditor}
                >
                    <TitleBar title="Edit form">
                        <button
                            variant="primary"
                            onClick={() => {
                                const channel = new BroadcastChannel("form-editor");
                                channel.postMessage({ type: "PUBLISH_FORM" });
                                channel.close();
                            }}
                        >
                            Publish
                        </button>
                    </TitleBar>
                </Modal>
            )}
            </div>
        </div>
    );
}