// Export the approved vector logo for social previews; no page/master changes.
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const logo = await sharp(fileURLToPath(new URL("../public/brand/logo.svg", import.meta.url)))
  .resize({ width: 760 })
  .png()
  .toBuffer();

await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#f5fbfb" } })
  .composite([{ input: logo, gravity: "centre" }])
  .png()
  .toFile(fileURLToPath(new URL("../public/brand/social-card.png", import.meta.url)));
