import { PDFDocument, rgb as pdfRgb } from 'pdf-lib'
import forge from 'node-forge'
import CryptoJS from 'crypto-js'
import { PdfCpuEncryptionService } from './pdfCpuEncryptionService'
import { PdfCpuSignatureService } from './pdfCpuSignatureService'

export interface EncryptionOptions {
  password: string
  ownerPassword?: string
  algorithm?: 'AES-128' | 'AES-256'
  permissions?: {
    printing?: boolean
    modifying?: boolean
    copying?: boolean
    annotating?: boolean
    fillingForms?: boolean
    extracting?: boolean
    assembling?: boolean
  }
}

export interface DecryptionOptions {
  password: string
}

export interface DigitalSignatureOptions {
  certificate: string // PEM format
  privateKey: string // PEM format
  reason?: string
  location?: string
  contactInfo?: string
}

export class SecurityService {
  
  /**
   * Encrypt PDF with password protection using pdfcpu-wasm
   */
  static async encryptPDF(
    file: File, 
    options: EncryptionOptions
  ): Promise<Blob> {
    return await PdfCpuEncryptionService.encryptPDF(file, options)
  }
  
  /**
   * Decrypt password-protected PDF using pdfcpu-wasm
   */
  static async decryptPDF(
    file: File, 
    options: DecryptionOptions
  ): Promise<Blob> {
    return await PdfCpuEncryptionService.decryptPDF(file, options)
  }
  
  /**
   * Check if PDF is encrypted
   */
  static async isEncrypted(file: File): Promise<boolean> {
    return await PdfCpuEncryptionService.isEncrypted(file)
  }
  
  /**
   * Add digital signature to PDF using pdfcpu-wasm
   * Uses proper digital signature with certificate-based authentication
   */
  static async signPDF(
    file: File, 
    options: DigitalSignatureOptions
  ): Promise<Blob> {
    return await PdfCpuSignatureService.signPDF(file, options)
  }
  
  /**
   * Verify digital signature using pdfcpu-wasm
   */
  static async verifySignature(
    file: File,
    certificate?: string
  ): Promise<{ isValid: boolean; details: any }> {
    return await PdfCpuSignatureService.verifySignature(file)
  }
  
  /**
   * List digital signatures on PDF using pdfcpu-wasm
   */
  static async listSignatures(
    file: File
  ): Promise<Array<{ signatureInfo: any; certificateInfo: any }>> {
    return await PdfCpuSignatureService.listSignatures(file)
  }
  
  
  /**
   * Generate a self-signed certificate for testing
   */
  static generateSelfSignedCertificate(): { certificate: string; privateKey: string } {
    try {
      const keyPair = forge.pki.rsa.generateKeyPair(2048)
      const cert = forge.pki.createCertificate()
      
      cert.publicKey = keyPair.publicKey
      cert.serialNumber = '01'
      cert.validity.notBefore = new Date()
      cert.validity.notAfter = new Date()
      cert.validity.notAfter.setFullYear(cert.validity.notAfter.getFullYear() + 1)
      
      const attrs = [{
        name: 'commonName',
        value: 'RubyPDF Test Certificate'
      }, {
        name: 'countryName',
        value: 'US'
      }, {
        name: 'localityName',
        value: 'Test'
      }]
      
      cert.setSubject(attrs)
      cert.setIssuer(attrs)
      cert.sign(keyPair.privateKey, forge.md.sha256.create())
      
      return {
        certificate: forge.pki.certificateToPem(cert),
        privateKey: forge.pki.privateKeyToPem(keyPair.privateKey)
      }
    } catch (error) {
      console.error('Failed to generate certificate:', error)
      throw new Error('Failed to generate certificate')
    }
  }
  
  // Helper method for certificate generation only
  private static extractCertificateInfo(certificatePem: string): string {
    try {
      const cert = forge.pki.certificateFromPem(certificatePem)
      return {
        subject: cert.subject.attributes.map(attr => `${attr.name}: ${attr.value}`).join(', '),
        issuer: cert.issuer.attributes.map(attr => `${attr.name}: ${attr.value}`).join(', '),
        validFrom: cert.validity.notBefore.toLocaleString(),
        validTo: cert.validity.notAfter.toLocaleString()
      }.toString()
    } catch (error) {
      console.error('Failed to extract certificate info:', error)
      return 'Unknown Certificate'
    }
  }
}

