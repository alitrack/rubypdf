import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

interface AppState {
  // 应用状态
  isDarkMode: boolean
  currentRoute: string
  sidebarOpen: boolean
  
  // 操作状态
  lastOperation: {
    type: string
    status: 'idle' | 'processing' | 'success' | 'error'
    message?: string
    timestamp?: number
  } | null
  
  // 设置方法
  setDarkMode: (dark: boolean) => void
  setCurrentRoute: (route: string) => void
  setSidebarOpen: (open: boolean) => void
  setLastOperation: (operation: AppState['lastOperation']) => void
  clearLastOperation: () => void
}

export const useAppStore = create<AppState>()(
  devtools(
    persist(
      (set, get) => ({
        isDarkMode: false,
        currentRoute: '/',
        sidebarOpen: true,
        lastOperation: null,
        
        setDarkMode: (dark) => set({ isDarkMode: dark }),
        setCurrentRoute: (route) => set({ currentRoute: route }),
        setSidebarOpen: (open) => set({ sidebarOpen: open }),
        setLastOperation: (operation) => set({ lastOperation: operation }),
        clearLastOperation: () => set({ lastOperation: null }),
      }),
      {
        name: 'app-storage',
        partialize: (state) => ({ 
          isDarkMode: state.isDarkMode,
          sidebarOpen: state.sidebarOpen 
        }),
      }
    ),
    {
      name: 'app-store',
    }
  )
)