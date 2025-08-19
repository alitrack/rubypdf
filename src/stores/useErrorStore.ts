import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

export interface ErrorItem {
  id: string
  type: 'validation' | 'network' | 'processing' | 'system' | 'user'
  code?: string
  message: string
  details?: string
  timestamp: number
  severity: 'low' | 'medium' | 'high' | 'critical'
  resolved: boolean
  context?: {
    component?: string
    action?: string
    fileId?: string
    [key: string]: any
  }
  retryable?: boolean
  retryAction?: () => Promise<void>
}

interface ErrorState {
  // 错误列表
  errors: ErrorItem[]
  activeError: ErrorItem | null
  
  // 错误配置
  maxErrors: number
  autoResolveTimeout: number
  
  // 错误操作方法
  addError: (error: Omit<ErrorItem, 'id' | 'timestamp' | 'resolved'>) => void
  removeError: (id: string) => void
  resolveError: (id: string) => void
  setActiveError: (error: ErrorItem | null) => void
  clearErrors: () => void
  clearResolvedErrors: () => void
  
  // 错误重试
  retryError: (id: string) => Promise<void>
  
  // 错误统计
  getErrorCount: () => number
  getUnresolvedErrorCount: () => number
  getErrorsByType: (type: ErrorItem['type']) => ErrorItem[]
  getErrorsBySeverity: (severity: ErrorItem['severity']) => ErrorItem[]
  
  // 错误处理
  handleAsyncOperation: <T>(
    operation: () => Promise<T>,
    context: ErrorItem['context'],
    errorHandler?: (error: Error) => void
  ) => Promise<T>
}

export const useErrorStore = create<ErrorState>()(
  devtools(
    (set, get) => ({
      errors: [],
      activeError: null,
      maxErrors: 50,
      autoResolveTimeout: 30000, // 30秒后自动解决
      
      addError: (error) => set((state) => {
        const newError: ErrorItem = {
          ...error,
          id: Math.random().toString(36).substr(2, 9),
          timestamp: Date.now(),
          resolved: false,
        }
        
        // 限制错误数量
        const updatedErrors = [...state.errors, newError]
        if (updatedErrors.length > state.maxErrors) {
          updatedErrors.splice(0, updatedErrors.length - state.maxErrors)
        }
        
        // 设置自动解决
        if (error.severity !== 'critical') {
          setTimeout(() => {
            get().resolveError(newError.id)
          }, state.autoResolveTimeout)
        }
        
        return {
          errors: updatedErrors,
          activeError: state.activeError || newError,
        }
      }),
      
      removeError: (id) => set((state) => ({
        errors: state.errors.filter(error => error.id !== id),
        activeError: state.activeError?.id === id ? null : state.activeError,
      })),
      
      resolveError: (id) => set((state) => ({
        errors: state.errors.map(error => 
          error.id === id ? { ...error, resolved: true } : error
        ),
        activeError: state.activeError?.id === id ? null : state.activeError,
      })),
      
      setActiveError: (error) => set({ activeError: error }),
      
      clearErrors: () => set({
        errors: [],
        activeError: null,
      }),
      
      clearResolvedErrors: () => set((state) => ({
        errors: state.errors.filter(error => !error.resolved),
        activeError: state.activeError?.resolved ? null : state.activeError,
      })),
      
      retryError: async (id) => {
        const error = get().errors.find(e => e.id === id)
        if (error?.retryable && error.retryAction) {
          try {
            await error.retryAction()
            get().resolveError(id)
          } catch (retryError) {
            get().addError({
              type: 'system',
              message: `重试失败: ${error.message}`,
              details: retryError instanceof Error ? retryError.message : String(retryError),
              severity: 'high',
              context: error.context,
              retryable: true,
              retryAction: error.retryAction,
            })
          }
        }
      },
      
      getErrorCount: () => get().errors.length,
      
      getUnresolvedErrorCount: () => get().errors.filter(error => !error.resolved).length,
      
      getErrorsByType: (type) => get().errors.filter(error => error.type === type),
      
      getErrorsBySeverity: (severity) => get().errors.filter(error => error.severity === severity),
      
      handleAsyncOperation: async (operation, context, errorHandler) => {
        try {
          return await operation()
        } catch (error) {
          const errorObj = error instanceof Error ? error : new Error(String(error))
          
          // 确定错误类型和严重性
          let errorType: ErrorItem['type'] = 'system'
          let severity: ErrorItem['severity'] = 'medium'
          
          if (errorObj.name === 'NetworkError' || errorObj.message.includes('network')) {
            errorType = 'network'
            severity = 'high'
          } else if (errorObj.name === 'ValidationError') {
            errorType = 'validation'
            severity = 'low'
          } else if (errorObj.message.includes('processing') || errorObj.message.includes('PDF')) {
            errorType = 'processing'
            severity = 'medium'
          }
          
          // 添加错误到 store
          get().addError({
            type: errorType,
            code: errorObj.name,
            message: errorObj.message,
            details: errorObj.stack,
            severity,
            context,
            retryable: errorType === 'network' || errorType === 'processing',
          })
          
          // 调用自定义错误处理器
          if (errorHandler) {
            errorHandler(errorObj)
          }
          
          // 重新抛出错误
          throw errorObj
        }
      },
    }),
    {
      name: 'error-store',
    }
  )
)

// 错误处理工具函数
export const createErrorHandler = (
  context: ErrorItem['context'],
  severity: ErrorItem['severity'] = 'medium'
) => {
  const { addError } = useErrorStore.getState()
  
  return (error: Error, customMessage?: string) => {
    addError({
      type: 'system',
      message: customMessage || error.message,
      details: error.stack,
      severity,
      context,
    })
  }
}

// 预定义的错误处理器
export const handlePDFError = createErrorHandler(
  { component: 'PDFService' },
  'high'
)

export const handleUploadError = createErrorHandler(
  { component: 'FileUpload' },
  'medium'
)

export const handleOCRError = createErrorHandler(
  { component: 'OCRService' },
  'medium'
)