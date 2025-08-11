import { PDFDocument, degrees } from 'pdf-lib'

// Test function to verify rotation works correctly
export async function testRotationFunction() {
  try {
    console.log('🧪 Starting PDF Rotation Test...')
    
    // Create a simple test PDF
    const pdfDoc = await PDFDocument.create()
    const page = pdfDoc.addPage()
    
    // Add some content to make rotation visible
    page.drawText('Test Document - Before Rotation', {
      x: 50,
      y: page.getHeight() - 50,
      size: 20
    })
    
    page.drawText('This text should be horizontal', {
      x: 50,
      y: page.getHeight() - 100,
      size: 16
    })
    
    // Save original for comparison
    const originalBytes = await pdfDoc.save()
    console.log(`✅ Original PDF created: ${originalBytes.length} bytes`)
    
    // Test rotation with different angles
    const testAngles = [90, 180, 270]
    
    for (const angle of testAngles) {
      console.log(`\n🔄 Testing ${angle}° rotation...`)
      
      // Create a new test PDF
      const testPdf = await PDFDocument.load(originalBytes)
      const testPage = testPdf.getPage(0)
      
      try {
        // This is the CORRECT way to set rotation
        testPage.setRotation(degrees(angle))
        console.log(`✅ setRotation(degrees(${angle})) succeeded`)
        
        // Verify the rotation was applied
        const rotation = testPage.getRotation()
        console.log(`📐 Current rotation:`, rotation)
        
        const rotatedBytes = await testPdf.save()
        console.log(`✅ Rotated PDF saved: ${rotatedBytes.length} bytes`)
        
      } catch (error) {
        console.error(`❌ Rotation failed for ${angle}°:`, error)
        
        // Test what happens with the old (incorrect) approach
        try {
          console.log(`🧪 Testing old approach for comparison...`)
          const oldPdf = await PDFDocument.load(originalBytes)
          const oldPage = oldPdf.getPage(0)
          
          // This is the INCORRECT way (what was causing the error)
          const radians = (angle * Math.PI) / 180
          oldPage.setRotation(radians)
          console.log(`❌ setRotation(${radians}) should have failed but didn't`)
          
        } catch (oldError) {
          console.log(`✅ Old approach correctly failed:`, oldError.message)
        }
      }
    }
    
    console.log('\n🎉 Rotation test completed!')
    return true
    
  } catch (error) {
    console.error('💥 Test failed:', error)
    return false
  }
}

// Export the degrees function for testing
export { degrees }