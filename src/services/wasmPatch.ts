/**
 * Minimal WASM helper for pdfcpu-wasm
 * Only provides helper functions, no global patches (based on pdf-encrypt-app implementation)
 */

console.log('WASM helper module loaded');

// Helper function to resolve WASM paths
export function resolveWasmPath(basePath: string): string[] {
    const possiblePaths = [
        '/assets/pdfcpu-af8df1df.wasm',
        '/pdfcpu.wasm',
        './assets/pdfcpu-af8df1df.wasm',
        './pdfcpu.wasm'
    ];
    
    return possiblePaths.map(path => {
        if (path.startsWith('./')) {
            return new URL(path.substring(2), basePath).toString();
        }
        return new URL(path, basePath).toString();
    });
}

// Helper function to verify WASM file
export async function verifyWasmFile(response: Response): Promise<ArrayBuffer> {
    try {
        const arrayBuffer = await response.arrayBuffer();
        const wasmMagic = new Uint8Array(arrayBuffer.slice(0, 4));
        
        // Check WASM magic number: 0x00 0x61 0x73 0x6D
        if (wasmMagic[0] === 0x00 && wasmMagic[1] === 0x61 && 
            wasmMagic[2] === 0x73 && wasmMagic[3] === 0x6D) {
            return arrayBuffer;
        }
        throw new Error('Invalid WASM file format');
    } catch (error) {
        throw new Error('WASM verification failed: ' + (error as Error).message);
    }
}

// Helper function to get possible WASM URLs for different environments
export function getWasmUrls(): string[] {
    const urls: string[] = [];
    
    // Try different paths based on environment
    if (typeof window !== 'undefined' && window.location) {
        // Browser environment - check if we're in preview mode
        const isPreview = window.location.pathname.includes('/dist/') || 
                        window.location.port === '4173' ||
                        window.location.href.includes('preview');
        
        if (isPreview) {
            // Preview server serves from dist directory but URLs don't include /dist
            urls.push(new URL('/pdfcpu.wasm', window.location.origin).toString());
            urls.push(new URL('/assets/pdfcpu-af8df1df.wasm', window.location.origin).toString());
        } else {
            // Development server
            urls.push(new URL('/pdfcpu.wasm', window.location.origin).toString());
            urls.push(new URL('/assets/pdfcpu-af8df1df.wasm', window.location.origin).toString());
        }
    } else {
        // Node.js environment - use file URLs
        try {
            urls.push(new URL('./node_modules/pdfcpu-wasm/pdfcpu.wasm', import.meta.url).href);
        } catch (e) {
            // Fallback for environments without import.meta.url
            urls.push('./node_modules/pdfcpu-wasm/pdfcpu.wasm');
        }
    }
    
    // Common paths that work in most environments
    urls.push('/pdfcpu.wasm');
    urls.push('/assets/pdfcpu-af8df1df.wasm');
    urls.push('./pdfcpu.wasm');
    urls.push('./public/pdfcpu.wasm');
    urls.push('./assets/pdfcpu-af8df1df.wasm');
    
    // Try CDN fallback (if available)
    urls.push('https://unpkg.com/pdfcpu-wasm@latest/dist/pdfcpu.wasm');
    urls.push('https://unpkg.com/pdfcpu-wasm@latest/pdfcpu.wasm');
    
    return urls;
}

// Helper function to try loading WASM from multiple URLs with fallback
export async function tryWasmUrls(
    urls: string[], 
    imports: Record<string, any>, 
    receiveInstance: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void
): Promise<Record<string, any>> {
    let lastError: Error | null = null;
    
    for (const url of urls) {
        try {
            console.log(`Attempting to load WASM from: ${url}`);
            
            // Try different loading methods based on URL source
            if (url.startsWith('http') && !url.includes('localhost')) {
                // For CDN URLs, use compileStreaming with proper error handling
                try {
                    const res = await fetch(url, {
                        headers: {
                            'Accept': 'application/wasm',
                        }
                    });
                    
                    if (!res.ok) {
                        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
                    }
                    
                    // Use compileStreaming for CDN URLs
                    const module = await WebAssembly.compileStreaming(res);
                    const instance = await WebAssembly.instantiate(module, imports);
                    receiveInstance(instance, module);
                    
                    console.log(`Successfully loaded WASM from CDN: ${url}`);
                    return instance.exports;
                } catch (streamError) {
                    console.warn(`compileStreaming failed for ${url}, trying manual instantiation:`, streamError);
                    // Fall back to manual instantiation
                }
            }
            
            // For local files or fallback, use manual instantiation
            const res = await fetch(url, {
                headers: {
                    'Accept': 'application/wasm, application/octet-stream',
                }
            });
            
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }
            
            // Get the array buffer and instantiate manually
            const bytes = await res.arrayBuffer();
            
            // Verify it's actually a WASM file
            const wasmMagic = new Uint8Array(bytes.slice(0, 4));
            if (wasmMagic[0] !== 0x00 || wasmMagic[1] !== 0x61 || wasmMagic[2] !== 0x73 || wasmMagic[3] !== 0x6D) {
                throw new Error('Invalid WASM file format');
            }
            
            const results = await WebAssembly.instantiate(bytes, imports);
            receiveInstance(results.instance, results.module);
            
            console.log(`Successfully loaded WASM from: ${url}`);
            return results.instance.exports;
            
        } catch (error) {
            lastError = error as Error;
            console.warn(`Failed to load WASM from ${url}:`, error);
            // Continue to next URL
        }
    }
    
    // All URLs failed
    throw new Error(`Failed to load WASM from all attempted URLs. Last error: ${lastError?.message || 'Unknown error'}`);
}

// Legacy function for backward compatibility
export function patchWasmLoading() {
    console.log('WASM helper module loaded - no global patches applied (using helper functions instead)');
}