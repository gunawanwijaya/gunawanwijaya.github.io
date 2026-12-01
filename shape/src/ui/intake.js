/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { highlightJson } from "../core/highlight.js";

const CONTRACT_RE = new RegExp(
  String.raw`(?:^|[{,\s])["']?(openapi|swagger)["']?\s*:\s*["']?(\d+\.\d+(?:\.\d+)?)`,
  "im"
);

/** @param {number} bytes */
function formatBytes(bytes) {
  if (bytes < 1024) return String(bytes) + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

/**
 * Bind local contract file intake (`#drawer-file`, `#drawer-dropzone`, `#drawer-peek`).
 *
 * @param {{ onCommitFile: (file: File) => Promise<void> }} opts
 */
export function createContractIntake({ onCommitFile }) {
  /** @type {File | null} */
  let pendingFile = null;
  let peekSeq = 0;

  function clearPeek() {
    peekSeq++;
    pendingFile = null;
    const peekBox = document.getElementById("drawer-peek");
    if (peekBox) peekBox.hidden = true;
  }

  /**
   * Preview the first 200 characters immediately, then stream-scan for OpenAPI/Swagger
   * version (handles arbitrarily large, alphabetically sorted specs like Stripe/GitHub).
   * @param {File} file
   */
  async function peekLocalFile(file) {
    const seq = ++peekSeq;
    pendingFile = file;

    const head = await file.slice(0, 2048).text();
    if (seq !== peekSeq) return;

    const trimmed = head.trimStart();
    const snippet = head.slice(0, 200) + (file.size > 200 ? "\u2026" : "");

    const peekBox = document.getElementById("drawer-peek");
    const statusEl = document.getElementById("drawer-peek-status");
    const metaEl = document.getElementById("drawer-peek-meta");
    const bodyEl = document.getElementById("drawer-peek-body");
    const loadBtn = document.getElementById("drawer-peek-load");

    if (statusEl) {
      statusEl.textContent = "SCANNING\u2026";
      statusEl.dataset.color = "blue";
    }
    if (metaEl) metaEl.textContent = file.name + " \u00b7 " + formatBytes(file.size);
    if (bodyEl) {
      if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
        bodyEl.replaceChildren(highlightJson(snippet));
      } else {
        bodyEl.textContent = snippet || "(empty or binary file)";
      }
    }
    if (loadBtn) loadBtn.textContent = "Load Contract";
    if (peekBox) peekBox.hidden = false;

    /** @type {RegExpMatchArray | null} */
    let match = head.match(CONTRACT_RE);

    if (!match && file.size > 2048) {
      const reader = file.stream().getReader();
      const decoder = new TextDecoder();
      let carry = "";
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (seq !== peekSeq) {
            await reader.cancel();
            return;
          }
          const chunk = decoder.decode(value, { stream: !done });
          const windowText = carry + chunk;
          match = windowText.match(CONTRACT_RE);
          if (match) {
            await reader.cancel();
            break;
          }
          if (done) break;
          carry = windowText.slice(-128);
        }
      } catch {
        // Ignore cancel/read errors
      }
    }

    if (seq !== peekSeq) return;

    const isContract = Boolean(match);
    if (statusEl) {
      statusEl.textContent = match ? `${match[1].toUpperCase()} ${match[2]}` : "UNRECOGNIZED";
      statusEl.dataset.color = isContract ? "green" : "amber";
    }
    if (loadBtn) {
      loadBtn.textContent = isContract ? "Load Contract" : "Load Anyway";
    }
  }

  async function commitPendingFile() {
    if (!pendingFile) return;
    const file = pendingFile;
    clearPeek();
    await onCommitFile(file);
  }

  const fileInput = /** @type {HTMLInputElement | null} */ (document.getElementById("drawer-file"));
  const dropzoneEl = document.getElementById("drawer-dropzone");

  fileInput?.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    await peekLocalFile(file);
  });

  if (dropzoneEl) {
    dropzoneEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput?.click();
      }
    });
    dropzoneEl.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzoneEl.dataset.dragover = "true";
    });
    dropzoneEl.addEventListener("dragleave", () => {
      delete dropzoneEl.dataset.dragover;
    });
    dropzoneEl.addEventListener("drop", async (e) => {
      e.preventDefault();
      delete dropzoneEl.dataset.dragover;
      const file = e.dataTransfer?.files?.[0];
      if (file) await peekLocalFile(file);
    });
  }

  return { clearPeek, commitPendingFile };
}
