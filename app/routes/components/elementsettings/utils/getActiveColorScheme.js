
import {COLOR_SCHEMES} from "../../ColorSchemePicker";

export function getActiveColorScheme(formSettings) {
    const schemeName = formSettings?.colorScheme || "default";

    const defaultScheme =
        COLOR_SCHEMES.find(
            (scheme) => scheme.value === schemeName
        ) || COLOR_SCHEMES[0];

    const customScheme =
        formSettings?.customColorSchemes?.[schemeName];

    return {
        ...defaultScheme,
        ...customScheme,
    };
}
