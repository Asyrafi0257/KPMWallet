import { useEffect, useMemo, useRef, useState, type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import * as XLSX from 'xlsx'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

type Section = 'Transactions' | 'Shift' | 'Settlements' | 'Items' | 'Settings'

const menu: { name: Section; icon: string }[] = [
  { name: 'Transactions', icon: '↗' },
  { name: 'Shift', icon: '◷' },
  { name: 'Settlements', icon: '▤' },
  { name: 'Items', icon: '▦' },
  { name: 'Settings', icon: '⚙' },
]

type TransactionRecord = {
  id: string
  shiftId: number | null
  items: Array<{ name: string; quantity: number; unitPrice: number; lineTotal: number }>
  payment: 'Cash' | 'QR'
  amount: number
  amountReceived: number
  changeAmount: number
  date: string
  dateKey: string
  status: string
}

type ApiTransaction = {
  transaction_id: number
  transaction_code: string | null
  payment: 'Cash' | 'QR'
  amount: number
  amount_received: number
  change_amount: number
  created_at: string
  shift?: { shift_id: number }
  items?: Array<{ name: string; quantity: number; unit_price: number; line_total: number }>
}

type ShiftRecord = {
  shift_id: number
  date: string
  start_shift: string | null
  end_shift: string | null
  starting_cash: number | string
  closing_cash: number | string | null
  shift_status: 'OPEN' | 'CLOSED'
  sales_summary: {
    starting_cash: number | string
    cash_sales: number | string
    qr_sales: number | string
    total_sales: number | string
    expected_cash: number | string
    closing_cash: number | string | null
    discrepancy: number | string | null
    transaction_count: number | string
  }
}

type SettlementRecord = {
  settlement_id: number
  settlement_date: string
  vendor_name: string | null
  amount: number
  transaction_count: number
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED'
  bank_reference: string | null
  is_demo?: boolean
}

type SettlementResponse = {
  summary: { total: number; pending: number; processing: number; completed: number }
  settlements: SettlementRecord[]
}

type NotificationPreferences = {
  pendingVerifications: boolean
  helpCentreTickets: boolean
  flaggedWithdrawals: boolean
  bapDistributionCompletion: boolean
}

type VendorNotification = { id: string; title: string; message: string; section: Section; kind: 'warning' | 'info'; targetItemId?: number }

const defaultNotificationPreferences: NotificationPreferences = {
  pendingVerifications: true,
  helpCentreTickets: true,
  flaggedWithdrawals: true,
  bapDistributionCompletion: true,
}

const notificationPreferenceOptions: { key: keyof NotificationPreferences; label: string }[] = [
  { key: 'pendingVerifications', label: 'Pending verifications' },
  { key: 'helpCentreTickets', label: 'New Help Centre tickets' },
  { key: 'flaggedWithdrawals', label: 'Flagged withdrawals' },
  { key: 'bapDistributionCompletion', label: 'BAP distribution completion' },
]

type MenuItem = { id: number; name: string; quantity: number; unitPrice: number; category: string; notes: string; status: string; aidEligible: boolean }

function mapMenuItem(item: { item_id: number; name: string; stock: number; price: number; category: string; description: string | null; is_active: boolean; is_aid_eligible: boolean }): MenuItem {
  const quantity = Number(item.stock)
  return { id: item.item_id, name: item.name, quantity, unitPrice: Number(item.price), category: item.category ?? '', notes: item.description ?? '', status: item.is_active ? 'Active' : 'Inactive', aidEligible: Boolean(item.is_aid_eligible) }
}

function Icon({ children }: { children: string }) { return <span className="icon" aria-hidden="true">{children}</span> }
function matchesSearch(value: string, terms: string[]) {
  const normalized = value.toLowerCase()
  return terms.every((term) => normalized.includes(term))
}

function formatShiftDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('ms-MY')
}

function dateKeyOffset(offsetDays: number) {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatShiftTime(value: string | null) {
  if (!value) return '–'
  return value.slice(0, 5)
}

function formatShiftMoney(value: number | string | null) {
  return value == null ? '–' : `RM ${Number(value).toFixed(2)}`
}

function useAutoDismissMessage<T extends string | boolean>(message: T, emptyValue: T, setMessage: Dispatch<SetStateAction<T>>) {
  useEffect(() => {
    if (message === emptyValue) return
    const timer = window.setTimeout(() => setMessage(emptyValue), 10_000)
    return () => window.clearTimeout(timer)
  }, [message, emptyValue, setMessage])
}

function getJwtExpiryMs(token: string) {
  try {
    const encodedPayload = token.split('.')[1]
    if (!encodedPayload) return null
    const base64 = encodedPayload.replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(window.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))) as { exp?: number }
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null
  } catch {
    return null
  }
}

