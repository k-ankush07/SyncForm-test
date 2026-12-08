
import { COLOR_SCHEMES } from "../../ColorSchemePicker";

export function getActiveColorScheme(formSettings = {}) {
  const schemeName = formSettings.colorScheme || "default";

  const baseScheme =
    COLOR_SCHEMES.find(
      (scheme) => scheme.value === schemeName
    ) || COLOR_SCHEMES[0] || {};

  const customScheme =
    formSettings.customColorSchemes?.[schemeName];

  return {
    ...baseScheme,
    ...(customScheme && typeof customScheme === "object"
      ? customScheme
      : {}),
  };
}
