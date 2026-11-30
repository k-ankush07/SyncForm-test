
// =====================================================================
// elementValidation.js
//
// Central validation functions for customer-facing form fields.
//
// This file does not render UI.
// It only checks field values and returns validation errors.
// =====================================================================

import {
  isValidPhoneNumber,
  validatePhoneNumberLength,
} from "libphonenumber-js";

// =====================================================================
// 1. EMPTY VALUE CHECK
// =====================================================================

export function isEmptyValue(value) {
  if (value === null || value === undefined) {
    return true;
  }

  if (typeof value === "string") {
    return value.trim() === "";
  }

  if (Array.isArray(value)) {
    return value.length === 0;
  }

  return false;
}

// =====================================================================
// 2. VALIDATE ELEMENT
// =====================================================================

export function validateElement(element, value) {
  if (!element) return null;

  const type = String(element.type || "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");

  const label = element.label || "This field";

  // ---------------------------------------------------
  // CHOICE FIELD TYPES
  // ---------------------------------------------------

  const choiceTypes = [
    "checkbox",
    "checkboxes",
    "checkbox_group",
    "radio",
    "radio_button",
    "radio_group",
    "matrix",
    "feedback",
  ];

  const isChoiceField = choiceTypes.includes(type);

  // ---------------------------------------------------
  // 3. NORMALIZE ACTUAL VALUE
  // ---------------------------------------------------

  const actualValue =
    value && typeof value === "object" && !Array.isArray(value)
      ? type === "email"
        ? value.email
        : type === "password"
          ? value.password
          : type === "phone"
            ? value.number
            : type === "button" || isChoiceField
              ? value.value
              : value
      : value;

  // ---------------------------------------------------
  // 4. REQUIRED VALIDATION
  // ---------------------------------------------------

  if (element.required && isEmptyValue(actualValue)) {
    return element.requiredMessage || `${label} is required.`;
  }

  // Optional empty fields skip further validation.
  // Button and choice fields are exceptions because
  // they can have minimum selection requirements.

  if (
    type !== "button" &&
    !isChoiceField &&
    isEmptyValue(actualValue)
  ) {
    return null;
  }

  // ---------------------------------------------------
  // 5. EMAIL FORMAT VALIDATION
  // ---------------------------------------------------

  if (type === "email") {
    const email = String(actualValue).trim();

    if (element.limitCharacters) {
      const minCharacters = Number(element.minCharacters || 0);

      if (minCharacters > 0 && email.length < minCharacters) {
        return `Please enter at least ${minCharacters} characters.`;
      }
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      return "Please enter a valid email address.";
    }

    // CONFIRM EMAIL

    if (element.confirmEmail) {
      const confirmEmail =
        typeof value === "object"
          ? String(value.confirmEmail || "").trim()
          : "";

      if (!confirmEmail) {
        return "Please confirm your email address.";
      }

      if (email !== confirmEmail) {
        return "Email addresses do not match.";
      }
    }
  }

  // ---------------------------------------------------
  // 6. NAME VALIDATION
  // ---------------------------------------------------

  if (
    type === "name" ||
    type === "first_name" ||
    type === "last_name"
  ) {
    const name = String(actualValue).trim();

    if (
      element.nameValidation !== false &&
      element.numbersOnly !== true &&
      !/^[a-zA-Z\s'-]+$/.test(name)
    ) {
      return "Please enter a valid name.";
    }

    if (
      element.numbersOnly === true &&
      !/^[0-9]+$/.test(name)
    ) {
      return "Please enter numbers only.";
    }

    if (element.limitCharacters) {
      const minCharacters = Number(element.minCharacters || 0);

      if (minCharacters > 0 && name.length < minCharacters) {
        return `Please enter at least ${minCharacters} characters.`;
      }

      const maxCharacters = Number(element.maxCharacters || 0);

      if (maxCharacters > 0 && name.length > maxCharacters) {
        return `Please enter no more than ${maxCharacters} characters.`;
      }
    }
  }

  // ---------------------------------------------------
  // 7. PASSWORD VALIDATION
  // ---------------------------------------------------

  if (type === "password") {
    const password = String(actualValue);

    if (element.limitCharacters) {
      const minCharacters = Number(element.minCharacters || 0);

      if (minCharacters > 0 && password.length < minCharacters) {
        return `Password must be at least ${minCharacters} characters long.`;
      }

      const maxCharacters = Number(element.maxCharacters || 0);

      if (maxCharacters > 0 && password.length > maxCharacters) {
        return `Password must be no more than ${maxCharacters} characters long.`;
      }
    }

    // PASSWORD FORMAT VALIDATION

    const validationRule = element.passwordValidation || "none";

    if (validationRule !== "none") {
      let regex;

      try {
        regex =
          validationRule === "advancedValidateRule"
            ? element.advancedPasswordValidation
            : validationRule;

        if (regex) {
          const passwordPattern = new RegExp(regex);

          if (!passwordPattern.test(password)) {
            if (validationRule === "^.{6,}$") {
              return "Password must be at least 6 characters long.";
            }

            if (
              validationRule ===
              "^(?=.*[A-Za-z])(?=.*\\d)[A-Za-z\\d]{6,}$"
            ) {
              if (password.length < 6) {
                return "Password must be at least 6 characters long.";
              }

              if (!/[A-Za-z]/.test(password)) {
                return "Password must contain at least one letter.";
              }

              if (!/\d/.test(password)) {
                return "Password must contain at least one number.";
              }

              return "Password must contain only letters and numbers.";
            }

            if (
              validationRule ===
              "^(?=.*[A-Za-z])(?=.*\\d)(?=.*[@$!%*#?&])[A-Za-z\\d@$!%*#?&]{6,}$"
            ) {
              if (password.length < 6) {
                return "Password must be at least 6 characters long.";
              }

              if (!/[A-Za-z]/.test(password)) {
                return "Password must contain at least one letter.";
              }

              if (!/\d/.test(password)) {
                return "Password must contain at least one number.";
              }

              if (!/[@$!%*#?&]/.test(password)) {
                return "Password must contain at least one special character.";
              }

              return "Password contains unsupported characters.";
            }

            if (
              validationRule ===
              "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)[a-zA-Z\\d]{6,}$"
            ) {
              if (password.length < 6) {
                return "Password must be at least 6 characters long.";
              }

              if (!/[A-Z]/.test(password)) {
                return "Password must contain at least one uppercase letter.";
              }

              if (!/[a-z]/.test(password)) {
                return "Password must contain at least one lowercase letter.";
              }

              if (!/\d/.test(password)) {
                return "Password must contain at least one number.";
              }

              return "Password must contain only letters and numbers.";
            }

            if (
              validationRule ===
              "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{6,}$"
            ) {
              if (password.length < 6) {
                return "Password must be at least 6 characters long.";
              }

              if (!/[A-Z]/.test(password)) {
                return "Password must contain at least one uppercase letter.";
              }

              if (!/[a-z]/.test(password)) {
                return "Password must contain at least one lowercase letter.";
              }

              if (!/\d/.test(password)) {
                return "Password must contain at least one number.";
              }

              if (!/[@$!%*?&]/.test(password)) {
                return "Password must contain at least one special character.";
              }

              return "Password contains unsupported characters.";
            }

            return "Password does not meet your custom validation requirements.";
          }
        }
      } catch (error) {
        return "Invalid password validation rule. Please check your regex.";
      }
    }

    // CONFIRM PASSWORD

    if (element.confirmPassword) {
      const confirmPassword =
        typeof value === "object"
          ? String(value.confirmPassword || "")
          : "";

      if (!confirmPassword) {
        return "Please confirm your password.";
      }

      if (password !== confirmPassword) {
        return "Passwords do not match.";
      }
    }
  }

  // ---------------------------------------------------
  // 8. PHONE VALIDATION
  // ---------------------------------------------------

  if (type === "phone") {
    const phoneNumber = String(actualValue || "").trim();

    if (!phoneNumber) {
      return null;
    }

    if (
      element.phoneValidation !== false &&
      element.showCountryCode === false
    ) {
      const countryCode =
        typeof value === "object"
          ? String(value.country || "").toUpperCase()
          : "";

      const dialCode =
        typeof value === "object"
          ? String(value.dialCode || "")
          : "";

      const fullNumber = phoneNumber.startsWith("+")
        ? phoneNumber
        : phoneNumber.startsWith("00")
          ? `+${phoneNumber.slice(2)}`
          : `${dialCode}${phoneNumber}`;

      if (!isValidPhoneNumber(fullNumber)) {
        const lengthError = validatePhoneNumberLength(
          fullNumber,
          countryCode || undefined
        );

        switch (lengthError) {
          case "TOO_SHORT":
            return "Phone number is too short.";

          case "TOO_LONG":
            return "Phone number is too long.";

          case "INVALID_LENGTH":
            return "Please enter a valid phone number length.";

          case "NOT_A_NUMBER":
            return "Please enter a valid phone number.";

          case "INVALID_COUNTRY":
            return "Please select a valid country.";

          default:
            return "Please enter a valid phone number.";
        }
      }
    }
  }

  // ---------------------------------------------------
  // 9. CHOICE SELECTION VALIDATION
  // Checkbox, Radio, Matrix, Feedback
  // ---------------------------------------------------

  if (isChoiceField) {
    const selectionValue =
      value &&
      typeof value === "object" &&
      !Array.isArray(value)
        ? value.value
        : value;

    const selectedOptions = Array.isArray(selectionValue)
      ? selectionValue
      : selectionValue !== null &&
          selectionValue !== undefined &&
          selectionValue !== ""
        ? [selectionValue]
        : [];

    // Minimum selection validation.

    const min = Math.max(
      0,
      Number(element.minSelections) || 0
    );

    // Maximum selection validation.

    const max = Math.max(
      0,
      Number(element.maxSelections) || 0
    );

    if (min > 0 && selectedOptions.length < min) {
      return `Please select at least ${min} options.`;
    }

    if (max > 0 && selectedOptions.length > max) {
      return `Please select no more than ${max} options.`;
    }
  }

  // ---------------------------------------------------
  // 10. BUTTON VALIDATION
  // ---------------------------------------------------

  if (type === "button") {
    const buttonValue =
      typeof value === "object" && !Array.isArray(value)
        ? value.value
        : value;

    const selectedOptions = Array.isArray(buttonValue)
      ? buttonValue
      : buttonValue
        ? [buttonValue]
        : [];

    // Check whether Other was selected.

    const otherSelected = selectedOptions.includes("__other__");

    if (
      element.required &&
      otherSelected &&
      !String(value?.otherValue || "").trim()
    ) {
      return "Please specify your Other answer.";
    }

    // Validate selection limits.

    const limitEnabled =
      element.multipleOptions && element.limitSelections;

    if (limitEnabled) {
      const min = Math.max(
        0,
        Number(element.minSelections ?? 0)
      );

      const max = Number(element.maxSelections ?? 10);

      if (selectedOptions.length < min) {
        return `Please select at least ${min} options.`;
      }

      if (max > 0 && selectedOptions.length > max) {
        return `Please select no more than ${max} options.`;
      }
    }
  }

  // ---------------------------------------------------
  // 11. TEXT VALIDATION
  // ---------------------------------------------------

  if (type === "text") {
    const text = String(actualValue).trim();

    if (element.enableCharacterLimit) {
      const maxLength = Number(element.maxLength || 0);

      if (maxLength > 0 && text.length > maxLength) {
        return `Please enter no more than ${maxLength} characters.`;
      }
    }

    if (
      element.numbersOnly === true &&
      !/^[0-9]+$/.test(text)
    ) {
      return "Please enter numbers only.";
    }

    if (
      element.nameValidation === true &&
      element.numbersOnly !== true &&
      !/^[a-zA-Z\s'-]+$/.test(text)
    ) {
      return "Please enter a valid name.";
    }
  }

  // ---------------------------------------------------
  // 12. TEXTAREA VALIDATION
  // ---------------------------------------------------

  if (type === "textarea") {
    const text = String(actualValue);

    if (element.limitCharacters) {
      const minCharacters = Number(element.minCharacters || 0);

      if (minCharacters > 0 && text.length < minCharacters) {
        return `Please enter at least ${minCharacters} characters.`;
      }

      const maxLength = Number(element.maxLength || 0);

      if (maxLength > 0 && text.length > maxLength) {
        return `Please enter no more than ${maxLength} characters.`;
      }
    }
  }

  // ---------------------------------------------------
  // 13. FINAL VALIDATION
  // ---------------------------------------------------

  if (isEmptyValue(actualValue)) {
    return null;
  }

  return null;
}
