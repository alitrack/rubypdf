import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { ErrorBoundary } from './components/ErrorBoundary'
import Layout from './components/Layout'
import Home from './pages/Home'
import MergePDF from './pages/MergePDF'
import SplitPDF from './pages/SplitPDF'
import ConvertToImage from './pages/ConvertToImage'
import ImageToPDF from './pages/ImageToPDF'
import OCR from './pages/OCR'
import CompressPDF from './pages/CompressPDF'
import RotatePDF from './pages/RotatePDF'
import WatermarkPDF from './pages/WatermarkPDF'
import EncryptPDF from './pages/EncryptPDF'
import ManageAnnotations from './pages/ManageAnnotations'
import ManageAttachments from './pages/ManageAttachments'
import ManageTrim from './pages/ManageTrim'

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <div className="min-h-screen bg-gray-50">
          <Layout>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/merge" element={<MergePDF />} />
              <Route path="/split" element={<SplitPDF />} />
              <Route path="/convert-to-image" element={<ConvertToImage />} />
              <Route path="/image-to-pdf" element={<ImageToPDF />} />
              <Route path="/ocr" element={<OCR />} />
              <Route path="/compress" element={<CompressPDF />} />
              <Route path="/rotate" element={<RotatePDF />} />
              <Route path="/watermark" element={<WatermarkPDF />} />
              <Route path="/encrypt" element={<EncryptPDF />} />
              <Route path="/annotations" element={<ManageAnnotations />} />
              <Route path="/attachments" element={<ManageAttachments />} />
              <Route path="/trim" element={<ManageTrim />} />
            </Routes>
          </Layout>
          <Toaster position="top-right" />
        </div>
      </Router>
    </ErrorBoundary>
  )
}

export default App