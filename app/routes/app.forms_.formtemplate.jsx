import { BlockStack, Box, Button, Card, Divider, Grid, InlineStack, Page, Tabs, Text, Icon, Tooltip } from '@shopify/polaris'

import React, { useEffect, useState } from "react";
import { Modal, TitleBar } from "@shopify/app-bridge-react";

import {
  FormsIcon,
  PaintBrushFlatIcon,
  CheckCircleIcon,
  EmailIcon,
  AppsIcon,
  SettingsIcon,
  MagicIcon,
  ChevronLeftIcon, ChevronRightIcon, ViewIcon,
  LanguageTranslateIcon,
  MenuIcon,
  AlertTriangleIcon,
  ArrowLeftIcon
} from "@shopify/polaris-icons";
import { useNavigate } from 'react-router';
import { templates } from '../utils/templates.js'


function Formtemplate() {
  const [selectedCategory, setSelectedCategory] = useState(0);

  //tabs
  const tabs = [
    {
      id: "all",
      content: "All",
    },
    {
      id: "contact",
      content: "Contact",
    },
    {
      id: "register",
      content: "Register",
    },
    {
      id: "popup",
      content: "Popup",
    }
  ];

  // function to filter the categoroies
  const filteredTemplates =
    selectedCategory === 0
      ? templates
      : templates.filter(
        (template) =>
          template.category === tabs[selectedCategory].id
      );
  // use to show the full width modal 
  const [activeTemplate, setActiveTemplate] = useState(null);
  const navigate = useNavigate();

  // this willhandlesave logics 

    useEffect(() => {
    const handleEditorMessage = (event) => {
      const modal = document.getElementById("form-template-editor");

      // Verify that the message comes from our editor modal.
      if (event.origin !== window.location.origin) return;
      if (event.source !== modal?.contentWindow) return;

      if (event.data?.type === "SAVE_SUCCESS") {
        console.log("Form saved successfully:", event.data.form);

        setActiveTemplate(null);
      }

      if (event.data?.type === "SAVE_ERROR") {
        console.error("Form save failed:", event.data.error);

        // Keep the modal open so the user can retry.
      }
    };

    window.addEventListener("message", handleEditorMessage);

    return () => {
      window.removeEventListener("message", handleEditorMessage);
    };
  }, []);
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
          {/* //tabs */}
          <Tabs tabs={tabs}
            selected={selectedCategory}
            onSelect={(selectedTabIndex) =>
              setSelectedCategory(selectedTabIndex)
            } />
        </BlockStack>

        <Grid>
          {filteredTemplates.map((filterproduct) => (
            <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 4, lg: 4, xl: 4 }} key={filterproduct.id}>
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
                          <Text as="p">{filterproduct.description}</Text>
                        </InlineStack>
                      </BlockStack>

                      <InlineStack gap="200" blockAlign="center" wrap={false}>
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
                          <Button fullWidth onClick={() => setActiveTemplate(filterproduct)}>Select</Button>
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
      {/* //modal */}
      {activeTemplate && (
        <Modal
          id="form-template-editor"
          variant="max"
          open={true}
          //use the extrnal url /app/form-editor?templateId
          src={`/app/form-editor?templateId=${activeTemplate.id}&title=${encodeURIComponent(activeTemplate.title)}`}
          onHide={() => setActiveTemplate(null)}
        >
          <TitleBar title="Unsaved changes">
            <button
              onClick={() => {
                setActiveTemplate(null);
                setSelectedOption("Elements");
                setCollapse(false);
              }}
            >
              Discard
            </button>

            {/* <button
              variant="primary"
              onClick={() => {
                // Add your save logic here
                setActiveTemplate(null);
              }}
            >
              Save
            </button> */}
            <button
              variant="primary"
              onClick={() => {
                const modal = document.getElementById("form-template-editor");

                if (!modal?.contentWindow) {
                  console.error("Form editor modal is not available");
                  return;
                }

                modal.contentWindow.postMessage(
                  { type: "SAVE_FORM" },
                  window.location.origin
                );
              }}
            >
              Save
            </button>
          </TitleBar>
        </Modal>
      )}

    </>
  )
}

export default Formtemplate