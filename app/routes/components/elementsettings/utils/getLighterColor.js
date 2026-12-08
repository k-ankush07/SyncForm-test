
// Moves a color toward black or white depending on its brightness.
// Light background -> slightly darker (6%).
// Dark background -> slightly lighter (12%).
// Preserves the original color family.

export function getAdaptiveColor(hex, amount = 12) {
  if (typeof hex !== "string") return "#F6F6F7";

  let cleanHex = hex.replace("#", "").trim();

  // Support both #RGB and #RRGGBB.
  if (/^[0-9a-fA-F]{3}$/.test(cleanHex)) {
    cleanHex = cleanHex
      .split("")
      .map((char) => char + char)
      .join("");
  }

  // Return original color if invalid.
  if (!/^[0-9a-fA-F]{6}$/.test(cleanHex)) {
    return hex;
  }

  const num = parseInt(cleanHex, 16);

  const rgb = [
    (num >> 16) & 255,
    (num >> 8) & 255,
    num & 255,
  ];

  // Calculate relative luminance.
  const luminance = rgb
    .map((value) => {
      const channel = value / 255;

      return channel <= 0.04045
        ? channel / 12.92
        : Math.pow((channel + 0.055) / 1.055, 2.4);
    })
    .reduce(
      (total, value, index) =>
        total + value * [0.2126, 0.7152, 0.0722][index],
      0
    );

  // Determine whether the background is light or dark.
  const isLightBackground = luminance > 0.5;

  // Light: subtle darkening.
  // Dark: slightly stronger lightening.
  const target = isLightBackground ? 0 : 255;
  const adjustmentAmount = isLightBackground ? 6 : amount;

  const adjusted = rgb.map((value) => {
    return Math.round(
      value + (target - value) * (adjustmentAmount / 100)
    );
  });

  // Convert adjusted RGB back to HEX.
  return `#${adjusted
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
}
