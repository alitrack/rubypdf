import * as path from "path";
import * as fs from "fs/promises";
import { run } from "runish";

const OUT_DIR = path.resolve("./out");
const LIB_DIR = path.resolve("./lib");
const { RELEASE } = process.env;

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  await run(
    "go",
    [
      "build",
      "-buildvcs=false",
      "-o",
      path.join(OUT_DIR, "pdfcpu.wasm"),
      ...(RELEASE ? ["-ldflags", "-s -w"] : []),
      "./cmd/pdfcpu",
    ],
    {
      cwd: path.join(LIB_DIR, "pdfcpu"),
      env: {
        GOOS: "wasip1",
        GOARCH: "wasm",
        ...process.env,
      },
    },
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
