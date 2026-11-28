// Shapes of the JSON returned by the TindaTrack backend (see backend README).

export type Role = 'Owner' | 'Cashier'
export type PaymentType = 'Cash' | 'Utang'
export type UtangStatus = 'Unpaid' | 'Paid'

export interface User {
  userId: number
  fullName: string
  username: string
  role: Role
}

export interface LoginResponse {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: string
  user: User
}

export interface Product {
  productId: number
  productName: string
  price: number
  stockQty: number
  reorderLevel: number
}

export interface Customer {
  customerId: number
  customerName: string
  phoneNumber: string
}

export interface SaleItem {
  saleItemId: number
  saleId: number
  productId: number
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface Utang {
  utangId: number
  customerId: number
  saleId: number
  amountDue: number
  amountPaid: number
  dueDate: string
  status: UtangStatus
}

export interface Sale {
  saleId: number
  userId: number
  customerId: number | null
  saleDate: string
  paymentType: PaymentType
  totalAmount: number
  items?: SaleItem[]
  utang?: Utang | null
}

export interface TopProduct {
  productId: number
  productName: string
  quantitySold: number
  revenue: number
}

export interface ReportTotals {
  totalSales: number
  transactionCount: number
  cashSales: number
  utangSales: number
  topProducts: TopProduct[]
}

export interface DailyReport extends ReportTotals {
  date: string
}

export interface MonthlyReport extends ReportTotals {
  month: string
  dailyTotals: { date: string; totalSales: number; transactionCount: number }[]
}

/** Error body used by every endpoint (Lab 05 format). */
export interface ApiErrorBody {
  success: false
  statusCode: number
  message: string
  errors: string[]
  timestamp: string
}
