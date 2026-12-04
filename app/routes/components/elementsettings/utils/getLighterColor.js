export function getLighterColor(hex, amount = 12) {
    const cleanHex = hex.replace("#", "");

    const num = parseInt(cleanHex, 16);

    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;

    const lighten = (value) =>
        Math.round(value + (255 - value) * (amount / 100));

    return `#${[r, g, b]
        .map((value) => lighten(value).toString(16).padStart(2, "0"))
        .join("")}`;
}