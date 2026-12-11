
import {
  BlockStack,
  Box,
  Button,
  Card,
  Divider,
  Grid,
  InlineStack,
  Page,
  Tabs,
  Text,
  Spinner,
} from "@shopify/polaris";

import React, { useEffect, useState } from "react";
import { Modal, TitleBar } from "@shopify/app-bridge-react";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ViewIcon,
  ArrowLeftIcon,
} from "@shopify/polaris-icons";

import { useNavigate, useSearchParams } from "react-router";
import { templates } from "../utils/templates.js";

function Formtemplate() {
  const [selectedCategory, setSelectedCategory] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTemplateId = searchParams.get("template");

  const activeTemplate = templates.find(
    (template) => String(template.id) === activeTemplateId
  );
  const [isSaving, setIsSaving] = useState(false);

  const navigate = useNavigate();

  // --------------------------------------------------
  // 1. Tabs configuration
  // --------------------------------------------------

  const tabs = [
    { id: "all", content: "All" },
    { id: "contact", content: "Contact" },
    { id: "register", content: "Register" },
    { id: "popup", content: "Popup" },
  ];

  // --------------------------------------------------
  // 2. Filter templates
  // --------------------------------------------------

  const filteredTemplates =
    selectedCategory === 0
      ? templates
      : templates.filter(
        (template) =>
          template.category === tabs[selectedCategory].id
      );

  // --------------------------------------------------
  // 3. Modal handlers
  // --------------------------------------------------

  const handleSelectTemplate = (template) => {
    setIsSaving(false);
    // setActiveTemplate(template);

    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);

      params.set("template", template.id);

      return params;
    });
  };

  const handleCloseEditor = () => {
    setIsSaving(false);

    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);

      params.delete("template");

      return params;
    });
  };

  // Send save request to child editor.
  const handleSaveForm = () => {
    if (isSaving) return;

    setIsSaving(true);

    const channel = new BroadcastChannel("form-editor");

    channel.postMessage({ type: "SAVE_FORM" });
    channel.close();
  };

  // --------------------------------------------------
  // 4. Receive messages from FormEditor
  // --------------------------------------------------

  useEffect(() => {
    const channel = new BroadcastChannel("form-editor");

    channel.onmessage = (event) => {
      if (event.data?.type === "SAVE_SUCCESS") {
        console.log("PARENT: Form saved successfully");

        setIsSaving(false);
        navigate("/app/forms");
      }

      if (event.data?.type === "SAVE_ERROR") {
        console.error("PARENT: Save failed:", event.data.error);
        setIsSaving(false);
      }
    };

    return () => channel.close();
  }, [navigate]);

  // --------------------------------------------------
  // 5. Render UI
  // --------------------------------------------------

  return (
    <>
      <Page>
        <Box paddingBlockEnd={400}>
          <InlineStack gap="200" blockAlign="center">
            <Button
              icon={ArrowLeftIcon}
              variant="plain"
              onClick={() => navigate("/app/forms")}
              accessibilityLabel="Go back to Forms"
            />

            <Text as="h1" variant="headingLg">
              Forms Templates
            </Text>
          </InlineStack>
        </Box>

        <BlockStack>
          <Tabs
            tabs={tabs}
            selected={selectedCategory}
            onSelect={setSelectedCategory}
          />
        </BlockStack>

        <Grid>
          {filteredTemplates.map((filterproduct) => (
            <Grid.Cell
              columnSpan={{
                xs: 6,
                sm: 6,
                md: 4,
                lg: 4,
                xl: 4,
              }}
              key={filterproduct.id}
            >
              <Card padding="0">
                <BlockStack gap="0">
                  {/* Form preview image */}
                  <Box padding="300">
                    <img
                      src={filterproduct.image}
                      alt={filterproduct.title}
                      style={{
                        width: "100%",
                        height: "260px",
                        objectFit: "contain",
                      }}
                    />
                  </Box>

                  <Divider />

                  {/* Template information and actions */}
                  <Box padding="300">
                    <BlockStack gap="200">
                      <BlockStack gap="100">
                        <InlineStack gap="200" blockAlign="center">
                          <Text as="p" variant="bodyMd">
                            ♧
                          </Text>
                          <Text as="p">{filterproduct.title}</Text>
                        </InlineStack>

                        <InlineStack gap="200" blockAlign="center">
                          <Text as="p" variant="bodyMd">
                            ✉
                          </Text>
                          <Text as="p">
                            {filterproduct.description}
                          </Text>
                        </InlineStack>
                      </BlockStack>

                      <InlineStack
                        gap="200"
                        blockAlign="center"
                        wrap={false}
                      >
                        <Button
                          icon={ChevronLeftIcon}
                          disabled
                          accessibilityLabel="Previous preview"
                        />

                        <Button
                          icon={ChevronRightIcon}
                          disabled
                          accessibilityLabel="Next preview"
                        />

                        <Box width="100%">
                          <Button
                            fullWidth
                            onClick={() =>
                              handleSelectTemplate(filterproduct)
                            }
                          >
                            Select
                          </Button>
                        </Box>

                        <Button
                          icon={ViewIcon}
                          accessibilityLabel="Preview template"
                        />
                      </InlineStack>
                    </BlockStack>
                  </Box>
                </BlockStack>
              </Card>
            </Grid.Cell>
          ))}
        </Grid>
      </Page>

      {/* -------------------------------------------------- */}
      {/* Full-screen Form Editor Modal */}
      {/* -------------------------------------------------- */}

      {activeTemplate && (
        <Modal
          id="form-template-editor"
          variant="max"
          open={true}
          src={`/app/form-editor?templateId=${activeTemplate.id}&name=${encodeURIComponent(
            activeTemplate.name
          )}&title=${encodeURIComponent(activeTemplate.title)}`}
          onHide={handleCloseEditor}
        >
          <TitleBar title="Unsaved changes">
            <button
              disabled={isSaving}
              onClick={handleCloseEditor}
            >
              Discard
            </button>

            <button
              variant="primary"
              disabled={isSaving}
              onClick={handleSaveForm}
            >
              {isSaving ? "Saving..." : "Save"}
            </button>
          </TitleBar>
        </Modal>
      )}
    </>
  );
}

export default Formtemplate;