function PasswordVisibilityButton({ show, onClick, label }: { show: boolean; onClick: () => void; label: string }) {
  return <button className="password-toggle" type="button" onClick={onClick} aria-label={`${show ? 'Sembunyikan' : 'Tunjukkan'} ${label}`} aria-pressed={show}><svg viewBox="0 0 24 24" aria-hidden="true">{!show ? <><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.7 4.2 9.5 6-.3.8-1.1 1.9-2.4 3"/><path d="M6.2 6.2C3.9 7.6 2.8 9.5 2.5 11c.8 1.8 4.3 6 9.5 6 1.1 0 2.1-.2 3-.5"/></> : <><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="3"/></>}</svg></button>
}

function App() {
  const [loggedIn, setLoggedIn] = useState(() => Boolean(sessionStorage.getItem('bapay_access_token')))
  const [section, setSection] = useState<Section>('Transactions')
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [recoveryOpen, setRecoveryOpen] = useState(false)
  const [recoveryStep, setRecoveryStep] = useState<'email' | 'otp' | 'password'>('email')
  const [recoveryOtp, setRecoveryOtp] = useState('')
  const [recoveryPassword, setRecoveryPassword] = useState('')
  const [recoveryConfirm, setRecoveryConfirm] = useState('')
  const [showRecoveryPassword, setShowRecoveryPassword] = useState(false)
  const [showRecoveryConfirm, setShowRecoveryConfirm] = useState(false)
  const [recoveryError, setRecoveryError] = useState('')
  const [recoveryLoading, setRecoveryLoading] = useState(false)
  const [otpTimeLeft, setOtpTimeLeft] = useState(300)
  useEffect(() => {
    if (!recoveryOpen || recoveryStep !== 'otp' || otpTimeLeft <= 0) return
    const timer = window.setTimeout(() => setOtpTimeLeft((time) => Math.max(0, time - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [recoveryOpen, recoveryStep, otpTimeLeft])
  const [loginError, setLoginError] = useState('')
  const [loginSuccess, setLoginSuccess] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const [accountName, setAccountName] = useState(() => sessionStorage.getItem('bapay_account_name') ?? 'SKSB Bookstore Sdn Bhd')
  const [schoolName, setSchoolName] = useState(() => localStorage.getItem('bapay_school_name') ?? 'Sekolah Kebangsaan Seri Bestari')
  const [vendorBusinessName, setVendorBusinessName] = useState('')
  const [vendorEmail, setVendorEmail] = useState('')
  const [vendorPhone, setVendorPhone] = useState('')
  const [vendorInfoSaving, setVendorInfoSaving] = useState(false)
  const [vendorInfoMessage, setVendorInfoMessage] = useState('')
  const [vendorInfoError, setVendorInfoError] = useState('')
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const notificationWrapRef = useRef<HTMLDivElement>(null)
  const [notificationTargetItemId, setNotificationTargetItemId] = useState<number | null>(null)
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('bapay_read_notifications') ?? '[]') as string[] } catch { return [] }
  })
  const [loginStep, setLoginStep] = useState<'email' | 'password'>('email')
  const [query, setQuery] = useState('')
  const [transactions, setTransactions] = useState<TransactionRecord[]>([])
  const [transactionsLoading, setTransactionsLoading] = useState(false)
  const [transactionsError, setTransactionsError] = useState('')
  const [transactionRefreshKey, setTransactionRefreshKey] = useState(0)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [status, setStatus] = useState('All Statuses')
  const [settlementTab, setSettlementTab] = useState('All')
  const [settlements, setSettlements] = useState<SettlementRecord[]>([])
  const [settlementSummary, setSettlementSummary] = useState<SettlementResponse['summary']>({ total: 0, pending: 0, processing: 0, completed: 0 })
  const [settlementsLoading, setSettlementsLoading] = useState(false)
  const [settlementsLoaded, setSettlementsLoaded] = useState(false)
  const [settlementsError, setSettlementsError] = useState('')
  const [settlementRefreshKey, setSettlementRefreshKey] = useState(0)
  const [settlementStartDate, setSettlementStartDate] = useState('')
  const [settlementEndDate, setSettlementEndDate] = useState('')
  const [items, setItems] = useState<MenuItem[]>([])
  const [itemsLoading, setItemsLoading] = useState(false)
  const [itemRefreshKey, setItemRefreshKey] = useState(0)
  const [importError, setImportError] = useState('')
  const [importSuccess, setImportSuccess] = useState('')
  const [importLoading, setImportLoading] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null)
  const [itemSaving, setItemSaving] = useState(false)
  const [newName, setNewName] = useState('')
  const [newQuantity, setNewQuantity] = useState('1')
  const [newUnitPrice, setNewUnitPrice] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [newNotes, setNewNotes] = useState('')
  const [newAidEligible, setNewAidEligible] = useState(false)
  const [shifts, setShifts] = useState<ShiftRecord[]>([])
  const [selectedShift, setSelectedShift] = useState<ShiftRecord | null>(null)
  const [shiftsLoading, setShiftsLoading] = useState(false)
  const [shiftsError, setShiftsError] = useState('')
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultNotificationPreferences)
  const [preferencesLoading, setPreferencesLoading] = useState(false)
  const [preferencesSaving, setPreferencesSaving] = useState(false)
  const [preferencesMessage, setPreferencesMessage] = useState('')
  const [preferencesError, setPreferencesError] = useState('')

  const vendorNotifications = useMemo<VendorNotification[]>(() => {
    const stockAlerts = items.filter((item) => item.quantity <= 5).map((item) => ({
      id: `stock-${item.id}-${item.quantity}`,
      title: item.quantity === 0 ? `Stok habis: ${item.name}` : `Stok hampir habis: ${item.name}`,
      message: item.quantity === 0 ? 'Item ini tiada stok.' : `Baki stok tinggal ${item.quantity}.`,
      section: 'Items' as Section,
      kind: 'warning' as const,
      targetItemId: item.id,
    }))
    const openShift = shifts.find((shift) => shift.shift_status === 'OPEN')
    const shiftAlerts: VendorNotification[] = openShift ? [{ id: `shift-${openShift.shift_id}`, title: 'Shift masih terbuka', message: 'Pastikan shift ditutup selepas operasi selesai.', section: 'Shift', kind: 'info' }] : []
    const settlementAlerts: VendorNotification[] = settlements.filter((settlement) => !settlement.is_demo && settlement.status !== 'COMPLETED').map((settlement) => ({
      id: `settlement-${settlement.settlement_id}-${settlement.status}`,
      title: `Settlement ${settlement.status.toLowerCase()}`,
      message: `RM ${Number(settlement.amount).toFixed(2)} · ${settlement.transaction_count} transaksi`,
      section: 'Settlements',
      kind: 'info' as const,
    }))
    return [...stockAlerts, ...shiftAlerts, ...settlementAlerts]
  }, [items, settlements, shifts])
  const unreadNotificationCount = vendorNotifications.filter((notification) => !readNotificationIds.includes(notification.id)).length
  const unreadNotifications = vendorNotifications.filter((notification) => !readNotificationIds.includes(notification.id))

  useEffect(() => {
    if (!notificationOpen) return
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!notificationWrapRef.current?.contains(event.target as Node)) setNotificationOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [notificationOpen])

  useEffect(() => {
    if (section !== 'Items' || notificationTargetItemId === null) return
    const frame = window.requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>(`[data-item-id="${notificationTargetItemId}"]`)
      row?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
    const timer = window.setTimeout(() => setNotificationTargetItemId(null), 3500)
    return () => { window.cancelAnimationFrame(frame); window.clearTimeout(timer) }
  }, [notificationTargetItemId, section])

  useEffect(() => {
    if (!notificationOpen || settlementsLoaded || settlementsLoading) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    const headers = { Authorization: `Bearer ${token}` }
    setSettlementsLoading(true)
    fetch(`${API_BASE_URL}/settlement/sync`, { method: 'POST', headers })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load settlement notifications.')
        const result = await fetch(`${API_BASE_URL}/settlement`, { headers })
        if (!result.ok) throw new Error('Unable to load settlement notifications.')
        return result.json() as Promise<SettlementResponse>
      })
      .then((data) => { if (active) { setSettlements(data.settlements ?? []); setSettlementSummary(data.summary ?? { total: 0, pending: 0, processing: 0, completed: 0 }); setSettlementsLoaded(true) } })
      .catch(() => { if (active) setSettlementsLoaded(true) })
      .finally(() => { if (active) setSettlementsLoading(false) })
    return () => { active = false }
  }, [notificationOpen, settlementsLoaded, settlementsLoading])

  function markNotificationsRead() {
    const ids = vendorNotifications.map((notification) => notification.id)
    const next = [...new Set([...readNotificationIds, ...ids])]
    localStorage.setItem('bapay_read_notifications', JSON.stringify(next))
    setReadNotificationIds(next)
  }

  function markNotificationRead(notificationId: string) {
    if (readNotificationIds.includes(notificationId)) return
    const next = [...readNotificationIds, notificationId]
    localStorage.setItem('bapay_read_notifications', JSON.stringify(next))
    setReadNotificationIds(next)
  }

  useAutoDismissMessage(loginError, '', setLoginError)
  useAutoDismissMessage(loginSuccess, '', setLoginSuccess)
  useAutoDismissMessage(recoveryError, '', setRecoveryError)
  useAutoDismissMessage(transactionsError, '', setTransactionsError)
  useAutoDismissMessage(shiftsError, '', setShiftsError)
  useAutoDismissMessage(importError, '', setImportError)
  useAutoDismissMessage(importSuccess, '', setImportSuccess)
  useAutoDismissMessage(preferencesError, '', setPreferencesError)
  useAutoDismissMessage(preferencesMessage, '', setPreferencesMessage)
  useAutoDismissMessage(vendorInfoError, '', setVendorInfoError)
  useAutoDismissMessage(vendorInfoMessage, '', setVendorInfoMessage)
  useAutoDismissMessage(settlementsError, '', setSettlementsError)

  useEffect(() => {
    if (!loggedIn) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    setShiftsLoading(true)
    setShiftsError('')
    fetch(`${API_BASE_URL}/shift`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Tidak dapat memuatkan rekod shift.')
        return response.json() as Promise<ShiftRecord[]>
      })
      .then((data) => { if (active) setShifts(Array.isArray(data) ? data : []) })
      .catch((error: unknown) => { if (active) setShiftsError(error instanceof Error ? error.message : 'Tidak dapat memuatkan rekod shift.') })
      .finally(() => { if (active) setShiftsLoading(false) })
    return () => { active = false }
  }, [loggedIn])

  useEffect(() => {
    if (!loggedIn || section !== 'Settlements') return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    setSettlementsLoading(true)
    setSettlementsLoaded(false)
    setSettlementsError('')
    const headers = { Authorization: `Bearer ${token}` }
    fetch(`${API_BASE_URL}/settlement/sync`, { method: 'POST', headers })
      .then(async (syncResponse) => {
        if (!syncResponse.ok) throw new Error('Tidak dapat mengira settlement yang matang.')
        const response = await fetch(`${API_BASE_URL}/settlement`, { headers })
        if (!response.ok) throw new Error('Tidak dapat memuatkan settlement.')
        return response.json() as Promise<SettlementResponse>
      })
      .then((data) => {
        if (!active) return
        setSettlements(Array.isArray(data.settlements) ? data.settlements : [])
        setSettlementSummary(data.summary ?? { total: 0, pending: 0, processing: 0, completed: 0 })
      })
      .catch((error: unknown) => { if (active) setSettlementsError(error instanceof Error ? error.message : 'Tidak dapat memuatkan settlement.') })
      .finally(() => { if (active) { setSettlementsLoading(false); setSettlementsLoaded(true) } })
    return () => { active = false }
  }, [loggedIn, section, settlementRefreshKey])

  useEffect(() => {
    if (!loggedIn) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) {
      setLoggedIn(false)
      return
    }

    const expiresAt = getJwtExpiryMs(token)
      ?? Number(sessionStorage.getItem('bapay_token_expires_at'))
    const expireSession = () => {
      sessionStorage.removeItem('bapay_access_token')
      sessionStorage.removeItem('bapay_token_expires_at')
      sessionStorage.removeItem('bapay_account_name')
      setLoggedIn(false)
      setPassword('')
      setLoginStep('email')
      setLoginError('Sesi anda telah tamat. Sila log masuk semula.')
    }

    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      expireSession()
      return
    }

    const timer = window.setTimeout(expireSession, expiresAt - Date.now())
    return () => window.clearTimeout(timer)
  }, [loggedIn])

  useEffect(() => {
    if (!loggedIn) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    setPreferencesLoading(true)
    setPreferencesError('')
    fetch(`${API_BASE_URL}/users/me/notification-preferences`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load notification preferences.')
        return response.json() as Promise<{ preferences: Partial<NotificationPreferences> }>
      })
      .then((data) => { if (active) setPreferences({ ...defaultNotificationPreferences, ...data.preferences }) })
      .catch((error: unknown) => { if (active) setPreferencesError(error instanceof Error ? error.message : 'Unable to load notification preferences.') })
      .finally(() => { if (active) setPreferencesLoading(false) })
    return () => { active = false }
  }, [loggedIn])

  useEffect(() => {
    if (!loggedIn) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    setTransactionsLoading(true)
    setTransactionsError('')
    fetch(`${API_BASE_URL}/transaction/history?period=all`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load transactions from the database.')
        return response.json() as Promise<ApiTransaction[]>
      })
      .then((data) => {
        if (!active) return
        const records = Array.isArray(data) ? data.map((transaction) => {
          const createdAt = new Date(transaction.created_at)
          const dateKey = `${createdAt.getFullYear()}-${String(createdAt.getMonth() + 1).padStart(2, '0')}-${String(createdAt.getDate()).padStart(2, '0')}`
          return {
            id: transaction.transaction_code || String(transaction.transaction_id),
            shiftId: transaction.shift?.shift_id ?? null,
            items: (transaction.items ?? []).map((item) => ({ name: item.name, quantity: Number(item.quantity), unitPrice: Number(item.unit_price), lineTotal: Number(item.line_total) })),
            payment: transaction.payment,
            amount: Number(transaction.amount),
            amountReceived: Number(transaction.amount_received),
            changeAmount: Number(transaction.change_amount),
            date: createdAt.toLocaleString('en-MY'),
            dateKey,
            status: 'Completed',
          }
        }) : []
        setTransactions(records)
        setLastUpdatedAt(new Date())
      })
      .catch((error: unknown) => {
        if (active) setTransactionsError(error instanceof Error ? error.message : 'Unable to load transactions.')
      })
      .finally(() => { if (active) setTransactionsLoading(false) })
    return () => { active = false }
  }, [loggedIn, transactionRefreshKey])

  useEffect(() => {
    if (!loggedIn) {
      setProfileImageUrl(null)
      return
    }
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    fetch(`${API_BASE_URL}/users/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load vendor profile')
        return response.json()
      })
      .then((profile) => {
        if (!active) return
        const businessName = profile.vendor_name || profile.username || ''
        setVendorBusinessName(businessName)
        setVendorEmail(profile.email || '')
        setVendorPhone(profile.phone_number || '')
        setSchoolName(profile.school_name || '')
        if (businessName) {
          setAccountName(businessName)
          sessionStorage.setItem('bapay_account_name', businessName)
        }
        if (!profile.profile_image_url) return
        const imageUrl = /^https?:\/\//i.test(profile.profile_image_url)
          ? profile.profile_image_url
          : `${API_BASE_URL.replace(/\/$/, '')}${profile.profile_image_url.startsWith('/') ? '' : '/'}${profile.profile_image_url}`
        setProfileImageUrl(imageUrl)
      })
      .catch(() => { if (active) setProfileImageUrl(null) })
    return () => { active = false }
  }, [loggedIn])

  useEffect(() => {
    if (!loggedIn) {
      setItems([])
      setItemsLoading(false)
      return
    }
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    setItemsLoading(true)
    fetch(`${API_BASE_URL}/items/manage`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Tidak dapat memuatkan item daripada sistem.')
        return response.json()
      })
      .then((data: unknown) => { if (active && Array.isArray(data)) setItems(data.map(mapMenuItem)) })
      .catch((error: unknown) => { if (active) setImportError(error instanceof Error ? error.message : 'Tidak dapat memuatkan item.') })
      .finally(() => { if (active) setItemsLoading(false) })
    return () => { active = false }
  }, [itemRefreshKey, loggedIn])

  const filteredTransactions = useMemo(() => transactions.filter((row) => {
    const formattedAmount = row.amount.toFixed(2)
    const itemSearch = row.items.map((item) => `${item.name} ${item.quantity} ${item.unitPrice} ${item.lineTotal}`).join(' ')
    const matches = matchesSearch(`${row.id} ${row.shiftId ?? ''} ${row.payment} ${itemSearch} ${row.amount} ${formattedAmount} ${row.amountReceived} ${row.changeAmount} ${row.date} ${row.status}`, [query.trim().toLowerCase()].filter(Boolean))
    const afterStart = !startDate || row.dateKey >= startDate
    const beforeEnd = !endDate || row.dateKey <= endDate
    return matches && afterStart && beforeEnd && (status === 'All Statuses' || row.status === status)
  }), [endDate, query, startDate, status, transactions])
  const filteredItems = useMemo(() => items.filter((item) => {
    const matches = matchesSearch(`${item.name} ${item.quantity} ${item.unitPrice} ${item.category} ${item.notes} ${item.status}`, [query.trim().toLowerCase()].filter(Boolean))
    return matches && (status === 'All Status' || item.status === status)
  }), [items, query, status])

  const showingDemoSettlements = settlementsLoaded && settlements.length === 0 && !settlementsLoading && !settlementsError
  const demoSettlements = useMemo<SettlementRecord[]>(() => [
    { settlement_id: -1, settlement_date: dateKeyOffset(0), vendor_name: vendorBusinessName || accountName, amount: 128.5, transaction_count: 8, status: 'PENDING', bank_reference: null, is_demo: true },
    { settlement_id: -2, settlement_date: dateKeyOffset(-1), vendor_name: vendorBusinessName || accountName, amount: 346.2, transaction_count: 17, status: 'PROCESSING', bank_reference: 'DEMO-TRF-2048', is_demo: true },
    { settlement_id: -3, settlement_date: dateKeyOffset(-3), vendor_name: vendorBusinessName || accountName, amount: 92.75, transaction_count: 5, status: 'COMPLETED', bank_reference: 'DEMO-TRF-1931', is_demo: true },
  ], [accountName, vendorBusinessName])
  const displayedSettlements = showingDemoSettlements ? demoSettlements : settlements
  const displayedSettlementSummary = showingDemoSettlements
    ? demoSettlements.reduce((summary, settlement) => {
      summary.total += settlement.amount
      if (settlement.status === 'PENDING') summary.pending += settlement.amount
      if (settlement.status === 'PROCESSING') summary.processing += settlement.amount
      if (settlement.status === 'COMPLETED') summary.completed += settlement.amount
      return summary
    }, { total: 0, pending: 0, processing: 0, completed: 0 })
    : settlementSummary

  const filteredSettlements = useMemo(() => displayedSettlements.filter((settlement) => {
    const date = String(settlement.settlement_date).slice(0, 10)
    const searchTerms = [query.trim().toLowerCase()].filter(Boolean)
    const id = settlement.is_demo ? `DEMO-${String(Math.abs(settlement.settlement_id)).padStart(3, '0')}` : settlement.settlement_id
    const matches = matchesSearch(`${id} ${settlement.vendor_name ?? ''} ${settlement.bank_reference ?? ''} ${settlement.amount} ${settlement.status}`, searchTerms)
    const matchesStatus = settlementTab === 'All' || settlement.status.toLowerCase() === settlementTab.toLowerCase()
    return matches && matchesStatus && (!settlementStartDate || date >= settlementStartDate) && (!settlementEndDate || date <= settlementEndDate)
  }), [displayedSettlements, query, settlementEndDate, settlementStartDate, settlementTab])

  const exportCsv = () => {
    const rows = section === 'Items' ? filteredItems : filteredTransactions.map((row) => ({
      transaction_code: row.id,
      shift_id: row.shiftId ?? '',
      payment: row.payment,
      items: row.items.map((item) => `${item.name} x ${item.quantity} @ RM ${item.unitPrice.toFixed(2)}`).join('; '),
      amount: row.amount.toFixed(2),
      amount_received: row.amountReceived.toFixed(2),
      change_amount: row.changeAmount.toFixed(2),
      created_at: row.date,
      status: row.status,
    }))
    if (!rows.length) return
    const encode = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const csv = [Object.keys(rows[0]).map(encode).join(','), ...rows.map((row) => Object.values(row).map(encode).join(','))].join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    link.download = `${section.toLowerCase()}-e-bap.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const exportSettlementsCsv = () => {
    if (!filteredSettlements.length) return
    const rows = filteredSettlements.map((settlement) => ({
      settlement_id: settlement.settlement_id,
      settlement_date: settlement.settlement_date,
      vendor: settlement.vendor_name ?? vendorBusinessName,
      amount: settlement.amount.toFixed(2),
      transactions: settlement.transaction_count,
      status: settlement.status,
      bank_reference: settlement.bank_reference ?? '',
      record_type: settlement.is_demo ? 'DEMO - not a real payment' : 'Actual',
    }))
    const csv = [Object.keys(rows[0]).join(','), ...rows.map((row) => Object.values(row).join(','))].join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    link.download = 'settlements-e-bap.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const importExcel = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImportError('')
    setImportSuccess('')
    setImportLoading(true)
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      if (!sheet) throw new Error('Fail Excel tidak mengandungi helaian item.')
      const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, range: 0, defval: '' })
      const headerIndex = rawRows.findIndex((row) => row.some((cell) => String(cell).trim().toLowerCase() === 'nama item'))
      if (headerIndex < 0) throw new Error('Tidak jumpa baris tajuk Nama Item dalam fail Excel.')
      const headers = rawRows[headerIndex].map((cell) => String(cell).trim().toLowerCase())
      const column = (...candidates: string[]) => headers.findIndex((header) => candidates.includes(header))
      const nameCol = column('nama item', 'name')
      const quantityCol = column('kuantiti stok', 'kuantiti item', 'quantity', 'stock')
      const priceCol = column('harga seunit (rm)', 'harga seunit', 'unit price', 'price')
      const categoryCol = column('kategori', 'category')
      const notesCol = column('catatan (jika ada)', 'catatan', 'notes', 'description')
      if ([nameCol, quantityCol, priceCol].some((index) => index < 0)) throw new Error('Fail perlu mempunyai lajur Nama Item, Kuantiti Stok dan Harga Seunit (RM).')
      const imported = rawRows.slice(headerIndex + 1).flatMap((row, index) => {
        const name = String(row[nameCol] ?? '').trim()
        if (!name) return []
        const quantityCell = String(row[quantityCol] ?? '').trim()
        const quantity = quantityCell === '-' || quantityCell === '' ? 0 : Number(quantityCell.replace(/,/g, ''))
        const priceCell = String(row[priceCol] ?? '').trim()
        const unitPrice = Number(priceCell.replace(/,/g, ''))
        if (!Number.isInteger(quantity) || quantity < 0 || !priceCell || !Number.isFinite(unitPrice) || unitPrice < 0) throw new Error(`Kuantiti atau harga tidak sah pada baris Excel ${headerIndex + index + 2}.`)
        return [{ name, stock: quantity, price: unitPrice, category: String(row[categoryCol] ?? '').trim(), description: String(row[notesCol] ?? '').trim() }]
      })
      if (!imported.length) throw new Error('Fail Excel tiada baris item untuk diimport.')
      const token = sessionStorage.getItem('bapay_access_token')
      if (!token) throw new Error('Sesi log masuk tamat. Sila log masuk semula.')
      const response = await fetch(`${API_BASE_URL}/items/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ items: imported }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(Array.isArray(result.message) ? result.message.join(', ') : result.message ?? 'Import tidak berjaya.')
      const refreshResponse = await fetch(`${API_BASE_URL}/items/manage`, { headers: { Authorization: `Bearer ${token}` } })
      if (!refreshResponse.ok) throw new Error('Item telah disimpan, tetapi senarai item gagal dimuat semula.')
      const currentItems = await refreshResponse.json()
      setItems(Array.isArray(currentItems) ? currentItems.map(mapMenuItem) : [])
      const addedCount = Number(result.added_count ?? imported.length)
      const skippedCount = Number(result.skipped_count ?? Math.max(imported.length - addedCount, 0))
      setImportSuccess(addedCount === 0
        ? `${skippedCount} item pendua telah diabaikan. Tiada item baharu ditambah.`
        : `${addedCount} item baharu berjaya ditambah${skippedCount ? `; ${skippedCount} item pendua diabaikan.` : '.'}`)
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Fail Excel tidak dapat dibaca.')
    } finally {
      setImportLoading(false)
    }
  }

  const openAddItem = () => {
    setEditingItem(null)
    setNewName('')
    setNewQuantity('1')
    setNewUnitPrice('')
    setNewCategory('')
    setNewNotes('')
    setNewAidEligible(false)
    setImportError('')
    setShowAdd(true)
  }

  const openEditItem = (item: MenuItem) => {
    setEditingItem(item)
    setNewName(item.name)
    setNewQuantity(String(item.quantity))
    setNewUnitPrice(String(item.unitPrice))
    setNewCategory(item.category)
    setNewNotes(item.notes)
    setNewAidEligible(item.aidEligible)
    setImportError('')
    setShowAdd(true)
  }

  const submitItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) { setImportError('Sesi log masuk tamat. Sila log masuk semula.'); return }
    setItemSaving(true)
    setImportError('')
    try {
      const response = await fetch(`${API_BASE_URL}/items${editingItem ? `/${editingItem.id}` : ''}`, {
        method: editingItem ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: newName.trim(),
          stock: Number(newQuantity),
          price: Number(newUnitPrice),
          category: newCategory.trim(),
          description: newNotes.trim(),
          is_aid_eligible: newAidEligible,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message ?? 'Item tidak berjaya disimpan.')
      const refreshResponse = await fetch(`${API_BASE_URL}/items/manage`, { headers: { Authorization: `Bearer ${token}` } })
      if (!refreshResponse.ok) throw new Error('Item disimpan tetapi senarai gagal dimuat semula.')
      const data = await refreshResponse.json()
      setItems(Array.isArray(data) ? data.map(mapMenuItem) : [])
      setImportSuccess(editingItem ? 'Item berjaya dikemas kini.' : 'Item berjaya ditambah.')
      setShowAdd(false)
      setEditingItem(null)
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Item tidak berjaya disimpan.')
    } finally {
      setItemSaving(false)
    }
  }

  const deleteItem = async (item: MenuItem) => {
    if (!window.confirm(`Padam item "${item.name}"?`)) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) { setImportError('Sesi log masuk tamat. Sila log masuk semula.'); return }
    setImportError('')
    try {
      const response = await fetch(`${API_BASE_URL}/items/${item.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message ?? 'Item tidak berjaya dipadam.')
      setItems((current) => current.filter((row) => row.id !== item.id))
      setImportSuccess('Item berjaya dipadam.')
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Item tidak berjaya dipadam.')
    }
  }

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoginError('')
    setLoginSuccess('')
    setLoginLoading(true)
    try {
      const response = await fetch(`${API_BASE_URL}/auth/vendor-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })
      const data = await response.json()
      if (!response.ok || !data.success || !data.access_token) {
        throw new Error(data.message ?? 'Log masuk tidak berjaya. Semak emel dan kata laluan anda.')
      }
      const displayName = data.user?.vendor_name || data.user?.username || data.user?.email || email
      sessionStorage.setItem('bapay_access_token', data.access_token)
      const jwtExpiry = getJwtExpiryMs(data.access_token)
      const fallbackExpiry = Date.now() + Number(data.expires_in ?? 3600) * 1000
      sessionStorage.setItem('bapay_token_expires_at', String(jwtExpiry ?? fallbackExpiry))
      sessionStorage.setItem('bapay_account_name', displayName)
      setAccountName(displayName)
      setLoggedIn(true)
    } catch (error) {
      setLoginError(error instanceof TypeError
        ? 'Tidak dapat menghubungi server. Pastikan backend berjalan dan cuba lagi.'
        : error instanceof Error ? error.message : 'Log masuk tidak berjaya.')
    } finally {
      setLoginLoading(false)
    }
  }

  const logout = () => {
    sessionStorage.removeItem('bapay_access_token')
    sessionStorage.removeItem('bapay_token_expires_at')
    sessionStorage.removeItem('bapay_account_name')
    setProfileImageUrl(null)
    setLoggedIn(false)
    setPassword('')
    setLoginStep('email')
  }

  const saveNotificationPreferences = async () => {
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    setPreferencesSaving(true)
    setPreferencesError('')
    setPreferencesMessage('')
    try {
      const response = await fetch(`${API_BASE_URL}/users/me/notification-preferences`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message ?? 'Unable to save notification preferences.')
      setPreferences({ ...defaultNotificationPreferences, ...data.preferences })
      setPreferencesMessage('Notification preferences saved.')
    } catch (error) {
      setPreferencesError(error instanceof Error ? error.message : 'Unable to save notification preferences.')
    } finally {
      setPreferencesSaving(false)
    }
  }

  const saveVendorInformation = async () => {
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    setVendorInfoSaving(true)
    setVendorInfoMessage('')
    setVendorInfoError('')
    try {
      const response = await fetch(`${API_BASE_URL}/users/me`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendor_name: vendorBusinessName.trim(),
          email: vendorEmail.trim(),
          phone_number: vendorPhone.trim(),
          school_name: schoolName.trim(),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message ?? 'Unable to save vendor information.')
      const profile = data.user
      const savedBusinessName = profile.vendor_name || profile.username || ''
      setVendorBusinessName(savedBusinessName)
      setVendorEmail(profile.email || '')
      setVendorPhone(profile.phone_number || '')
      setSchoolName(profile.school_name || '')
      setAccountName(savedBusinessName || profile.email || accountName)
      sessionStorage.setItem('bapay_account_name', savedBusinessName || profile.email || accountName)
      localStorage.setItem('bapay_school_name', profile.school_name || '')
      setVendorInfoMessage('Maklumat vendor berjaya disimpan.')
    } catch (error) {
      setVendorInfoError(error instanceof Error ? error.message : 'Maklumat vendor tidak dapat disimpan.')
    } finally {
      setVendorInfoSaving(false)
    }
  }

  if (!loggedIn) return <main className="login-layout">
    <section className="login-intro">
      <div className="brand brand-light"><div className="brand-mark">＄</div><div><strong>e-BAP Back Office</strong><small>Dompet Digital Pelajar — Selamat, Mudah, Terkawal</small></div></div>
      <div className="intro-copy"><h1>e-BAP — Dompet Digital Pelajar</h1><p>Platform dompet digital sekolah yang menyeluruh: agihan e-BAP, top-up ibu bapa, transaksi peniaga, penyelesaian dan pengawalan kewangan pelajar dalam satu sistem selamat.</p></div>
      <div className="decor decor-one"/><div className="decor decor-two"/>
    </section>
    <section className="login-panel"><div className="login-form">
      <h2>{loginStep === 'email' ? 'Log Masuk' : 'Masukkan Kata Laluan'}</h2>
      <p className="muted">{loginStep === 'email' ? 'Masukkan emel anda untuk meneruskan' : 'Selamat datang kembali. Sila masukkan kata laluan anda.'}</p>
      {loginStep === 'email' && loginError && <p className="login-error" role="alert">{loginError}</p>}
      {loginStep === 'email' ? <form onSubmit={(event) => { event.preventDefault(); if (email) { setLoginError(''); setLoginStep('password') } }}><label>Alamat E-mel<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@kpm.gov.my" /></label><button className="primary full" type="submit">Teruskan</button></form> : <form onSubmit={submitLogin}><label>Kata Laluan<span className="password-field"><input autoFocus type={showPassword ? 'text' : 'password'} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Masukkan kata laluan" /><button className="password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Sembunyikan kata laluan' : 'Tunjukkan kata laluan'} aria-pressed={showPassword}><svg viewBox="0 0 24 24" aria-hidden="true">{!showPassword ? <><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.7 4.2 9.5 6-.3.8-1.1 1.9-2.4 3"/><path d="M6.2 6.2C3.9 7.6 2.8 9.5 2.5 11c.8 1.8 4.3 6 9.5 6 1.1 0 2.1-.2 3-.5"/></> : <><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="3"/></>}</svg></button></span></label><button className="forgot-link" type="button" onClick={() => { setRecoveryError(''); setRecoveryOpen(true) }}>Lupa kata laluan?</button>{loginSuccess&&<p className="login-success" role="status">{loginSuccess}</p>}{loginError&&<p className="login-error" role="alert">{loginError}</p>}<button className="primary full" type="submit" disabled={loginLoading}>{loginLoading?'Sedang log masuk…':'Log Masuk'}</button><button className="text-button full" type="button" onClick={() => { setLoginError(''); setLoginStep('email') }}>Ubah emel</button></form>}
      {recoveryOpen && <div className="modal-backdrop"><form className="modal" onSubmit={async (event) => {
        event.preventDefault(); setRecoveryError(''); setRecoveryLoading(true)
        try {
          if (recoveryStep === 'email') {
            const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'Vendor', email: email.trim() }) })
            const data = await response.json()
            if (!response.ok || !data.success) throw new Error(data.message ?? 'Tidak dapat menghantar OTP.')
            setOtpTimeLeft(300); setRecoveryOtp(''); setRecoveryStep('otp')
          } else if (recoveryStep === 'otp') {
            if (otpTimeLeft <= 0) throw new Error('OTP has expired. Please request a new OTP.')
            const response = await fetch(`${API_BASE_URL}/auth/verify-reset-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'Vendor', email: email.trim(), otp: recoveryOtp }) })
            const data = await response.json()
            if (!response.ok || !data.success) throw new Error(data.message ?? 'OTP tidak sah.')
            setRecoveryStep('password')
          } else {
            if (recoveryPassword.length < 8) throw new Error('Kata laluan mesti sekurang-kurangnya 8 aksara.')
            if (recoveryPassword !== recoveryConfirm) throw new Error('Kata laluan tidak sepadan.')
            const response = await fetch(`${API_BASE_URL}/auth/reset-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'Vendor', email: email.trim(), otp: recoveryOtp, newPassword: recoveryPassword }) })
            const data = await response.json()
            if (!response.ok || !data.success) throw new Error(data.message ?? 'Tidak dapat menetapkan kata laluan baharu.')
            setRecoveryOpen(false); setRecoveryStep('email'); setRecoveryOtp(''); setRecoveryPassword(''); setRecoveryConfirm(''); setLoginError(''); setLoginSuccess('Kata laluan berjaya ditukar. Sila log masuk.')
          }
        } catch (error) { setRecoveryError(error instanceof Error ? error.message : 'Sila cuba lagi.') }
        finally { setRecoveryLoading(false) }
      }}>
        <div className="modal-heading"><div><h2>{recoveryStep === 'email' ? 'Lupa Kata Laluan' : recoveryStep === 'otp' ? 'Pengesahan OTP' : 'Kata Laluan Baharu'}</h2><p className="muted">{recoveryStep === 'email' ? `OTP akan dihantar ke ${email}` : recoveryStep === 'otp' ? 'Masukkan kod OTP yang dihantar ke e-mel anda.' : 'Cipta kata laluan baharu (minimum 8 aksara).'}</p></div><button className="close-button" type="button" onClick={() => setRecoveryOpen(false)} aria-label="Tutup">?</button></div>
        {recoveryStep === 'email' && <label>E-mel<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
        {recoveryStep === 'otp' && <><label>Kod OTP<input inputMode="numeric" required value={recoveryOtp} onChange={(event) => setRecoveryOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6 digit OTP" /></label><p className={otpTimeLeft > 0 ? 'otp-countdown' : 'otp-expired'}>{otpTimeLeft > 0 ? `OTP expires in ${String(Math.floor(otpTimeLeft / 60)).padStart(2, '0')}:${String(otpTimeLeft % 60).padStart(2, '0')}` : 'OTP has expired'}</p><p className="resend-row">Belum menerima kod? <button type="button" disabled={otpTimeLeft > 0 || recoveryLoading} onClick={async () => { setRecoveryError(''); setRecoveryLoading(true); try { const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'Vendor', email: email.trim() }) }); const data = await response.json(); if (!response.ok || !data.success) throw new Error(data.message ?? 'Unable to resend OTP.'); setRecoveryOtp(''); setOtpTimeLeft(300) } catch (error) { setRecoveryError(error instanceof Error ? error.message : 'Please try again.') } finally { setRecoveryLoading(false) } }}>Receive code</button></p></>}
        {recoveryStep === 'password' && <><label>Kata laluan baharu<span className="password-field"><input type={showRecoveryPassword ? 'text' : 'password'} required value={recoveryPassword} onChange={(event) => setRecoveryPassword(event.target.value)} /><PasswordVisibilityButton show={showRecoveryPassword} onClick={() => setShowRecoveryPassword((show) => !show)} label="kata laluan baharu" /></span></label><label>Sahkan kata laluan<span className="password-field"><input type={showRecoveryConfirm ? 'text' : 'password'} required value={recoveryConfirm} onChange={(event) => setRecoveryConfirm(event.target.value)} /><PasswordVisibilityButton show={showRecoveryConfirm} onClick={() => setShowRecoveryConfirm((show) => !show)} label="kata laluan pengesahan" /></span></label></>}
        {recoveryError && <p className="login-error" role="alert">{recoveryError}</p>}
        <div className="modal-actions"><button className="secondary" type="button" onClick={() => setRecoveryOpen(false)}>Batal</button><button className="primary" type="submit" disabled={recoveryLoading || (recoveryStep === 'otp' && otpTimeLeft <= 0)}>{recoveryLoading ? 'Memproses...' : recoveryStep === 'email' ? 'Hantar OTP' : recoveryStep === 'otp' ? 'Sahkan OTP' : 'Tetapkan Kata Laluan'}</button></div>
      </form></div>}
    </div></section>
  </main>

  return <div className="app-shell">
    <aside className="sidebar"><a className="wordmark" href="#home" onClick={(event) => { event.preventDefault(); setSection('Transactions') }}>e-BAP <span>Back Office</span></a><nav aria-label="Menu utama">{menu.map((item) => <button key={item.name} className={`nav-link ${section === item.name ? 'active' : ''}`} onClick={() => { setSection(item.name); setQuery(''); setStatus(item.name === 'Items' ? 'All Status' : 'All Statuses'); if (item.name === 'Items') setItemRefreshKey((key) => key + 1) }}><Icon>{item.icon}</Icon>{item.name}</button>)}</nav><div className="sidebar-bottom"><div className="secure-dot"/>Sistem selamat<div className="version">e-BAP Admin · v1.0.0</div></div></aside>
    <div className="workspace"><header className="topbar"><div className="top-actions"><div className="notification-wrap" ref={notificationWrapRef}><button type="button" className={`notification ${unreadNotificationCount > 0 ? 'has-unread' : ''}`} aria-label={`Notifikasi${unreadNotificationCount ? `, ${unreadNotificationCount} belum dibaca` : ''}`} aria-expanded={notificationOpen} onClick={() => setNotificationOpen((open) => !open)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5a6 6 0 0 0-5-5.91V4a1 1 0 0 0-2 0v1.09A6 6 0 0 0 6 11v5l-2 2v1h16v-1z"/></svg>{unreadNotificationCount > 0 && <i />}</button>{notificationOpen && <section className="notification-panel" aria-label="Senarai notifikasi"><div className="notification-heading"><strong>Notifikasi</strong><button type="button" onClick={markNotificationsRead} disabled={!unreadNotificationCount}>Tandakan semua dibaca</button></div>{unreadNotifications.length === 0 ? <p className="notification-empty">Tiada notifikasi baharu.</p> : <ul>{unreadNotifications.map((notification) => <li key={notification.id} className={`${notification.kind} ${readNotificationIds.includes(notification.id) ? 'read' : ''}`}><button type="button" onClick={() => { markNotificationRead(notification.id); if (notification.targetItemId) { setNotificationTargetItemId(notification.targetItemId); setQuery(''); setStatus('All Status') } setSection(notification.section); setNotificationOpen(false) }}><strong>{notification.title}</strong><span>{notification.message}</span></button></li>)}</ul>}</section>}</div><div className="avatar">{profileImageUrl ? <img className="avatar-image" src={profileImageUrl} alt="Gambar profil vendor" onError={() => setProfileImageUrl(null)} /> : accountName.slice(0,2).toUpperCase()}</div><div className="account"><strong>{accountName}</strong><span>Vendor</span></div><button className="mobile-menu" onClick={() => setSection(section === 'Transactions' ? 'Shift' : 'Transactions')}>☰</button></div></header>
      <main className="main-content">
        {section === 'Transactions' && <><PageHeading title="Transactions" subtitle="Vendor transaction history" lastUpdatedAt={lastUpdatedAt}/><div className="panel"><div className="toolbar"><label className="search-input transaction-search"><Icon>⌕</Icon><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search transaction ID, item, payment, shift..." /></label><select value={status} onChange={(event) => setStatus(event.target.value)}><option>All Statuses</option><option>Completed</option></select><input aria-label="Tarikh mula" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /><span className="date-dash">—</span><input aria-label="Tarikh akhir" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /><button className="secondary" onClick={() => setTransactionRefreshKey((key) => key + 1)} disabled={transactionsLoading}>{transactionsLoading ? 'Loading...' : 'Refresh'}</button><button className="secondary export" onClick={exportCsv} disabled={!filteredTransactions.length}><Icon>↧</Icon>Export CSV</button></div><div className="table-wrap"><table><thead><tr><th>Transaction ID</th><th>Shift</th><th>Payment</th><th>Items</th><th>Total</th><th>Received</th><th>Change</th><th>Date / Time</th></tr></thead><tbody>{filteredTransactions.map((row) => <tr key={row.id}><td className="mono">{row.id}</td><td>{row.shiftId ? `#${row.shiftId}` : '-'}</td><td><span className={`badge ${row.payment === 'Cash' ? 'open' : 'processing'}`}>{row.payment}</span></td><td><div className="transaction-item-list">{row.items.map((item, index) => <div key={`${row.id}-${index}`}><strong>{item.name} &times; {item.quantity}</strong><small>RM {item.unitPrice.toFixed(2)} each &middot; RM {item.lineTotal.toFixed(2)}</small></div>)}</div></td><td className="amount">RM {row.amount.toFixed(2)}</td><td>RM {row.amountReceived.toFixed(2)}</td><td>RM {row.changeAmount.toFixed(2)}</td><td>{row.date}</td></tr>)}</tbody></table>{transactionsError ? <div className="empty-state" role="alert"><strong>Unable to load transactions</strong><p>{transactionsError}</p></div> : transactionsLoading && transactions.length === 0 ? <div className="empty-state">Loading transactions...</div> : filteredTransactions.length === 0 && <Empty title="No transactions found." text="No database transactions match your filters." icon="▱"/>}</div><TableFooter count={filteredTransactions.length} label="transactions"/></div></>}

        {section === 'Shift' && <><PageHeading title="Shift"/><section className="panel shift-panel"><div className="panel-title"><h2>Shift Semasa</h2>{shifts[0] && <span className={`badge ${shifts[0].shift_status === 'OPEN' ? 'open' : 'closed'}`}>{shifts[0].shift_status === 'OPEN' ? 'Terbuka' : 'Ditutup'}</span>}</div>{shiftsLoading ? <div className="empty-state">Memuatkan rekod shift…</div> : shiftsError ? <div className="empty-state"><strong>Rekod shift tidak dapat dimuatkan</strong><p>{shiftsError}</p></div> : shifts[0] ? <div className="metric-grid shift-metrics">{[['Starting Cash', formatShiftMoney(shifts[0].sales_summary.starting_cash)], ['Cash Sales', formatShiftMoney(shifts[0].sales_summary.cash_sales)], ['QR Sales', formatShiftMoney(shifts[0].sales_summary.qr_sales)], ['Total Sales', formatShiftMoney(shifts[0].sales_summary.total_sales)], ['Expected Cash', formatShiftMoney(shifts[0].sales_summary.expected_cash)], ['Closing Cash', formatShiftMoney(shifts[0].sales_summary.closing_cash)], ['Discrepancy', formatShiftMoney(shifts[0].sales_summary.discrepancy)], ['Transactions', String(shifts[0].sales_summary.transaction_count)]].map(([label, value]) => <div className="metric-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div> : <div className="empty-state"><strong>Belum ada shift</strong><p>Rekod shift akan dipaparkan di sini.</p></div>}</section><section className="panel history-panel"><div className="panel-title"><h2>Sejarah Shift</h2></div>{shiftsLoading ? <div className="empty-state">Memuatkan rekod shift…</div> : <>{shiftsError ? <div className="empty-state"><strong>Rekod shift tidak dapat dimuatkan</strong><p>{shiftsError}</p></div> : <><div className="table-wrap"><table><thead><tr><th>ID Shift</th><th>Tarikh</th><th>Masa Mula</th><th>Masa Tamat</th><th>Tunai Permulaan</th><th>Tunai Penutup</th><th>Status</th><th>Butiran Jualan</th></tr></thead><tbody>{shifts.map((shift) => <tr key={shift.shift_id}><td className="mono">#{shift.shift_id}</td><td>{formatShiftDate(shift.date)}</td><td>{formatShiftTime(shift.start_shift)}</td><td>{formatShiftTime(shift.end_shift)}</td><td>{formatShiftMoney(shift.starting_cash)}</td><td>{formatShiftMoney(shift.closing_cash)}</td><td><span className={`badge ${shift.shift_status === 'OPEN' ? 'open' : 'closed'}`}>{shift.shift_status === 'OPEN' ? 'Terbuka' : 'Ditutup'}</span></td><td><button className="link-button" onClick={() => setSelectedShift(shift)}>Lihat</button></td></tr>)}</tbody></table></div>{shifts.length === 0 && <div className="empty-state"><strong>Belum ada sejarah shift</strong><p>Rekod shift akan dipaparkan di sini.</p></div>}</>}<TableFooter count={shifts.length} label="rekod"/></>}</section></>}

        {section === 'Settlements' && <>
          <PageHeading title="Settlements" subtitle={`${vendorBusinessName || accountName} - ${displayedSettlements.length} settlements`} />
          <div className="metric-grid settlement-metrics">
            {[
              ['Settlement Total', `RM ${displayedSettlementSummary.total.toFixed(2)}`, ''],
              ['Pending', `RM ${displayedSettlementSummary.pending.toFixed(2)}`, 'orange'],
              ['Processing', `RM ${displayedSettlementSummary.processing.toFixed(2)}`, 'blue'],
              ['Completed', `RM ${displayedSettlementSummary.completed.toFixed(2)}`, 'green'],
            ].map(([label, value, color]) => <div className="metric-card summary-card" key={label}><span>{label}</span><strong className={color}>{value}</strong></div>)}
          </div>
          <section className="panel settlements-panel">
            {showingDemoSettlements && <div className="notice" role="status"><Icon>!</Icon>DEMO DATA - Sample settlements for preview only. No money was paid and this data is not saved to the database.</div>}
            <div className="notice"><Icon>i</Icon>QR sales are grouped by day and become payable on the following day (T+1). Cash payments are excluded.</div>
            <div className="tabs">{['All', 'Pending', 'Processing', 'Completed'].map((tab) => <button key={tab} className={settlementTab === tab ? 'selected' : ''} onClick={() => setSettlementTab(tab)}>{tab}</button>)}</div>
            <div className="toolbar">
              <label className="search-input"><Icon>?</Icon><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search settlement ID or bank reference..." /></label>
              <input type="date" aria-label="Tarikh mula settlement" value={settlementStartDate} onChange={(event) => setSettlementStartDate(event.target.value)} />
              <span className="date-dash">-</span>
              <input type="date" aria-label="Tarikh akhir settlement" value={settlementEndDate} onChange={(event) => setSettlementEndDate(event.target.value)} />
              <button className="secondary" onClick={() => setSettlementRefreshKey((key) => key + 1)} disabled={settlementsLoading}>{settlementsLoading ? 'Loading...' : 'Refresh'}</button>
              <button className="secondary export" onClick={exportSettlementsCsv} disabled={!filteredSettlements.length}><Icon>v</Icon>Export CSV</button>
            </div>
            <div className="table-wrap">
              <table><thead><tr><th>Settlement ID</th><th>Settlement Date</th><th>Vendor</th><th>Amount</th><th>Transactions</th><th>Status</th><th>Bank Reference / Transfer</th></tr></thead>
                <tbody>{filteredSettlements.map((settlement) => <tr key={settlement.settlement_id}>
                  <td className="mono">{settlement.is_demo ? `DEMO-${String(Math.abs(settlement.settlement_id)).padStart(3, '0')}` : `SET-${String(settlement.settlement_id).padStart(6, '0')}`}</td>
                  <td>{formatShiftDate(settlement.settlement_date)}</td>
                  <td>{settlement.vendor_name || vendorBusinessName || accountName}</td>
                  <td className="amount">RM {settlement.amount.toFixed(2)}</td>
                  <td>{settlement.transaction_count}</td>
                  <td><span className={`badge ${settlement.status.toLowerCase()}`}>{settlement.status.charAt(0) + settlement.status.slice(1).toLowerCase()}</span></td>
                  <td>{settlement.bank_reference || <span className="date-dash">-</span>}</td>
                </tr>)}</tbody>
              </table>
              {settlementsError ? <div className="empty-state" role="alert"><strong>Unable to load settlements</strong><p>{settlementsError}</p></div>
                : settlementsLoading && settlements.length === 0 ? <div className="empty-state">Loading settlements...</div>
                  : filteredSettlements.length === 0 && <Empty title="No settlements found." text="Matured QR settlements will appear here." icon="v" />}
            </div>
            <TableFooter count={filteredSettlements.length} label="settlements" />
          </section>
        </>}
        {section === 'Items' && <><PageHeading title="Items / Menu"/><div className="panel"><div className="toolbar"><label className="search-input"><Icon>⌕</Icon><input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Search items..."/></label><select value={status} onChange={(event)=>setStatus(event.target.value)}><option>All Status</option><option>Active</option><option>Inactive</option></select><div className="toolbar-spacer"/><button type="button" className="secondary" onClick={()=>setItemRefreshKey((key)=>key+1)} disabled={itemsLoading}>{itemsLoading?'Memuatkan...':'Refresh'}</button><input type="file" accept=".xlsx,.xls" onChange={importExcel} hidden id="items-upload"/><button className="secondary" disabled={importLoading} onClick={()=>document.getElementById('items-upload')?.click()}>{importLoading?'Uploading items...':'↑ Upload Items'}</button><button className="secondary" onClick={exportCsv}><Icon>↧</Icon>Export CSV</button><button className="primary" onClick={openAddItem}>＋ Add</button></div>{importError&&<div className="notice" role="alert">{importError}</div>}{importSuccess&&<div className="success-text" role="status" style={{padding:'0 20px 14px'}}>{importSuccess}</div>}<div className="table-wrap"><table><thead><tr><th>Nama item</th><th>Kuantiti</th><th>Harga seunit</th><th>Kategori</th><th>Catatan</th><th>Status</th><th>Eligibility</th><th>Actions</th></tr></thead><tbody>{filteredItems.map((item,index)=><tr key={`${item.name}-${index}`} data-item-id={item.id} className={notificationTargetItemId === item.id ? 'notification-target-row' : undefined}><td><strong>{item.name}</strong></td><td>{item.quantity}</td><td className="amount">RM {item.unitPrice.toFixed(2)}</td><td>{item.category}</td><td>{item.notes || '—'}</td><td><span className={`badge ${item.status==='Active'?'open':'closed'}`}>{item.status}</span></td><td><span className={`badge ${item.aidEligible ? 'open' : 'closed'}`}>{item.aidEligible ? 'Eligible' : 'Non-eligible'}</span></td><td><button type="button" className="link-button" onClick={()=>openEditItem(item)} aria-label={`Edit ${item.name}`} title="Edit item" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:32,height:32,padding:0,border:0,borderRadius:8,backgroundColor:"#2563EB",color:"#FFFFFF",marginRight:8}}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button><button type="button" className="link-button" onClick={()=>void deleteItem(item)} aria-label={`Delete ${item.name}`} title="Delete item" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:32,height:32,padding:0,border:0,borderRadius:8,backgroundColor:"#DC2626",color:"#FFFFFF"}}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button></td></tr>)}</tbody></table>{filteredItems.length===0&&<Empty title="No items" text="Add an item to get started." icon="▱"/>}</div><TableFooter count={filteredItems.length} label="items"/></div></>}

        {section === 'Settings' && <><PageHeading title="Settings" subtitle="Urus maklumat dan keutamaan akaun anda"/><section className="panel settings-panel"><div className="settings-section"><h2>Maklumat Vendor</h2><div className="form-grid"><label>Nama Perniagaan<input value={vendorBusinessName} onChange={(event) => setVendorBusinessName(event.target.value)} /></label><label>Alamat E-mel<input value={vendorEmail} onChange={(event) => setVendorEmail(event.target.value)} type="email" /></label><label>Nombor Telefon<input value={vendorPhone} onChange={(event) => setVendorPhone(event.target.value)} type="tel" /></label><label>Nama Sekolah<input value={schoolName} onChange={(event) => setSchoolName(event.target.value)} /></label></div>{vendorInfoError && <p className="login-error" role="alert">{vendorInfoError}</p>}{vendorInfoMessage && <p className="success-text" role="status">{vendorInfoMessage}</p>}<button className="primary" onClick={saveVendorInformation} disabled={vendorInfoSaving}>{vendorInfoSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</button></div><div className="settings-section"><h2>Notification Preferences</h2><p className="muted">Email alerts</p>{notificationPreferenceOptions.map((option) => <label className="toggle-row" key={option.key}>{option.label}<input type="checkbox" checked={preferences[option.key]} disabled={preferencesLoading || preferencesSaving} onChange={(event) => { setPreferences((current) => ({ ...current, [option.key]: event.target.checked })); setPreferencesMessage(''); setPreferencesError('') }}/><span className="toggle"/></label>)}{preferencesError && <p className="login-error" role="alert">{preferencesError}</p>}{preferencesMessage && <p className="success-text" role="status">{preferencesMessage}</p>}<button className="primary" onClick={saveNotificationPreferences} disabled={preferencesLoading || preferencesSaving}>{preferencesLoading ? 'Loading...' : preferencesSaving ? 'Saving...' : 'Save'}</button></div><div className="settings-section system-info"><h2>System Information</h2><div><span><small>System Version</small>v1.0.0 (MVP)</span><span><small>Last Updated</small>2 July 2026</span><span><small>Environment</small>Demo / Prototype</span></div></div><button className="danger" onClick={logout}>Log Out</button></section></>}
      </main>
    </div>
    {selectedShift && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedShift(null) }}><section className="modal shift-detail-modal" role="dialog" aria-modal="true" aria-labelledby="shift-detail-title"><div className="modal-heading"><div><h2 id="shift-detail-title">Shift Details</h2><p className="muted">Shift #{selectedShift.shift_id} &#183; {formatShiftDate(selectedShift.date)}</p></div><button type="button" className="close-button" onClick={() => setSelectedShift(null)} aria-label="Close">x</button></div><div className="shift-detail-rows">{[['Starting Cash', formatShiftMoney(selectedShift.sales_summary.starting_cash)], ['Cash Sales', formatShiftMoney(selectedShift.sales_summary.cash_sales)], ['QR Sales', formatShiftMoney(selectedShift.sales_summary.qr_sales)], ['Total Sales', formatShiftMoney(selectedShift.sales_summary.total_sales)], ['Expected Cash', formatShiftMoney(selectedShift.sales_summary.expected_cash)], ['Closing Cash', formatShiftMoney(selectedShift.sales_summary.closing_cash)]].map(([label, value]) => <div className="shift-detail-row" key={label}><span>{label}</span><strong>{value}</strong></div>)}<div className="shift-detail-row"><span>Discrepancy</span><strong className={Number(selectedShift.sales_summary.discrepancy ?? 0) === 0 ? 'shift-discrepancy-good' : 'shift-discrepancy-bad'}>{Number(selectedShift.sales_summary.discrepancy ?? 0) < 0 ? '-' : ''}{formatShiftMoney(Math.abs(Number(selectedShift.sales_summary.discrepancy ?? 0)))}</strong></div><div className="shift-detail-row last"><span>Transactions</span><strong>{String(selectedShift.sales_summary.transaction_count)}</strong></div></div></section></div>}    {showAdd&&<div className="modal-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setShowAdd(false)}}><form className="modal" onSubmit={submitItem}><div className="modal-heading"><div><h2>{editingItem ? 'Edit Item' : 'Tambah Item'}</h2><p className="muted">{editingItem ? 'Kemaskini maklumat item.' : 'Masukkan maklumat item/menu baharu.'}</p></div><button type="button" className="close-button" onClick={()=>setShowAdd(false)}>×</button></div><label>Nama item<input required value={newName} onChange={(event)=>setNewName(event.target.value)} placeholder="Contoh: Buku latihan"/></label><label>Kuantiti item<input required type="number" min="0" step="1" value={newQuantity} onChange={(event)=>setNewQuantity(event.target.value)} placeholder="1"/></label><label>Harga seunit (RM)<input required type="number" min="0" step="0.01" value={newUnitPrice} onChange={(event)=>setNewUnitPrice(event.target.value)} placeholder="0.00"/></label><label>Kategori<input required value={newCategory} onChange={(event)=>setNewCategory(event.target.value)} placeholder="Contoh: Alat tulis"/></label><label>Kelayakan Bantuan Asas<select value={newAidEligible ? "eligible" : "non_eligible"} onChange={(event)=>setNewAidEligible(event.target.value === "eligible")}><option value="eligible">Eligible</option><option value="non_eligible">Non-eligible</option></select></label><label>Catatan (jika ada)<input value={newNotes} onChange={(event)=>setNewNotes(event.target.value)} placeholder="Catatan pilihan"/></label>{importError&&<div className="notice" role="alert">{importError}</div>}<div className="modal-actions"><button type="button" className="secondary" onClick={()=>{setShowAdd(false);setEditingItem(null)}}>Batal</button><button type="submit" className="primary" disabled={itemSaving}>{itemSaving?'Menyimpan...':editingItem?'Simpan Perubahan':'Simpan Item'}</button></div></form></div>}
  </div>
}

function PageHeading({ title, subtitle, lastUpdatedAt }: { title: string; subtitle?: string; lastUpdatedAt?: Date | null }) { return <div className="page-heading"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{lastUpdatedAt && <div className="updated"><Icon>◷</Icon>Last Updated: {new Intl.DateTimeFormat('en-MY', { dateStyle: 'short', timeStyle: 'medium' }).format(lastUpdatedAt)}</div>}</div> }
function Empty({ title, text, icon }: { title: string; text: string; icon: string }) { return <div className="empty-state"><div className="empty-icon">{icon}</div><strong>{title}</strong><p>{text}</p></div> }
function TableFooter({ count, label }: { count: number; label: string }) { return <footer className="table-footer"><span>Total {label}: <strong>{count}</strong></span><div className="pagination"><button disabled>‹</button><button className="page-number">1</button><button disabled>›</button></div><label>Show per page <select defaultValue="10"><option>10</option><option>25</option><option>50</option></select></label></footer> }

export default App
