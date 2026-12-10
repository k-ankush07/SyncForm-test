// This file stores the the contents that is same and remain same for all the forms defaluts seyttings
import {
  FormsIcon,
  MagicIcon,
  PaintBrushFlatIcon,
  CheckCircleIcon,
  EmailIcon,
  AppsIcon,
  SettingsIcon,
  LanguageTranslateIcon,
} from "@shopify/polaris-icons";

// Sidebar menu options
export const sidebarOptions = [
  { label: "Elements", icon: FormsIcon },
  { label: "Edit with AI", icon: MagicIcon },
  { label: "Appearance", icon: PaintBrushFlatIcon },
  { label: "After submit", icon: CheckCircleIcon },
  { label: "Mail", icon: EmailIcon },
  { label: "Integration", icon: AppsIcon },
  { label: "Settings", icon: SettingsIcon },
  { label: "Translation", icon: LanguageTranslateIcon },
];

// Default header  (used when the template has no header).
export const defaultHeader = {
  id: 100,
  type: "form_header",
  label: "form_header",
  title: "Contact us",
  description: "Leave your message and we'll get back to you shortly.",
  showHeader: true,
  headingTag: "h2",
  alignment: "center",
  visible: true,
};

// Default footer (used when the template has no footer).
export const defaultFooter = {
  id: 104,
  type: "form_footer",
  label: "form_footer",
  text: "",
  content: "",
  bottomDescription: "",
  showPreviousButton: false,
  showNextButton: false,
  previousText: "Previous",
  nextText: "Next",
  submitText: "Send message",
  showResetButton: false,
  resetButtonText: "Reset",
  showDescriptionAtBottom: true,
  fullWidthButton: true,
  // buttonBackgroundColor: "#2E4E49",
  // buttonTextColor: "#ffffff",
  buttonAlignment: "left",
  visible: true,
};

// Returns a fresh page object every time
//Default page used when no template is selected. has no page defined in templates
// // A function is used so every call returns a fresh object.
export const getDefaultPage = () => ({
  id: 1,
  label: "Page 1",
  open: true,
  rows: [
    {
      id: 101,
      fields: ["First Name", "Last Name"],
      elements: [],
    },
    {
      id: 102,
      fields: ["Email", "Phone"],
      elements: [],
    },
  ],
  rootElements: [],
  submitButton: {
    label: "Submit",
    enabled: true,
  },
});

// ==================================================
// DEFAULT FORM SETTINGS
// ==================================================

export const defaultFormAppearance = {
  theme: "classic",

  formLayout: "inline",
  cardStyle: false,
  formWidth: 600,
  fieldStyle: "material-filled",
  textSize: "medium",
  fontFamily: "Arial",
  formImage: null,
  imagePosition: "none",
  imageWidth: 40,
  backgroundImage: null,
  backgroundPosition: "middle",
  //color settings
  colorScheme: "default",
  customColorSchemes: {},
  //floating options
};

// After submit
export const defaultAfterSubmit = {
   action: "clear_form",
  redirectUrl: "",
  discount: "",
  title: "Thanks for getting in touch!",
    message: `
    <p>
      We appreciate you contacting us.
      One of our colleagues will get back in touch with you soon.
    </p>
    <p>Have a great day!</p>
  `,

  tags: {
    enabled: false,
    //fix tage 
    fixedTags: {
         enabled: false,
         values: "",
       },
   //ans tags 
       answerTags: {
         enabled: false,
         fields: [],
       },
},
}
