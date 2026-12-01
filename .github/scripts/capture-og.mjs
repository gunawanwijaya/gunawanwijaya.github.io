/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import fs from "node:fs/promises";
import { launchCdpSession, startStaticServer } from "./cdp.mjs";

const WIDTH = Number(process.env.OG_WIDTH || 1200);
const HEIGHT = Number(process.env.OG_HEIGHT || 630);
const ZOOM = process.env.OG_ZOOM || "1";
const TARGET_PATH = process.env.OG_PATH || "/";
const QUERY = process.env.OG_QUERY ?? `?og=1&zoom=${ZOOM}&capture=1`;
const OUT = process.env.OG_OUT || "og-image.png";

async function run() {
  const server = await startStaticServer(process.cwd());
  const cdp = await launchCdpSession({ hideScrollbars: true, colorScheme: "dark" });

  try {
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false
    });

    const loaded = cdp.onceEvent("Page.loadEventFired");
    await cdp.send("Page.navigate", { url: `${server.origin}${TARGET_PATH}${QUERY}` });
    await loaded;

    await cdp.evaluate(
      "document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))"
    );

    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    await fs.writeFile(OUT, Buffer.from(data, "base64"));
    console.log(`Captured ${OUT} (${WIDTH}x${HEIGHT}, path=${TARGET_PATH})`);
  } finally {
    await cdp.close();
    await server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
