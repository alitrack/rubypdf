import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

export interface FileItem {
  id: string
  file: File
  name: string
  size: number
  type: string
  status: 'idle' | 'uploading' | 'processing' | 'completed' | 'error'
  selected?: boolean
  progress?: number
  error?: string
  result?: any
  metadata?: {
    totalPages?: number
    isEncrypted?: boolean
    [key: string]: any
  }
}

interface FileState {
  // 文件列表
  files: FileItem[]
  currentFiles: FileItem[] // 当前操作的文件
  
  // 文件操作状态
  isUploading: boolean
  isProcessing: boolean
  processingQueue: string[]
  
  // 文件操作方法
  addFiles: (files: File[]) => void
  removeFile: (id: string) => void
  clearFiles: () => void
  setCurrentFiles: (files: FileItem[]) => void
  updateFileStatus: (id: string, status: FileItem['status'], progress?: number, error?: string) => void
  updateFileMetadata: (id: string, metadata: FileItem['metadata']) => void
  updateFileResult: (id: string, result: any) => void
  addToQueue: (id: string) => void
  removeFromQueue: (id: string) => void
  setUploading: (uploading: boolean) => void
  setProcessing: (processing: boolean) => void
  
  // 文件选择方法
  selectFile: (id: string) => void
  selectFiles: (ids: string[]) => void
  deselectFile: (id: string) => void
  deselectAllFiles: () => void
  getSelectedFiles: () => FileItem[]
}

export const useFileStore = create<FileState>()(
  devtools(
    (set, get) => ({
      files: [],
      currentFiles: [],
      isUploading: false,
      isProcessing: false,
      processingQueue: [],
      
      addFiles: (files) => set((state) => {
        const newFiles = files.map(file => ({
          id: Math.random().toString(36).substr(2, 9),
          file,
          name: file.name,
          size: file.size,
          type: file.type,
          status: 'idle' as const,
        }))
        
        return {
          files: [...state.files, ...newFiles],
          currentFiles: [...state.currentFiles, ...newFiles],
        }
      }),
      
      removeFile: (id) => set((state) => ({
        files: state.files.filter(file => file.id !== id),
        currentFiles: state.currentFiles.filter(file => file.id !== id),
        processingQueue: state.processingQueue.filter(queueId => queueId !== id),
      })),
      
      clearFiles: () => set({
        files: [],
        currentFiles: [],
        processingQueue: [],
      }),
      
      setCurrentFiles: (files) => set({ currentFiles: files }),
      
      updateFileStatus: (id, status, progress, error) => set((state) => ({
        files: state.files.map(file => 
          file.id === id 
            ? { ...file, status, progress, error }
            : file
        ),
        currentFiles: state.currentFiles.map(file => 
          file.id === id 
            ? { ...file, status, progress, error }
            : file
        ),
      })),
      
      updateFileMetadata: (id, metadata) => set((state) => ({
        files: state.files.map(file => 
          file.id === id 
            ? { ...file, metadata: { ...file.metadata, ...metadata } }
            : file
        ),
        currentFiles: state.currentFiles.map(file => 
          file.id === id 
            ? { ...file, metadata: { ...file.metadata, ...metadata } }
            : file
        ),
      })),
      
      updateFileResult: (id, result) => set((state) => ({
        files: state.files.map(file => 
          file.id === id 
            ? { ...file, result }
            : file
        ),
        currentFiles: state.currentFiles.map(file => 
          file.id === id 
            ? { ...file, result }
            : file
        ),
      })),
      
      addToQueue: (id) => set((state) => ({
        processingQueue: [...state.processingQueue, id],
      })),
      
      removeFromQueue: (id) => set((state) => ({
        processingQueue: state.processingQueue.filter(queueId => queueId !== id),
      })),
      
      setUploading: (uploading) => set({ isUploading: uploading }),
      setProcessing: (processing) => set({ isProcessing: processing }),
      
      selectFile: (id) => set((state) => ({
        files: state.files.map(file => 
          file.id === id 
            ? { ...file, selected: true }
            : file
        ),
      })),
      
      selectFiles: (ids) => set((state) => ({
        files: state.files.map(file => 
          ids.includes(file.id)
            ? { ...file, selected: true }
            : file
        ),
      })),
      
      deselectFile: (id) => set((state) => ({
        files: state.files.map(file => 
          file.id === id 
            ? { ...file, selected: false }
            : file
        ),
      })),
      
      deselectAllFiles: () => set((state) => ({
        files: state.files.map(file => ({ ...file, selected: false })),
      })),
      
      getSelectedFiles: () => {
        const { files } = get()
        return files.filter(file => file.selected)
      },
    }),
    {
      name: 'file-store',
    }
  )
)