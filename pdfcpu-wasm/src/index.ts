import {
  WASI,
  File as WasiFile,
  OpenFile,
  ConsoleStdout,
  PreopenDirectory,
  Directory,
} from "@bjorn3/browser_wasi_shim";

export class Pdfcpu {
  private wasm?: WebAssembly.Module;

  constructor(private wasmPath?: string) {}

  public async run(
    args: string[],
    inputFiles: File[],
  ): Promise<PreopenDirectoryHandle> {
    if (!this.wasm) {
      const wasmPath =
        this.wasmPath || new URL("pdfcpu.wasm", import.meta.url).href;
      this.wasm = await WebAssembly.compileStreaming(fetch(wasmPath));
    }

    const env: string[] = [];
    const preopenFiles = new Map();
    for (const file of inputFiles) {
      const buf = await file.arrayBuffer();
      preopenFiles.set(file.name, new WasiFile(buf));
    }
    const outputDir = new PreopenDirectory("/output", new Map());
    const fds = [
      new OpenFile(new WasiFile([])),
      ConsoleStdout.lineBuffered((x) => console.log(x)),
      ConsoleStdout.lineBuffered((x) => console.error(x)),
      new PreopenDirectory("/input", preopenFiles),
      outputDir,
      new PreopenDirectory("/tmp", new Map()),
    ];
    const wasi = new WASI(["pdfcpu", ...args], env, fds, { debug: false });
    const inst = await WebAssembly.instantiate(this.wasm, {
      wasi_snapshot_preview1: wasi.wasiImport,
    });
    wasi.start(inst as any);

    return new PreopenDirectoryHandle(outputDir.dir);
  }
}

export class PreopenDirectoryHandle {
  constructor(private dir: Directory) {}

  public async readFile(
    path: string,
    contentType?: string,
  ): Promise<File | undefined> {
    // TODO: `Path` is not exported from `browser_wasi_shim`
    const wasiPath: any = {
      parts: path.replace(/^\//, "").split("/"),
      is_dir: false,
    };
    const { entry } = this.dir.get_entry_for_path(wasiPath);
    if (!(entry instanceof WasiFile)) return;
    const name = path.split("/").at(-1)!;
    return new File([entry.data], name, { type: contentType });
  }
}
