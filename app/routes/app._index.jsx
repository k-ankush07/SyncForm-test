
import React, { useState } from "react";

import {
    Page,
    InlineStack,
    Text,
    Button,
    Select,
    Box,
    Card,
    BlockStack,
    Grid,
    Icon,
    Badge,
    ProgressBar,
    Divider,
    Tabs,
} from "@shopify/polaris";

import {
    ViewIcon,
    EmailIcon,
    ChartLineIcon,
} from "@shopify/polaris-icons";

import Gridcards from "../routes/components/Gridcards";

import "../styles/dashboard.css";

export default function Dashboard() {
    const [dateRange, setDateRange] = useState("7");
    const [selected, setSelected] = useState(0);

    const [checked, setChecked] = useState({
        appembeed: true,
        layout: false,
    });

    // DATE RANGE OPTIONS
    const dateOptions = [
        { label: "Last 7 days", value: "7" },
        { label: "Last 30 days", value: "30" },
        { label: "Last 90 days", value: "90" },
    ];

    // STATISTICS CARDS
    const cards = [
        {
            id: "impressions",
            title: "Total impressions",
            value: "14,820",
            icon: ViewIcon,
        },
        {
            id: "submissions",
            title: "Total submissions",
            value: "428",
            icon: EmailIcon,
        },
        {
            id: "registration",
            title: "Total registration",
            value: "6",
            icon: ChartLineIcon,
        },
    ];

    // FORM DATA
    const forms = [
        {
            id: 1,
            title: "Contact Form",
            submissions: "284",
            impressions: "9,420",
            change: "+18 this week",
            conversion: "3.01% conv",
            chartTitle: "7-day submission velocity",
            chartValue: "Daily peak: 52",
            edited: "Edited 2h ago",
            color: "#008f75",
        },
        {
            id: 2,
            title: "Registration form",
            submissions: "144",
            impressions: "5,400",
            change: "+9 this week",
            conversion: "2.66% conv",
            chartTitle: "Approval backlog",
            chartValue: "6 awaiting review",
            edited: "Edited yesterday",
            color: "#3478f6",
        },
    ];

    // TABS
    const tabs = [
        {
            id: "all",
            content: "All (2)",
            panelID: "all-forms-panel",
        },
        {
            id: "published",
            content: "Published (2)",
            panelID: "published-forms-panel",
        },
        {
            id: "drafts",
            content: "Drafts (0)",
            panelID: "draft-forms-panel",
        },
    ];

    // SETUP GUIDE PROGRESS
    const completedCount = Object.values(checked).filter(Boolean).length;
    const progress = (completedCount / 2) * 100;

    // SETUP TASK HANDLER
    const handleSetupToggle = (key) => {
        setChecked((previous) => ({
            ...previous,
            [key]: !previous[key],
        }));
    };

    // CREATE FORM
    const handleCreateForm = () => {
        console.log("Create form clicked");
    };

    // FORM ENTRIES
    const handleEntries = (form) => {
        console.log("Form entries:", form.title);
    };

    return (
        <Page fullWidth>
            <div className="dashboard-container">

                <BlockStack gap="500">

                    {/* =====================================
                        DASHBOARD HEADER
                    ===================================== */}

                    <div className="dashboard-header">
                        <InlineStack
                            align="space-between"
                            blockAlign="center"
                            gap="300"
                            wrap
                        >
                            <Text
                                as="h1"
                                variant="headingMd"
                                tone="subdued"
                            >
                                DASHBOARD
                            </Text>

                            <div className="dashboard-header-actions">
                                <Select
                                    label="Date range"
                                    labelHidden
                                    options={dateOptions}
                                    value={dateRange}
                                    onChange={setDateRange}
                                />

                                <Button>
                                    <InlineStack
                                        gap="100"
                                        blockAlign="center"
                                        wrap={false}
                                    >
                                        <span className="dashboard-live-dot" />
                                        All forms (2 live)
                                    </InlineStack>
                                </Button>

                                <Button
                                    variant="primary"
                                    onClick={handleCreateForm}
                                >
                                    + Create form
                                </Button>
                            </div>
                        </InlineStack>
                    </div>

                    {/* =====================================
                        STATISTICS CARDS
                    ===================================== */}

                    <div className="dashboard-stats">
                        <Grid>
                            {cards.map((card) => (
                                <Grid.Cell
                                    key={card.id}
                                    columnSpan={{
                                        xs: 6,
                                        sm: 4,
                                        md: 4,
                                        lg: 4,
                                        xl: 4,
                                    }}
                                >
                                    <Gridcards
                                        id={card.id}
                                        title={card.title}
                                        value={card.value}
                                        icon={card.icon}
                                    />
                                </Grid.Cell>
                            ))}
                        </Grid>
                    </div>

                    {/* =====================================
                        SETUP GUIDE
                    ===================================== */}

                    <Card>
                        <BlockStack gap="300">

                            <div className="dashboard-setup-header">
                                <BlockStack gap="100">
                                    <InlineStack
                                        gap="200"
                                        blockAlign="center"
                                        wrap
                                    >
                                        <Text
                                            as="h2"
                                            variant="headingMd"
                                        >
                                            Setup guide
                                        </Text>

                                        <Badge tone="secondary">
                                            Step 3 of 4
                                        </Badge>
                                    </InlineStack>

                                    <Text
                                        as="p"
                                        variant="bodySm"
                                        tone="subdued"
                                    >
                                        Follow these essential steps to optimize
                                        form embeds and capture high intent buyers.
                                    </Text>
                                </BlockStack>

                                <div className="dashboard-setup-progress">
                                    <BlockStack gap="200">
                                        <Text
                                            as="p"
                                            variant="bodySm"
                                            alignment="end"
                                        >
                                            {completedCount} of 2 tasks complete
                                            ({progress}%)
                                        </Text>

                                        <div className="black-progress">
                                            <ProgressBar
                                                progress={progress}
                                                size="small"
                                            />
                                        </div>
                                    </BlockStack>
                                </div>
                            </div>

                            <Divider />

                            {/* SETUP TASKS */}

                            <BlockStack gap="300">

                                <button
                                    type="button"
                                    className="dashboard-setup-task"
                                    onClick={() =>
                                        handleSetupToggle("appembeed")
                                    }
                                    aria-pressed={checked.appembeed}
                                >
                                    <span
                                        className={`dashboard-radio ${
                                            checked.appembeed ? "is-checked" : ""
                                        }`}
                                    >
                                        {checked.appembeed && (
                                            <span className="dashboard-radio-dot" />
                                        )}
                                    </span>

                                    <Text as="span" variant="bodyMd">
                                        Turn on app embed in Shopify theme
                                    </Text>
                                </button>

                                <Divider />

                                <button
                                    type="button"
                                    className="dashboard-setup-task"
                                    onClick={() =>
                                        handleSetupToggle("layout")
                                    }
                                    aria-pressed={checked.layout}
                                >
                                    <span
                                        className={`dashboard-radio ${
                                            checked.layout ? "is-checked" : ""
                                        }`}
                                    >
                                        {checked.layout && (
                                            <span className="dashboard-radio-dot" />
                                        )}
                                    </span>

                                    <Text as="span" variant="bodyMd">
                                        Turn on app embed in Shopify theme
                                    </Text>
                                </button>

                            </BlockStack>

                        </BlockStack>
                    </Card>

                    {/* =====================================
                        YOUR FORMS + SUPPORT SECTION
                    ===================================== */}

                    <div className="dashboard-bottom-grid">

                        {/* LEFT: YOUR FORMS */}

                        <div className="dashboard-forms-section">

                            <div className="dashboard-section-header">

                                <BlockStack gap="100">
                                    <InlineStack
                                        gap="200"
                                        blockAlign="center"
                                        wrap
                                    >
                                        <Text
                                            as="h2"
                                            variant="headingMd"
                                        >
                                            Your Forms
                                        </Text>

                                        <Badge tone="success">
                                            2 active
                                        </Badge>
                                    </InlineStack>

                                    <Text
                                        as="p"
                                        variant="bodySm"
                                        tone="subdued"
                                    >
                                        Manage live storefront forms and monitor
                                        conversion metrics.
                                    </Text>
                                </BlockStack>

                                <div className="dashboard-tabs">
                                    <Tabs
                                        tabs={tabs}
                                        selected={selected}
                                        onSelect={setSelected}
                                    />
                                </div>

                            </div>

                            {/* FORM CARDS */}

                            <Box paddingBlockStart="400">

                                <Grid>
                                    {forms.map((form) => (
                                        <Grid.Cell
                                            key={form.id}
                                            columnSpan={{
                                                xs: 6,
                                                sm: 6,
                                                md: 6,
                                                lg: 6,
                                                xl: 6,
                                            }}
                                        >
                                            <Card>
                                                <BlockStack gap="300">

                                                    {/* FORM TITLE */}

                                                    <InlineStack
                                                        gap="200"
                                                        blockAlign="center"
                                                        wrap={false}
                                                    >
                                                        <span className="dashboard-form-live-dot" />

                                                        <Text
                                                            as="h3"
                                                            variant="headingSm"
                                                        >
                                                            {form.title}
                                                        </Text>
                                                    </InlineStack>

                                                    {/* METRICS */}

                                                    <div className="dashboard-form-metrics">

                                                        <BlockStack gap="100">
                                                            <Text
                                                                as="p"
                                                                variant="bodySm"
                                                                tone="subdued"
                                                            >
                                                                Submissions
                                                            </Text>

                                                            <Text
                                                                as="p"
                                                                variant="headingMd"
                                                            >
                                                                {form.submissions}
                                                            </Text>

                                                            <Text
                                                                as="p"
                                                                variant="bodySm"
                                                                tone="success"
                                                            >
                                                                ↗ {form.change}
                                                            </Text>
                                                        </BlockStack>

                                                        <BlockStack gap="100">
                                                            <Text
                                                                as="p"
                                                                variant="bodySm"
                                                                tone="subdued"
                                                            >
                                                                Impressions
                                                            </Text>

                                                            <Text
                                                                as="p"
                                                                variant="headingMd"
                                                            >
                                                                {form.impressions}
                                                            </Text>

                                                            <Text
                                                                as="p"
                                                                variant="bodySm"
                                                                tone="subdued"
                                                            >
                                                                {form.conversion}
                                                            </Text>
                                                        </BlockStack>

                                                    </div>

                                                    {/* MINI CHART */}

                                                    <div className="dashboard-chart">

                                                        <InlineStack
                                                            align="space-between"
                                                            gap="200"
                                                            blockAlign="center"
                                                            wrap
                                                        >
                                                            <Text
                                                                as="p"
                                                                variant="bodySm"
                                                                tone="subdued"
                                                            >
                                                                {form.chartTitle}
                                                            </Text>

                                                            <Text
                                                                as="p"
                                                                variant="bodySm"
                                                                fontWeight="semibold"
                                                            >
                                                                {form.chartValue}
                                                            </Text>
                                                        </InlineStack>

                                                        <svg
                                                            viewBox="0 0 250 45"
                                                            width="100%"
                                                            height="45"
                                                            preserveAspectRatio="none"
                                                            aria-hidden="true"
                                                        >
                                                            <path
                                                                d={
                                                                    form.id === 1
                                                                        ? "M0 38 Q35 35 60 29 T120 27 T180 18 T250 12 L250 45 L0 45 Z"
                                                                        : "M0 32 Q40 40 70 30 T140 20 T210 24 T250 12 L250 45 L0 45 Z"
                                                                }
                                                                fill={form.color}
                                                                opacity="0.1"
                                                            />

                                                            <path
                                                                d={
                                                                    form.id === 1
                                                                        ? "M0 38 Q35 35 60 29 T120 27 T180 18 T250 12"
                                                                        : "M0 32 Q40 40 70 30 T140 20 T210 24 T250 12"
                                                                }
                                                                fill="none"
                                                                stroke={form.color}
                                                                strokeWidth="1.8"
                                                            />
                                                        </svg>

                                                    </div>

                                                    <Divider />

                                                    {/* CARD FOOTER */}

                                                    <InlineStack
                                                        align="space-between"
                                                        blockAlign="center"
                                                        gap="200"
                                                        wrap
                                                    >
                                                        <Text
                                                            as="p"
                                                            variant="bodySm"
                                                            tone="subdued"
                                                        >
                                                            {form.edited}
                                                        </Text>

                                                        <Button
                                                            size="slim"
                                                            onClick={() =>
                                                                handleEntries(form)
                                                            }
                                                        >
                                                            ▣ Entries
                                                        </Button>
                                                    </InlineStack>

                                                </BlockStack>
                                            </Card>
                                        </Grid.Cell>
                                    ))}
                                </Grid>

                            </Box>

                        </div>

                        {/* RIGHT: SUPPORT CARD */}

                        <div className="dashboard-support-section">

                            <Card>
                                <BlockStack gap="300">

                                    <Text
                                        as="h2"
                                        variant="headingSm"
                                    >
                                        Need a hand with your form?
                                    </Text>

                                    <Text
                                        as="p"
                                        variant="bodySm"
                                        tone="subdued"
                                    >
                                        Emma & David online • avg ~2 min reply
                                    </Text>

                                    <Box
                                        background="bg-surface-secondary"
                                        padding="300"
                                        borderRadius="200"
                                    >
                                        <Text
                                            as="p"
                                            variant="bodySm"
                                        >
                                            <Text
                                                as="span"
                                                fontWeight="semibold"
                                            >
                                                Free Concierge Setup:
                                            </Text>{" "}
                                            We will write bespoke CSS to match
                                            your Shopify store theme fonts,
                                            radius, and button hierarchy free
                                            of charge.
                                        </Text>
                                    </Box>

                                    <BlockStack gap="200">
                                        <Button
                                            variant="primary"
                                            fullWidth
                                        >
                                            Chat with an expert
                                        </Button>

                                        <Button fullWidth>
                                            Explore documentation
                                        </Button>
                                    </BlockStack>

                                </BlockStack>
                            </Card>

                        </div>

                    </div>

                </BlockStack>

            </div>
        </Page>
    );
}
