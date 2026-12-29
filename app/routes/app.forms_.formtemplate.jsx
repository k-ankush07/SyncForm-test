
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

import React, { useEffect, useRef, useState } from "react";
import { Modal, TitleBar, useAppBridge } from "@shopify/app-bridge-react";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ViewIcon,
  ArrowLeftIcon,
} from "@shopify/polaris-icons";

import { useNavigate, useSearchParams } from "react-router";
import { templates } from "../utils/templates.js";
import DiscardChangesModal from "./components/DiscardModal/DiscardChangesModal.jsx";

function Formtemplate() {
  const shopify = useAppBridge();
  const [selectedCategory, setSelectedCategory] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTemplateId = searchParams.get("template");

  const activeTemplate = templates.find(
    (template) => String(template.id) === activeTemplateId
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState("idle");
  const saveTimeoutRef = useRef(null);

  const navigate = useNavigate();

  useEffect(() => {
    const saveButton = document.getElementById("save-btn");
    if (!saveButton) return;

    if (saveStatus === "saving") {
      saveButton.setAttribute("loading", "");
    } else {
      saveButton.removeAttribute("loading");
    }
  }, [saveStatus]);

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

  // Open discard confirmation
  const handleOpenDiscardConfirmation = () => {
    if (isSaving) return;

    shopify.modal.show("template-discard-confirmation");
  };

  // Continue editing
  const handleCancelDiscardConfirmation = () => {
    shopify.modal.hide("template-discard-confirmation");
  };

  // Confirm discard
  const handleConfirmDiscard = () => {
    shopify.modal.hide("template-discard-confirmation");

    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("form-editor");
      channel.postMessage({ type: "DISCARD_FORM" });
      channel.close();
    }

    handleCloseEditor();
  };

  // Send save request to child editor.
  const handleSaveForm = () => {
    if (isSaving) return;

    setIsSaving(true);
    setSaveStatus("saving");

    const saveBar = document.getElementById("form-editor-save-bar");
    if (saveBar) saveBar.show();

    const channel = new BroadcastChannel("form-editor");
    channel.postMessage({ type: "SAVE_FORM" });

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      setIsSaving(false);
      setSaveStatus("error");
      channel.close();
    }, 15000);

    setTimeout(() => channel.close(), 1000);
  };

  // --------------------------------------------------
  // 4. Receive messages from FormEditor
  // --------------------------------------------------

  useEffect(() => {
    const channel = new BroadcastChannel("form-editor");

    channel.onmessage = async (event) => {
      const { type, form, error } = event.data || {};

      if (type === "FORM_SAVE_SUCCESS") {
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        // Get the new UUID instead of MongoDB _id.
        const savedFormId = form?.formId || form?.id;

        if (!savedFormId) {
          console.error("Saved form UUID missing:", form);
          setIsSaving(false);
          setSaveStatus("error");
          return;
        }

        console.log("Saved form UUID:", savedFormId);

        try {
          setIsSaving(false);
          setSaveStatus("saved");

          const saveBar = document.getElementById(
            "form-editor-save-bar"
          );

          setTimeout(() => {
            if (saveBar) saveBar.hide();
            const targetUrl =
              `/app/forms?formId=${encodeURIComponent(savedFormId)}`;
            navigate(targetUrl, { replace: true });
          }, );

        } catch (error) {
          console.error("Navigation error:", error);
          setSaveStatus("error");
        }
      }
      
      if (type === "SAVE_ERROR") {
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        console.error("Save failed:", error);
        setIsSaving(false);
        setSaveStatus("error");
      }
    };

    return () => channel.close();
  }, [navigate]);

  useEffect(() => {
    if (!activeTemplate) return;

    const saveBar = document.getElementById("form-editor-save-bar");

    if (saveBar) {
      saveBar.show();
    }

    return () => {
      if (saveBar) {
        saveBar.hide();
      }
    };
  }, [activeTemplate]);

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
        <>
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
            </TitleBar>
            <ui-save-bar id="form-editor-save-bar">
              <button id="save-btn" variant="primary" onClick={handleSaveForm} disabled={isSaving}>
                {saveStatus === "saved" ? "Form saved" : "Save"}
              </button>
              <button onClick={handleOpenDiscardConfirmation} disabled={isSaving}>
                Discard
              </button>

            </ui-save-bar>
          </Modal>
          {/* New App Bridge confirmation modal */}
          <Modal id="template-discard-confirmation">
            <div style={{ padding: "12px 20px" }}>
              <DiscardChangesModal />
            </div>

            <TitleBar title="Discard all unsaved changes">
              <button onClick={handleCancelDiscardConfirmation}>
                Continue editing
              </button>

              <button
                variant="primary"
                tone="critical"
                onClick={handleConfirmDiscard}
              >
                Discard changes
              </button>
            </TitleBar>
          </Modal>
        </>
      )}
    </>
  );
}

export default Formtemplate;
