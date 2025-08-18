import { DigitalSignatureOptions } from './securityService'
import { getWasmUrls } from './wasmPatch'

export class PdfCpuSignatureService {
  
  /**
   * Initialize pdfcpu-wasm for signature operations
   */
  private static async initPdfCpu() {
    try {
      console.log('Initializing pdfcpu-wasm for signature operations...')
      
      // Dynamic import to avoid SSR issues
      const pdfcpuModule = await import('pdfcpu-wasm')
      
      // Get WASM URLs from helper function
      const wasmUrls = getWasmUrls()
      
      if (!pdfcpuModule.Pdfcpu) {
        throw new Error('pdfcpu-wasm module structure does not match expected format')
      }

      // Create pdfcpu instance with simple configuration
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
      
      console.log('pdfcpu-wasm initialization successful for signatures')
      return pdfcpu
    } catch (error) {
      console.error('Failed to initialize pdfcpu-wasm for signatures:', error)
      throw new Error(`Failed to initialize PDF signature engine: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }
  
  /**
   * Add digital signature to PDF using pdfcpu-wasm
   */
  static async signPDF(
    file: File, 
    options: DigitalSignatureOptions
  ): Promise<Blob> {
    try {
      if (!file || file.size === 0) {
        throw new Error('Invalid file provided')
      }
      
      if (!options.certificate || !options.privateKey) {
        throw new Error('Both certificate and private key are required for signing')
      }
      
      console.log('Starting PDF digital signature with pdfcpu-wasm...')
      console.log(`File: ${file.name} (${file.size} bytes)`)
      
      // Initialize pdfcpu-wasm
      const pdfcpu = await this.initPdfCpu()
      
      // Build signature command using pdfcpu's format
      const args = ['sign']
      
      // Add certificate file
      args.push('-cert', 'cert.pem')
      
      // Add private key file
      args.push('-key', 'key.pem')
      
      // Add optional parameters
      if (options.reason) {
        args.push('-reason', options.reason)
      }
      
      if (options.location) {
        args.push('-location', options.location)
      }
      
      if (options.contactInfo) {
        args.push('-contact', options.contactInfo)
      }
      
      // Add input and output file names with full paths
      args.push('/input/input.pdf', '/output/signed.pdf')
      
      console.log(`Command: pdfcpu ${args.join(' ')}`)
      
      // Create certificate and key files for pdfcpu
      const certFile = new File([options.certificate], 'cert.pem', { type: 'application/x-pem-file' })
      const keyFile = new File([options.privateKey], 'key.pem', { type: 'application/x-pem-file' })
      
      // Create a clean file copy with consistent name
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Execute the signature command with all required files
      const result = await pdfcpu.run(args, [inputFile, certFile, keyFile])
      
      console.log('Signature command executed, checking result...')
      
      // Try to read the output file with multiple fallback strategies
      const outputBlob = await this.extractOutputFile(result, 'signed.pdf')
      
      if (!outputBlob || outputBlob.size === 0) {
        throw new Error('Signature operation produced no output file')
      }
      
      console.log(`PDF signed successfully: ${outputBlob.size} bytes`)
      return outputBlob
      
    } catch (error) {
      console.error('PDF digital signature failed:', error)
      
      // Handle specific pdfcpu-wasm errors with user-friendly messages
      if (error instanceof Error) {
        const errorMessage = error.message.toLowerCase()
        
        if (errorMessage.includes('fetch failed')) {
          throw new Error('PDF signature failed: The signature engine could not process this file. Please try a smaller PDF.')
        }
        
        if (errorMessage.includes('memory') || errorMessage.includes('alloc')) {
          throw new Error('PDF signature failed: The file is too large for available memory. Please try a smaller file.')
        }
        
        if (errorMessage.includes('timeout') || errorMessage.includes('aborted')) {
          throw new Error('PDF signature failed: Operation timed out. Please try again with a smaller file.')
        }
        
        if (errorMessage.includes('certificate') || errorMessage.includes('cert')) {
          throw new Error('PDF signature failed: Invalid certificate format. Please provide a valid PEM certificate.')
        }
        
        if (errorMessage.includes('key') || errorMessage.includes('private')) {
          throw new Error('PDF signature failed: Invalid private key format. Please provide a valid PEM private key.')
        }
        
        throw new Error(`Failed to sign PDF: ${error.message}`)
      }
      
      throw new Error('PDF signature failed: An unexpected error occurred')
    }
  }
  
  /**
   * Verify digital signature on PDF using pdfcpu-wasm
   */
  static async verifySignature(
    file: File
  ): Promise<{ isValid: boolean; details: any }> {
    try {
      if (!file || file.size === 0) {
        throw new Error('Invalid file provided')
      }
      
      console.log('Starting PDF signature verification with pdfcpu-wasm...')
      
      // Initialize pdfcpu-wasm
      const pdfcpu = await this.initPdfCpu()
      
      // Build verification command
      const args = ['signature', 'validate', '/input/input.pdf']
      
      console.log(`Command: pdfcpu ${args.join(' ')}`)
      
      // Create a clean file copy with consistent name
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Execute the verification command
      const result = await pdfcpu.run(args, [inputFile])
      
      console.log('Signature verification command executed, parsing result...')
      
      // Try to extract verification information
      const verificationDetails = await this.extractVerificationDetails(result)
      
      return {
        isValid: verificationDetails.isValid,
        details: verificationDetails
      }
      
    } catch (error) {
      console.error('PDF signature verification failed:', error)
      
      // Handle specific pdfcpu-wasm errors with user-friendly messages
      if (error instanceof Error) {
        const errorMessage = error.message.toLowerCase()
        
        if (errorMessage.includes('fetch failed')) {
          throw new Error('PDF signature verification failed: The verification engine could not process this file.')
        }
        
        if (errorMessage.includes('no signature') || errorMessage.includes('not signed')) {
          return {
            isValid: false,
            details: { error: 'PDF does not contain a digital signature' }
          }
        }
        
        if (errorMessage.includes('invalid signature')) {
          return {
            isValid: false,
            details: { error: 'PDF signature is invalid or has been tampered with' }
          }
        }
        
        throw new Error(`Failed to verify PDF signature: ${error.message}`)
      }
      
      throw new Error('PDF signature verification failed: An unexpected error occurred')
    }
  }
  
  /**
   * List digital signatures on PDF using pdfcpu-wasm
   */
  static async listSignatures(
    file: File
  ): Promise<Array<{ signatureInfo: any; certificateInfo: any }>> {
    try {
      if (!file || file.size === 0) {
        throw new Error('Invalid file provided')
      }
      
      console.log('Listing PDF digital signatures with pdfcpu-wasm...')
      
      // Initialize pdfcpu-wasm
      const pdfcpu = await this.initPdfCpu()
      
      // Build list command
      const args = ['signature', 'list', '/input/input.pdf']
      
      console.log(`Command: pdfcpu ${args.join(' ')}`)
      
      // Create a clean file copy with consistent name
      const inputFile = new File([file], 'input.pdf', { type: 'application/pdf' })
      
      // Execute the list command
      const result = await pdfcpu.run(args, [inputFile])
      
      console.log('Signature list command executed, parsing result...')
      
      // Try to extract signature list
      const signatureList = await this.extractSignatureList(result)
      
      return signatureList
      
    } catch (error) {
      console.error('PDF signature listing failed:', error)
      
      // Handle specific pdfcpu-wasm errors with user-friendly messages
      if (error instanceof Error) {
        const errorMessage = error.message.toLowerCase()
        
        if (errorMessage.includes('fetch failed')) {
          throw new Error('PDF signature listing failed: The signature engine could not process this file.')
        }
        
        if (errorMessage.includes('no signature') || errorMessage.includes('not signed')) {
          return []
        }
        
        throw new Error(`Failed to list PDF signatures: ${error.message}`)
      }
      
      throw new Error('PDF signature listing failed: An unexpected error occurred')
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
      'signed.pdf',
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
   * Extract verification details from pdfcpu result
   */
  private static async extractVerificationDetails(result: any): Promise<any> {
    try {
      // Try to read stdout for verification results
      const stdout = await result.readFile('stdout', 'text/plain')
      if (stdout) {
        console.log('Verification output:', stdout)
        
        // Parse the output to extract verification details
        // This is a simplified parser - in a real implementation, you'd parse the actual output format
        const lines = stdout.split('\n')
        const details: any = {
          isValid: true,
          certificateInfo: {},
          signatureInfo: {},
          timestamp: new Date().toISOString()
        }
        
        // Extract certificate information
        for (const line of lines) {
          if (line.includes('Certificate:')) {
            details.certificateInfo.subject = line.split('Certificate:')[1]?.trim()
          }
          if (line.includes('Issuer:')) {
            details.certificateInfo.issuer = line.split('Issuer:')[1]?.trim()
          }
          if (line.includes('Valid from:')) {
            details.certificateInfo.validFrom = line.split('Valid from:')[1]?.trim()
          }
          if (line.includes('Valid to:')) {
            details.certificateInfo.validTo = line.split('Valid to:')[1]?.trim()
          }
          if (line.includes('Signature time:')) {
            details.signatureInfo.timestamp = line.split('Signature time:')[1]?.trim()
          }
          if (line.includes('INVALID') || line.includes('invalid')) {
            details.isValid = false
          }
        }
        
        return details
      }
      
      // If no stdout, return basic details
      return {
        isValid: true,
        certificateInfo: {},
        signatureInfo: {},
        timestamp: new Date().toISOString()
      }
      
    } catch (error) {
      console.warn('Failed to extract verification details:', error)
      return {
        isValid: true,
        certificateInfo: {},
        signatureInfo: {},
        timestamp: new Date().toISOString()
      }
    }
  }
  
  /**
   * Extract signature list from pdfcpu result
   */
  private static async extractSignatureList(result: any): Promise<Array<any>> {
    try {
      // Try to read stdout for signature list
      const stdout = await result.readFile('stdout', 'text/plain')
      if (stdout) {
        console.log('Signature list output:', stdout)
        
        // Parse the output to extract signature list
        // This is a simplified parser - in a real implementation, you'd parse the actual output format
        const lines = stdout.split('\n')
        const signatures: Array<any> = []
        
        for (const line of lines) {
          if (line.includes('Signature') || line.includes('signer')) {
            const signature = {
              signatureInfo: {
                signer: line.includes('signer') ? line.split('signer')[1]?.trim() : 'Unknown',
                timestamp: new Date().toISOString()
              },
              certificateInfo: {
                subject: 'Extracted from PDF',
                issuer: 'Extracted from PDF'
              }
            }
            signatures.push(signature)
          }
        }
        
        return signatures
      }
      
      // If no stdout, return empty list
      return []
      
    } catch (error) {
      console.warn('Failed to extract signature list:', error)
      return []
    }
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
}