import { test } from "uvu";
import * as assert from "uvu/assert";
import { Pdfcpu, PreopenDirectoryHandle } from "../src/index.ts";

const pdfcpu = new Pdfcpu("/pdfcpu.wasm");

test("crop", async function () {
  const outputDir = await pdfcpu.run(
    [
      "crop",
      "--",
      "[0 0 200 200]",
      "/input/baked-alaska.pdf",
      "/output/cropped.pdf",
    ],
    [await download("baked-alaska.pdf")],
  );
  assertExists("cropped.pdf", outputDir);
});

test("signatures", async function () {
  await pdfcpu.run(
    ["signatures", "validate", "-all", "-full", "--", "/input/signed.pdf"],
    [await download("signed.pdf")],
  );
});

async function download(asset: string): Promise<File> {
  const blob = await fetch(`/assets/${asset}`).then((x) => x.blob());
  return new File([blob], asset, { type: blob.type });
}

async function assertExists(path: string, dir: PreopenDirectoryHandle) {
  const file = await dir.readFile(path);
  assert.ok(file?.size! > 0);
}

test.run();
