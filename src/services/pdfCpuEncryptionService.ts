import { EncryptionOptions, DecryptionOptions } from './securityService'
import { getWasmUrls } from './wasmPatch'

export class PdfCpuEncryptionService {
  
  /**
   * Initialize pdfcpu-wasm with simplified configuration (based on pdf-encrypt-app)
   */
  private static async initPdfCpu() {
    try {
      console.log('Initializing pdfcpu-wasm...')
      
      // Dynamic import to avoid SSR issues
      const pdfcpuModule = await import('pdfcpu-wasm')
      
      // Get WASM URLs from helper function
      const wasmUrls = getWasmUrls()
      
      if (!pdfcpuModule.Pdfcpu) {
        throw new Error('pdfcpu-wasm module structure does not match expected format')
      }

      // Note: locateFile and instantiateWasm are not needed with simplified approach
      // The pdfcpu module handles WASM loading internally when given the correct URL
      
      // Create pdfcpu instance with simple configuration (like pdf-encrypt-app)
      const pdfcpu = new pdfcpuModule.Pdfcpu(wasmUrls[0])
      
      // Test basic functionality
      console.log('Testing pdfcpu basic functionality...')
      try {
        await pdfcpu.run(['version'], [])
        console.log('pdfcpu basic functionality test successful')
      } catch (error) {
        console.warn('pdfcpu basic functionality test failed:', error)
        // Continue if version test fails but help works
        try {
          await pdfcpu.run(['help'], [])
          console.log('pdfcpu help command test successful')
        } catch (helpError) {
          console.warn('pdfcpu help command also failed, but continuing initialization:', helpError)
        }
      }
      
      console.log('pdfcpu-wasm initialization successful')
      return pdfcpu
    } catch (error) {
      console.error('Failed to initialize pdfcpu-wasm:', error)
      throw new Error(`Failed to initialize PDF encryption engine: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }
  
  /**
   * Encrypt PDF using pdfcpu-wasm with real password protection
   */
  static async encryptPDF(
    file: File, 
    options: EncryptionOptions
  ): Promise<Blob> {
    try {
      if (!file || file.size === 0) {
        throw new Error('Invalid file provided')
      }
      
      if (!options.password || options.password.length < 1) {
        throw new Error('Password is required for encryption')
      }
      
      console.log('Starting PDF encryption with pdfcpu-wasm...')
      console.log(`File: ${file.name} (${file.size} bytes)`)
      
      // Initialize pdfcpu-wasm
      const pdfcpu = await this.initPdfCpu()
      
      // Build encryption command using pdfcpu's correct format
      const args = ['encrypt']
      
      // Add encryption algorithm and key length
      if (options.algorithm === 'AES-256') {
        args.push('-mode', 'aes', '-key', '256')
      } else {
        args.push('-mode', 'aes', '-key', '128') // Default to AES-128
      }
      
      // Add both user and owner passwords
      // User password is used for opening the PDF
      // Owner password is used for permissions and full access
      args.push('-upw', options.password)  // User password
      args.push('-opw', options.password)  // Owner password (same as user for simplicity)
      
      // Add permissions if provided
      if (options.permissions) {
        const permissionArgs = this.buildPermissionArgs(options.permissions)
        args.push(...permissionArgs)
      }
      
      // Add input and output file names with full paths
      args.push('/input/input.pdf', '/output/output.pdf')
      
      console.log(`Command: pdfcpu ${args.join(' ')}`)
      
      // Execute encryption command
      console.log('Executing pdfcpu command...')
      
      // Create a clean file copy with consistent name
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Execute the command with the file
      const result = await pdfcpu.run(args, [inputFile])
      
      console.log('Command executed, checking result...')
      
      // Try to read the output file with multiple fallback strategies
      const outputBlob = await this.extractOutputFile(result, 'output.pdf')
      
      if (!outputBlob || outputBlob.size === 0) {
        throw new Error('Encryption produced no output file')
      }
      
      console.log(`PDF encrypted successfully: ${outputBlob.size} bytes`)
      return outputBlob
      
    } catch (error) {
      console.error('PDF encryption failed:', error)
      
      // Handle specific pdfcpu-wasm errors with user-friendly messages
      if (error instanceof Error) {
        const errorMessage = error.message.toLowerCase()
        
        if (errorMessage.includes('fetch failed')) {
          throw new Error('PDF encryption failed: The encryption engine could not process this file. Please try a smaller PDF.')
        }
        
        if (errorMessage.includes('memory') || errorMessage.includes('alloc')) {
          throw new Error('PDF encryption failed: The file is too large for available memory. Please try a smaller file.')
        }
        
        if (errorMessage.includes('timeout') || errorMessage.includes('aborted')) {
          throw new Error('PDF encryption failed: Operation timed out. Please try again with a smaller file.')
        }
        
        if (errorMessage.includes('password')) {
          throw new Error('PDF encryption failed: Invalid password format. Please use a stronger password.')
        }
        
        throw new Error(`Failed to encrypt PDF: ${error.message}`)
      }
      
      throw new Error('PDF encryption failed: An unexpected error occurred')
    }
  }
  
  /**
   * Decrypt password-protected PDF using pdfcpu-wasm
   */
  static async decryptPDF(
    file: File, 
    options: DecryptionOptions
  ): Promise<Blob> {
    try {
      if (!file || file.size === 0) {
        throw new Error('Invalid file provided')
      }
      
      if (!options.password || options.password.length < 1) {
        throw new Error('Password is required for decryption')
      }
      
      console.log('Starting PDF decryption with pdfcpu-wasm...')
      
      // Initialize pdfcpu-wasm
      const pdfcpu = await this.initPdfCpu()
      
      // Build decryption command - try both user and owner password
      const args = ['decrypt']
      args.push('-upw', options.password) // Try as user password first
      
      // Add input and output file names with full paths
      args.push('/input/input.pdf', '/output/output.pdf')
      
      console.log(`Command: pdfcpu ${args.join(' ')}`)
      
      // Create a clean file copy with consistent name
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Execute decryption command
      let result
      try {
        result = await pdfcpu.run(args, [inputFile])
      } catch (error) {
        // If user password fails, try as owner password
        console.log('User password failed, trying as owner password...')
        const ownerArgs = ['decrypt', '-opw', options.password, '/input/input.pdf', '/output/output.pdf']
        result = await pdfcpu.run(ownerArgs, [inputFile])
      }
      
      // Extract the decrypted file using our robust method
      const decryptedBlob = await this.extractOutputFile(result, 'output.pdf')
      
      if (!decryptedBlob || decryptedBlob.size === 0) {
        throw new Error('Decryption produced no output file')
      }
      
      console.log(`PDF decrypted successfully: ${decryptedBlob.size} bytes`)
      return decryptedBlob
      
    } catch (error) {
      console.error('PDF decryption failed:', error)
      
      // Handle specific pdfcpu-wasm errors with user-friendly messages
      if (error instanceof Error) {
        const errorMessage = error.message.toLowerCase()
        
        if (errorMessage.includes('password') || errorMessage.includes('decrypt')) {
          throw new Error('PDF decryption failed: Invalid password. Please check your password and try again.')
        }
        
        if (errorMessage.includes('fetch failed')) {
          throw new Error('PDF decryption failed: The decryption engine could not process this file. Please try a smaller PDF.')
        }
        
        if (errorMessage.includes('memory') || errorMessage.includes('alloc')) {
          throw new Error('PDF decryption failed: The file is too large for available memory. Please try a smaller file.')
        }
        
        if (errorMessage.includes('timeout') || errorMessage.includes('aborted')) {
          throw new Error('PDF decryption failed: Operation timed out. Please try again with a smaller file.')
        }
        
        throw new Error(`Failed to decrypt PDF: ${error.message}`)
      }
      
      throw new Error('PDF decryption failed: An unexpected error occurred')
    }
  }
  
  /**
   * Check if PDF is encrypted using pdfcpu-wasm
   */
  static async isEncrypted(file: File): Promise<boolean> {
    try {
      // First, perform a fast header check to avoid unnecessary pdfcpu-wasm initialization
      const arrayBuffer = await file.arrayBuffer()
      const uint8Array = new Uint8Array(arrayBuffer)
      const header = new TextDecoder('latin1').decode(uint8Array.slice(0, 2048))
      
      // Check for definitive encryption markers
      const isEncryptedByHeader = this.checkEncryptionHeader(header)
      if (isEncryptedByHeader !== null) {
        console.log(`PDF encryption detected by header analysis: ${isEncryptedByHeader}`)
        return isEncryptedByHeader
      }
      
      // If header analysis is inconclusive, try to use pdfcpu-wasm
      try {
        const pdfcpu = await this.initPdfCpu()
        
        // Try to read the PDF directly - if it fails with encryption-related errors, it's encrypted
        try {
          await pdfcpu.run(['info', 'input.pdf'], [file])
          
          // If info command succeeds, the PDF is likely not encrypted
          console.log('PDF info command succeeded, likely not encrypted')
          return false
          
        } catch (infoError) {
          const errorMessage = infoError instanceof Error ? infoError.message : String(infoError)
          
          // Check if the error indicates encryption
          if (this.isEncryptionError(errorMessage)) {
            console.log('PDF info command failed with encryption-related error')
            return true
          }
          
          // If it's a "fetch failed" error, it's a pdfcpu-wasm limitation, not encryption
          if (errorMessage.includes('fetch failed')) {
            console.log('PDF info command failed due to pdfcpu-wasm limitation, assuming not encrypted')
            return false
          }
          
          // For other errors, try a simple decrypt test
          try {
            const inputFile = new File([file], 'test.pdf', { type: 'application/pdf' })
            await pdfcpu.run(['decrypt', '-upw', '', 'test.pdf', 'output.pdf'], [inputFile])
            console.log('PDF can be decrypted with empty password, not encrypted')
            return false
          } catch (decryptError) {
            console.log('PDF cannot be decrypted with empty password, likely encrypted')
            return true
          }
        }
      } catch (pdfcpuError) {
        console.warn('pdfcpu-wasm not available, using header-based detection only')
        // Fall back to header detection
        return this.checkEncryptionHeader(header) || false
      }
      
    } catch (error) {
      console.error('Encryption check failed:', error)
      return false
    }
  }
  
  /**
   * Build permission arguments for pdfcpu encrypt command
   */
  private static buildPermissionArgs(permissions?: EncryptionOptions['permissions']): string[] {
    if (!permissions) {
      return []
    }
    
    const args: string[] = []
    
    // Check if only printing is allowed
    const hasRestrictions = 
      permissions.printing === false ||
      permissions.modifying === false ||
      permissions.copying === false ||
      permissions.annotating === false ||
      permissions.fillingForms === false ||
      permissions.extracting === false ||
      permissions.assembling === false
    
    if (hasRestrictions) {
      // Check if only printing is allowed
      if (permissions.printing === true && 
          permissions.modifying === false &&
          permissions.copying === false &&
          permissions.annotating === false &&
          permissions.fillingForms === false &&
          permissions.extracting === false &&
          permissions.assembling === false) {
        args.push('-perm', 'print')
      } else {
        args.push('-perm', 'none')
      }
    } else {
      args.push('-perm', 'all')
    }
    
    return args
  }
  
  /**
   * Get pdfcpu-wasm version information
   */
  static async getVersion(): Promise<string> {
    try {
      const pdfcpu = await this.initPdfCpu()
      await pdfcpu.run(['version'], [])
      return 'pdfcpu-wasm'
    } catch (error) {
      console.error('Failed to get pdfcpu-wasm version:', error)
      return 'unknown'
    }
  }
  
  /**
   * Extract output file from pdfcpu-wasm result with multiple fallback strategies
   */
  private static async extractOutputFile(result: any, defaultFileName: string): Promise<Blob | null> {
    // Try different possible output file names in order of likelihood
    const possibleNames = [
      defaultFileName,
      'output.pdf',
      'encrypted.pdf',
      'decrypted.pdf',
      'result.pdf',
      'temp.pdf'
    ]
    
    for (const fileName of possibleNames) {
      try {
        const file = await result.readFile(fileName, 'application/pdf')
        if (file && file.size > 0) {
          console.log(`Found output file: ${fileName} (${file.size} bytes)`)
          return file
        }
      } catch (e) {
        // Continue to next option
      }
    }
    
    // Try to read from stdout/stderr for debugging
    try {
      const stdout = await result.readFile('stdout', 'text/plain')
      if (stdout) {
        console.log('stdout output:', stdout.substring(0, 500))
      }
    } catch (e) {
      // Ignore
    }
    
    try {
      const stderr = await result.readFile('stderr', 'text/plain')
      if (stderr) {
        console.log('stderr output:', stderr.substring(0, 500))
      }
    } catch (e) {
      // Ignore
    }
    
    return null
  }
  
  /**
   * Check PDF header for encryption markers
   * Returns null if inconclusive, true/false if definitive
   */
  private static checkEncryptionHeader(header: string): boolean | null {
    try {
      // Look for the encryption dictionary reference in the trailer
      const encryptInTrailer = /\/Encrypt\s+\d+\s+\d+\s+R/.test(header)
      
      // Look for actual encryption object
      const encryptObject = this.findEncryptObject(header)
      
      // Look for encryption filter
      const hasEncryptFilter = /\/Filter\s*\/(Standard|Crypt|AES|RC4|V2)/.test(header)
      
      // Look for encryption parameters
      const hasEncryptionParams = /\/(V|R|O|U|P)\s+\d+/.test(header)
      
      // Count encryption indicators
      let encryptionIndicators = 0
      if (encryptInTrailer) encryptionIndicators++
      if (encryptObject) encryptionIndicators++
      if (hasEncryptFilter) encryptionIndicators++
      if (hasEncryptionParams) encryptionIndicators++
      
      // If we have 2 or more indicators, it's likely encrypted
      if (encryptionIndicators >= 2) {
        return true
      }
      
      // If we have exactly 1 indicator, it's inconclusive
      if (encryptionIndicators === 1) {
        return null
      }
      
      // No indicators found, likely not encrypted
      return false
      
    } catch (error) {
      return null
    }
  }
  
  /**
   * Check if an error message indicates encryption
   */
  private static isEncryptionError(errorMessage: string): boolean {
    const lowerMessage = errorMessage.toLowerCase()
    const encryptionKeywords = [
      'encrypted',
      'password',
      'decrypt',
      'security',
      'invalid password',
      'incorrect password',
      'permission denied',
      'access denied',
      'encryption',
      'decrypt error'
    ]
    
    return encryptionKeywords.some(keyword => lowerMessage.includes(keyword))
  }
  
  /**
   * Find actual PDF encryption object in header
   * This distinguishes between text content and real encryption objects
   */
  private static findEncryptObject(header: string): boolean {
    try {
      // Look for encryption object definition pattern
      // Example: "5 0 obj\n<<\n/Type /Encrypt\n>>"
      const encryptObjectPattern = /(\d+)\s+0\s+obj\s*<<\s*\/Type\s*\/Encrypt/;
      return encryptObjectPattern.test(header);
    } catch (error) {
      return false;
    }
  }
}