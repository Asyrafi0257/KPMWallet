import { useEffect, useMemo, useRef, useState, type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import * as XLSX from 'xlsx'
import { usePageLanguage, type Language } from './localization'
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

type MenuItem = { id: number; name: string; quantity: number; unitPrice: number; category: string; subCategory: string; notes: string; status: string; aidEligible: boolean }

function mapMenuItem(item: { item_id: number; name: string; stock: number; price: number; category: string; sub_category?: string; description: string | null; is_active: boolean; is_aid_eligible: boolean }): MenuItem {
  const quantity = Number(item.stock)
  return { id: item.item_id, name: item.name, quantity, unitPrice: Number(item.price), category: item.category ?? '', subCategory: item.sub_category ?? '', notes: item.description ?? '', status: item.is_active ? 'Active' : 'Inactive', aidEligible: Boolean(item.is_aid_eligible) }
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

function PasswordVisibilityButton({ show, onClick, label, language }: { show: boolean; onClick: () => void; label: string; language: Language }) {
  const isMalay = language === 'ms'
  return <button className="password-toggle" type="button" onClick={onClick} aria-label={`${show ? (isMalay ? 'Sembunyikan' : 'Hide') : (isMalay ? 'Tunjukkan' : 'Show')} ${label}`} aria-pressed={show}><svg viewBox="0 0 24 24" aria-hidden="true">{!show ? <><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.7 4.2 9.5 6-.3.8-1.1 1.9-2.4 3"/><path d="M6.2 6.2C3.9 7.6 2.8 9.5 2.5 11c.8 1.8 4.3 6 9.5 6 1.1 0 2.1-.2 3-.5"/></> : <><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="3"/></>}</svg></button>
}

function App() {
  const [language, setLanguage] = useState<Language>(() => localStorage.getItem('bapay_language') === 'ms' ? 'ms' : 'en')
  const isMalay = language === 'ms'
  const tx = (english: string, malay: string) => isMalay ? malay : english
  const txStatus = (value: string) => tx(value, ({ Open: 'Terbuka', Closed: 'Ditutup', Pending: 'Menunggu', Processing: 'Sedang diproses', Completed: 'Selesai', Active: 'Aktif', Inactive: 'Tidak aktif', Cash: 'Tunai' } as Record<string, string>)[value] ?? value)
  const txMessage = (message: string) => {
    const messages: Record<string, [string, string]> = {
      'Notification preferences saved.': ['Notification preferences saved.', 'Keutamaan notifikasi berjaya disimpan.'],
      'Maklumat vendor berjaya disimpan.': ['Vendor information saved.', 'Maklumat vendor berjaya disimpan.'],
      'Maklumat vendor tidak dapat disimpan.': ['Unable to save vendor information.', 'Maklumat vendor tidak dapat disimpan.'],
      'Sesi anda telah tamat. Sila log masuk semula.': ['Your session has expired. Please log in again.', 'Sesi anda telah tamat. Sila log masuk semula.'],
      'Sesi log masuk tamat. Sila log masuk semula.': ['Your session has expired. Please log in again.', 'Sesi log masuk tamat. Sila log masuk semula.'],
      'Log masuk tidak berjaya. Semak emel dan kata laluan anda.': ['Login failed. Check your email and password.', 'Log masuk tidak berjaya. Semak emel dan kata laluan anda.'],
      'Log masuk tidak berjaya.': ['Login failed.', 'Log masuk tidak berjaya.'],
      'Tidak dapat menghubungi server. Pastikan backend berjalan dan cuba lagi.': ['Unable to contact the server. Make sure the backend is running and try again.', 'Tidak dapat menghubungi server. Pastikan backend berjalan dan cuba lagi.'],
      'Kata laluan mesti sekurang-kurangnya 8 aksara.': ['Password must be at least 8 characters.', 'Kata laluan mesti sekurang-kurangnya 8 aksara.'],
      'Kata laluan tidak sepadan.': ['Passwords do not match.', 'Kata laluan tidak sepadan.'],
      'OTP tidak sah.': ['Invalid OTP.', 'OTP tidak sah.'],
      'Tidak dapat menghantar OTP.': ['Unable to send OTP.', 'Tidak dapat menghantar OTP.'],
      'Sila cuba lagi.': ['Please try again.', 'Sila cuba lagi.'],
      'Kata laluan berjaya ditukar. Sila log masuk.': ['Password changed successfully. Please log in.', 'Kata laluan berjaya ditukar. Sila log masuk.'],
      'Item berjaya dipadam.': ['Item deleted successfully.', 'Item berjaya dipadam.'],
      'Item berjaya ditambah.': ['Item added successfully.', 'Item berjaya ditambah.'],
      'Item berjaya dikemas kini.': ['Item updated successfully.', 'Item berjaya dikemas kini.'],
      'Item tidak berjaya dipadam.': ['Unable to delete item.', 'Item tidak berjaya dipadam.'],
      'Item tidak berjaya disimpan.': ['Unable to save item.', 'Item tidak berjaya disimpan.'],
      'Fail Excel tidak dapat dibaca.': ['Unable to read the Excel file.', 'Fail Excel tidak dapat dibaca.'],
      'Tidak dapat memuatkan item.': ['Unable to load items.', 'Tidak dapat memuatkan item.'],
    }
    const pair = messages[message] ?? Object.values(messages).find(([english, malay]) => english === message || malay === message)
    return pair ? tx(pair[0], pair[1]) : message
  }
  const selectLanguage = (nextLanguage: Language) => { setLanguage(nextLanguage); localStorage.setItem('bapay_language', nextLanguage) }
  usePageLanguage(language)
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
  const settlementsRequestInFlight = useRef(false)
  const [settlementRefreshKey, setSettlementRefreshKey] = useState(0)
  const [settlementStartDate, setSettlementStartDate] = useState('')
  const [settlementEndDate, setSettlementEndDate] = useState('')
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false)
  const [withdrawAmount, setWithdrawAmount] = useState('')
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
  const [newSubCategory, setNewSubCategory] = useState('')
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

  useEffect(() => {
    if (!showAdd) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [showAdd])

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
    if (!notificationOpen || settlementsLoaded || settlementsRequestInFlight.current) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    settlementsRequestInFlight.current = true
    const headers = { Authorization: `Bearer ${token}` }
    const loadSettlements = async () => {
      await Promise.resolve()
      if (!active) return
      setSettlementsLoading(true)
      try {
        const syncResponse = await fetch(`${API_BASE_URL}/settlement/sync`, { method: 'POST', headers })
        if (!syncResponse.ok) throw new Error('Unable to load settlement notifications.')
        const response = await fetch(`${API_BASE_URL}/settlement`, { headers })
        if (!response.ok) throw new Error('Unable to load settlement notifications.')
        const data = await response.json() as SettlementResponse
        if (active) {
          setSettlements(data.settlements ?? [])
          setSettlementSummary(data.summary ?? { total: 0, pending: 0, processing: 0, completed: 0 })
          setSettlementsLoaded(true)
        }
      } catch {
        if (active) setSettlementsLoaded(true)
      } finally {
        settlementsRequestInFlight.current = false
        if (active) setSettlementsLoading(false)
      }
    }
    void loadSettlements()
    return () => { active = false; settlementsRequestInFlight.current = false }
  }, [notificationOpen, settlementsLoaded])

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
    const loadShifts = async () => {
      await Promise.resolve()
      if (!active) return
      setShiftsLoading(true)
      setShiftsError('')
      try {
        const response = await fetch(`${API_BASE_URL}/shift`, { headers: { Authorization: `Bearer ${token}` } })
        if (!response.ok) throw new Error('Tidak dapat memuatkan rekod shift.')
        const data = await response.json() as ShiftRecord[]
        if (active) setShifts(Array.isArray(data) ? data : [])
      } catch (error: unknown) {
        if (active) setShiftsError(error instanceof Error ? error.message : 'Tidak dapat memuatkan rekod shift.')
      } finally {
        if (active) setShiftsLoading(false)
      }
    }
    void loadShifts()
    return () => { active = false }
  }, [loggedIn])

  useEffect(() => {
    if (!loggedIn || section !== 'Settlements') return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    const headers = { Authorization: `Bearer ${token}` }
    const loadSettlements = async () => {
      await Promise.resolve()
      if (!active) return
      setSettlementsLoading(true)
      setSettlementsLoaded(false)
      setSettlementsError('')
      try {
        const syncResponse = await fetch(`${API_BASE_URL}/settlement/sync`, { method: 'POST', headers })
        if (!syncResponse.ok) throw new Error('Tidak dapat mengira settlement yang matang.')
        const response = await fetch(`${API_BASE_URL}/settlement`, { headers })
        if (!response.ok) throw new Error('Tidak dapat memuatkan settlement.')
        const data = await response.json() as SettlementResponse
        if (active) {
          setSettlements(Array.isArray(data.settlements) ? data.settlements : [])
          setSettlementSummary(data.summary ?? { total: 0, pending: 0, processing: 0, completed: 0 })
        }
      } catch (error: unknown) {
        if (active) setSettlementsError(error instanceof Error ? error.message : 'Tidak dapat memuatkan settlement.')
      } finally {
        if (active) { setSettlementsLoading(false); setSettlementsLoaded(true) }
      }
    }
    void loadSettlements()
    return () => { active = false }
  }, [loggedIn, section, settlementRefreshKey])

  useEffect(() => {
    if (!loggedIn) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return

    const expiresAt = getJwtExpiryMs(token)
      ?? Number(sessionStorage.getItem('bapay_token_expires_at'))
    const expireSession = () => {
      sessionStorage.removeItem('bapay_access_token')
      sessionStorage.removeItem('bapay_token_expires_at')
      sessionStorage.removeItem('bapay_account_name')
      setItems([])
      setItemsLoading(false)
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
    const loadPreferences = async () => {
      await Promise.resolve()
      if (!active) return
      setPreferencesLoading(true)
      setPreferencesError('')
      try {
        const response = await fetch(`${API_BASE_URL}/users/me/notification-preferences`, { headers: { Authorization: `Bearer ${token}` } })
        if (!response.ok) throw new Error('Unable to load notification preferences.')
        const data = await response.json() as { preferences: Partial<NotificationPreferences> }
        if (active) setPreferences({ ...defaultNotificationPreferences, ...data.preferences })
      } catch (error: unknown) {
        if (active) setPreferencesError(error instanceof Error ? error.message : 'Unable to load notification preferences.')
      } finally {
        if (active) setPreferencesLoading(false)
      }
    }
    void loadPreferences()
    return () => { active = false }
  }, [loggedIn])

  useEffect(() => {
    if (!loggedIn) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    const loadTransactions = async () => {
      await Promise.resolve()
      if (!active) return
      setTransactionsLoading(true)
      setTransactionsError('')
      try {
        const response = await fetch(`${API_BASE_URL}/transaction/history?period=all`, { headers: { Authorization: `Bearer ${token}` } })
        if (!response.ok) throw new Error('Unable to load transactions from the database.')
        const data = await response.json() as ApiTransaction[]
        if (!active) return
        const latestTransactionAt = Array.isArray(data) ? data.reduce<Date | null>((latest, transaction) => {
          const createdAt = new Date(transaction.created_at)
          if (Number.isNaN(createdAt.getTime())) return latest
          return !latest || createdAt > latest ? createdAt : latest
        }, null) : null
        setLastUpdatedAt(latestTransactionAt)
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
      } catch (error: unknown) {
        if (active) setTransactionsError(error instanceof Error ? error.message : 'Unable to load transactions.')
      } finally {
        if (active) setTransactionsLoading(false)
      }
    }
    void loadTransactions()
    return () => { active = false }
  }, [loggedIn, transactionRefreshKey])

  useEffect(() => {
    if (!loggedIn) return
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
    if (!loggedIn) return
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    const loadItems = async () => {
      await Promise.resolve()
      if (!active) return
      setItemsLoading(true)
      try {
        const response = await fetch(`${API_BASE_URL}/items/manage`, { headers: { Authorization: `Bearer ${token}` } })
        if (!response.ok) throw new Error('Tidak dapat memuatkan item daripada sistem.')
        const data: unknown = await response.json()
        if (active && Array.isArray(data)) setItems(data.map(mapMenuItem))
      } catch (error: unknown) {
        if (active) setImportError(error instanceof Error ? error.message : 'Tidak dapat memuatkan item.')
      } finally {
        if (active) setItemsLoading(false)
      }
    }
    void loadItems()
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
    const matches = matchesSearch(`${item.name} ${item.quantity} ${item.unitPrice} ${item.category} ${item.subCategory} ${item.notes} ${item.status}`, [query.trim().toLowerCase()].filter(Boolean))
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
      const subCategoryCol = column('sub kategori', 'subcategory', 'sub category')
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
        return [{ name, stock: quantity, price: unitPrice, category: String(row[categoryCol] ?? '').trim(), sub_category: String(row[subCategoryCol] ?? '').trim(), description: String(row[notesCol] ?? '').trim() }]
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
    setNewSubCategory('')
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
    setNewSubCategory(item.subCategory)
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
          sub_category: newSubCategory.trim(),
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
      setItems([])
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
    setItems([])
    setItemsLoading(false)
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
      <div className="brand brand-light"><div className="brand-mark" aria-hidden="true"><svg viewBox="0 0 80 80"><circle cx="40" cy="20" r="9" fill="none" stroke="#8ce5d8" strokeWidth="4"/><circle cx="40" cy="20" r="4" fill="#8ce5d8"/><path d="M14 36c9-3 18-2 26 3v22c-8-5-17-6-26-3V36Zm52 0c-9-3-18-2-26 3v22c8-5 17-6 26-3V36Z" fill="#fff"/></svg></div><div><strong>{tx('e-BAP Back Office','e-BAP Pejabat Operasi')}</strong><small>{tx('Student Digital Wallet · Safe, Easy, Trusted','Dompet Digital Pelajar · Selamat, Mudah, Terkawal')}</small></div></div>
      <div className="intro-copy"><h1>{tx('e-BAP - Student Digital Wallet','e-BAP - Dompet Digital Pelajar')}</h1><p>{tx('A complete school digital wallet for e-BAP distribution, parent top-ups, vendor transactions, settlements, and student financial controls in one secure system.','Platform dompet digital sekolah yang menyeluruh: agihan e-BAP, top-up ibu bapa, transaksi peniaga, penyelesaian dan pengawalan kewangan pelajar dalam satu sistem selamat.')}</p></div>
      <div className="decor decor-one"/><div className="decor decor-two"/>
    </section>
    <section className="login-panel"><div className="login-form login-page">
      <h2>{loginStep === 'email' ? tx('Log In','Log Masuk') : tx('Enter Password','Masukkan Kata Laluan')}</h2>
      <p className="muted">{loginStep === 'email' ? tx('Enter your email to continue','Masukkan emel anda untuk meneruskan') : tx('Welcome back. Please enter your password.','Selamat datang kembali. Sila masukkan kata laluan anda.') }</p>
      {loginStep === 'email' && loginError && <p className="login-error" role="alert">{txMessage(loginError)}</p>}
      {loginStep === 'email' ? <form onSubmit={(event) => { event.preventDefault(); if (email) { setLoginError(''); setLoginStep('password') } }}><label>{tx('Email Address', 'Alamat E-mel')}<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@kpm.gov.my" /></label><button className="primary full" type="submit">{tx('Continue','Teruskan')}</button></form> : <form onSubmit={submitLogin}><label>{tx('Password','Kata Laluan')}<span className="password-field"><input autoFocus type={showPassword ? 'text' : 'password'} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={tx('Enter password','Masukkan kata laluan')} /><button className="password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? tx('Hide password','Sembunyikan kata laluan') : tx('Show password','Tunjukkan kata laluan')} aria-pressed={showPassword}><svg viewBox="0 0 24 24" aria-hidden="true">{!showPassword ? <><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.7 4.2 9.5 6-.3.8-1.1 1.9-2.4 3"/><path d="M6.2 6.2C3.9 7.6 2.8 9.5 2.5 11c.8 1.8 4.3 6 9.5 6 1.1 0 2.1-.2 3-.5"/></> : <><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="3"/></>}</svg></button></span></label><button className="forgot-link" type="button" onClick={() => { setRecoveryError(''); setRecoveryOpen(true) }}>{tx('Forgot password?','Lupa kata laluan?')}</button>{loginSuccess&&<p className="login-success" role="status">{txMessage(loginSuccess)}</p>}{loginError&&<p className="login-error" role="alert">{txMessage(loginError)}</p>}<button className="primary full" type="submit" disabled={loginLoading}>{loginLoading?'Sedang log masuk…':'Log Masuk'}</button><button className="text-button full" type="button" onClick={() => { setLoginError(''); setLoginStep('email') }}>{tx('Change email','Ubah emel')}</button></form>}
      {recoveryOpen && <div className="modal-backdrop"><form className="modal recovery-page" onSubmit={async (event) => {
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
        <div className="modal-heading"><div><h2>{recoveryStep === 'email' ? tx('Forgot Password','Lupa Kata Laluan') : recoveryStep === 'otp' ? tx('OTP Verification','Pengesahan OTP') : tx('New Password','Kata Laluan Baharu')}</h2><p className="muted">{recoveryStep === 'email' ? `${isMalay ? 'OTP akan dihantar ke' : 'OTP will be sent to'} ${email}` : recoveryStep === 'otp' ? tx('Enter the OTP sent to your email.','Masukkan kod OTP yang dihantar ke e-mel anda.') : tx('Create a new password (minimum 8 characters).','Cipta kata laluan baharu (minimum 8 aksara).')}</p></div><button className="close-button" type="button" onClick={() => setRecoveryOpen(false)} aria-label={tx('Close','Tutup')}>&times;</button></div>
        {recoveryStep === 'email' && <label>{tx('Email','E-mel')}<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
        {recoveryStep === 'otp' && <><label>{tx('OTP Code','Kod OTP')}<input inputMode="numeric" required value={recoveryOtp} onChange={(event) => setRecoveryOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder={tx('6 digit OTP','Kod OTP 6 digit')} /></label><p className={otpTimeLeft > 0 ? 'otp-countdown' : 'otp-expired'}>{otpTimeLeft > 0 ? `${isMalay ? 'OTP tamat dalam' : 'OTP expires in'} ${String(Math.floor(otpTimeLeft / 60)).padStart(2, '0')}:${String(otpTimeLeft % 60).padStart(2, '0')}` : tx('OTP has expired','OTP telah tamat tempoh')}</p><p className="resend-row">{tx('Haven?t received the code?','Belum menerima kod?')} <button type="button" disabled={otpTimeLeft > 0 || recoveryLoading} onClick={async () => { setRecoveryError(''); setRecoveryLoading(true); try { const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'Vendor', email: email.trim() }) }); const data = await response.json(); if (!response.ok || !data.success) throw new Error(data.message ?? 'Unable to resend OTP.'); setRecoveryOtp(''); setOtpTimeLeft(300) } catch (error) { setRecoveryError(error instanceof Error ? error.message : 'Please try again.') } finally { setRecoveryLoading(false) } }}>{tx('Receive code','Terima kod')}</button></p></>}
        {recoveryStep === 'password' && <><label>{tx('New password','Kata laluan baharu')}<span className="password-field"><input type={showRecoveryPassword ? 'text' : 'password'} required value={recoveryPassword} onChange={(event) => setRecoveryPassword(event.target.value)} /><PasswordVisibilityButton language={language} show={showRecoveryPassword} onClick={() => setShowRecoveryPassword((show) => !show)} label={tx('new password','kata laluan baharu')} /></span></label><label>{tx('Confirm password','Sahkan kata laluan')}<span className="password-field"><input type={showRecoveryConfirm ? 'text' : 'password'} required value={recoveryConfirm} onChange={(event) => setRecoveryConfirm(event.target.value)} /><PasswordVisibilityButton language={language} show={showRecoveryConfirm} onClick={() => setShowRecoveryConfirm((show) => !show)} label={tx('confirmation password','kata laluan pengesahan')} /></span></label></>}
        {recoveryError && <p className="login-error" role="alert">{txMessage(recoveryError)}</p>}
        <div className="modal-actions"><button className="secondary" type="button" onClick={() => setRecoveryOpen(false)}>{tx('Cancel','Batal')}</button><button className="primary" type="submit" disabled={recoveryLoading || (recoveryStep === 'otp' && otpTimeLeft <= 0)}>{recoveryLoading ? tx('Processing...','Memproses...') : recoveryStep === 'email' ? tx('Send OTP','Hantar OTP') : recoveryStep === 'otp' ? tx('Verify OTP','Sahkan OTP') : tx('Set Password','Tetapkan Kata Laluan')}</button></div>
      </form></div>}
    </div></section>
  </main>

  return <div className="app-shell">
    <aside className="sidebar"><a className="wordmark" href="#home" onClick={(event) => { event.preventDefault(); setSection('Transactions') }}>e-BAP <span>Back Office</span></a><nav aria-label="Menu utama">{menu.map((item) => <button key={item.name} className={`nav-link ${section === item.name ? 'active' : ''}`} onClick={() => { setSection(item.name); setQuery(''); setStatus(item.name === 'Items' ? 'All Status' : 'All Statuses'); if (item.name === 'Items') setItemRefreshKey((key) => key + 1) }}><Icon>{item.icon}</Icon>{isMalay ? ({ Transactions: 'Transaksi', Shift: 'Syif', Settlements: 'Penyelesaian', Items: 'Item', Settings: 'Tetapan' } as Record<Section, string>)[item.name] : item.name}</button>)}</nav><div className="sidebar-bottom"><div className="secure-dot"/>Sistem selamat<div className="version">e-BAP Admin · v1.0.0</div></div></aside>
    <div className="workspace"><header className="topbar"><div className="top-actions"><LanguageButtons language={language} onSelect={selectLanguage} /><div className="notification-wrap" ref={notificationWrapRef}><button type="button" className={`notification ${unreadNotificationCount > 0 ? 'has-unread' : ''}`} aria-label={`${isMalay ? 'Notifikasi' : 'Notifications'}${unreadNotificationCount ? `, ${unreadNotificationCount} ${isMalay ? 'belum dibaca' : 'unread'}` : ''}`} aria-expanded={notificationOpen} onClick={() => setNotificationOpen((open) => !open)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5a6 6 0 0 0-5-5.91V4a1 1 0 0 0-2 0v1.09A6 6 0 0 0 6 11v5l-2 2v1h16v-1z"/></svg>{unreadNotificationCount > 0 && <i />}</button>{notificationOpen && <section className="notification-panel" aria-label="Senarai notifikasi"><div className="notification-heading"><strong>{isMalay ? 'Notifikasi' : 'Notifications'}</strong><button type="button" onClick={markNotificationsRead} disabled={!unreadNotificationCount}>{isMalay ? 'Tandakan semua dibaca' : 'Mark all as read'}</button></div>{unreadNotifications.length === 0 ? <p className="notification-empty">{isMalay ? 'Tiada notifikasi baharu.' : 'No new notifications.'}</p> : <ul>{unreadNotifications.map((notification) => <li key={notification.id} className={`${notification.kind} ${readNotificationIds.includes(notification.id) ? 'read' : ''}`}><button type="button" onClick={() => { markNotificationRead(notification.id); if (notification.targetItemId) { setNotificationTargetItemId(notification.targetItemId); setQuery(''); setStatus('All Status') } setSection(notification.section); setNotificationOpen(false) }}><strong>{notification.title}</strong><span>{notification.message}</span></button></li>)}</ul>}</section>}</div><div className="avatar">{profileImageUrl ? <img className="avatar-image" src={profileImageUrl} alt={tx('Vendor profile picture','Gambar profil vendor')} onError={() => setProfileImageUrl(null)} /> : accountName.slice(0,2).toUpperCase()}</div><div className="account"><strong>{accountName}</strong><span>Vendor</span></div><button className="mobile-menu" onClick={() => setSection(section === 'Transactions' ? 'Shift' : 'Transactions')}>☰</button></div></header>
      <main className="main-content">
        {section === 'Transactions' && <><PageHeading language={language} title={tx('Transactions','Transaksi')} subtitle={tx('Vendor transaction history','Sejarah transaksi vendor')} lastUpdatedAt={lastUpdatedAt}/><div className="panel transactions-page"><div className="toolbar"><label className="search-input transaction-search"><Icon>⌕</Icon><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tx('Search transaction ID, item, payment, shift...','Cari ID transaksi, item, bayaran, syif...')} /></label><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="All Statuses">{tx('All Statuses','Semua Status')}</option><option value="Completed">{tx('Completed','Selesai')}</option></select><input aria-label={tx('Start date','Tarikh mula')} type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /><span className="date-dash">–</span><input aria-label={tx('End date','Tarikh akhir')} type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /><button className="secondary" onClick={() => setTransactionRefreshKey((key) => key + 1)} disabled={transactionsLoading}>{transactionsLoading ? tx('Loading...','Sedang dimuatkan...') : tx('Refresh','Muat semula')}</button><button className="secondary export" onClick={exportCsv} disabled={!filteredTransactions.length}><Icon>↧</Icon>{tx('Export CSV','Eksport CSV')}</button></div><div className="table-wrap"><table><thead><tr><th>{tx('Transaction ID','ID Transaksi')}</th><th>{tx('Shift','Syif')}</th><th>{tx('Payment','Bayaran')}</th><th>{tx('Items','Item')}</th><th>{tx('Total','Jumlah')}</th><th>{tx('Received','Diterima')}</th><th>{tx('Change','Baki')}</th><th>{tx('Date / Time','Tarikh / Masa')}</th></tr></thead><tbody>{filteredTransactions.map((row) => <tr key={row.id}><td className="mono">{row.id}</td><td>{row.shiftId ? `#${row.shiftId}` : '-'}</td><td><span className={`badge ${row.payment === 'Cash' ? 'open' : 'processing'}`}>{txStatus(row.payment)}</span></td><td><div className="transaction-item-list">{row.items.map((item, index) => <div key={`${row.id}-${index}`}><strong>{item.name} &times; {item.quantity}</strong><small>RM {item.unitPrice.toFixed(2)} {tx('each','setiap satu')} &middot; RM {item.lineTotal.toFixed(2)}</small></div>)}</div></td><td className="amount">RM {row.amount.toFixed(2)}</td><td>RM {row.amountReceived.toFixed(2)}</td><td>RM {row.changeAmount.toFixed(2)}</td><td>{row.date}</td></tr>)}</tbody></table>{transactionsError ? <div className="empty-state" role="alert"><strong>{tx('Unable to load transactions','Transaksi tidak dapat dimuatkan')}</strong><p>{txMessage(transactionsError)}</p></div> : transactionsLoading && transactions.length === 0 ? <div className="empty-state">{tx('Loading transactions...','Memuatkan transaksi...')}</div> : filteredTransactions.length === 0 && <Empty title={tx('No transactions found.','Tiada transaksi ditemui.')} text={tx('No database transactions match your filters.','Tiada transaksi yang sepadan dengan tapisan anda.')} icon="▱"/>}</div><TableFooter count={filteredTransactions.length} language={language} label={tx('transactions','transaksi')}/></div></>}

        {section === 'Shift' && <><PageHeading language={language} title={tx('Shift', 'Syif')}/><section className="panel shift-panel shift-page-panel"><div className="panel-title"><h2>{tx('Current Shift', 'Syif Semasa')}</h2>{shifts[0] && <span className={`badge ${shifts[0].shift_status === 'OPEN' ? 'open' : 'closed'}`}>{shifts[0].shift_status === 'OPEN' ? tx('Open','Terbuka') : tx('Closed','Ditutup')}</span>}</div>{shiftsLoading ? <div className="empty-state">{tx('Loading shift records...','Memuatkan rekod shift...')}</div> : shiftsError ? <div className="empty-state"><strong>{tx('Unable to load shift records','Rekod shift tidak dapat dimuatkan')}</strong><p>{isMalay ? shiftsError : shiftsError === 'Rekod shift tidak dapat dimuatkan' ? 'Unable to load shift records' : shiftsError}</p></div> : shifts[0] ? <div className="metric-grid shift-metrics">{[['Starting Cash', formatShiftMoney(shifts[0].sales_summary.starting_cash)], ['Cash Sales', formatShiftMoney(shifts[0].sales_summary.cash_sales)], ['QR Sales', formatShiftMoney(shifts[0].sales_summary.qr_sales)], ['Total Sales', formatShiftMoney(shifts[0].sales_summary.total_sales)], ['Expected Cash', formatShiftMoney(shifts[0].sales_summary.expected_cash)], ['Closing Cash', formatShiftMoney(shifts[0].sales_summary.closing_cash)], ['Discrepancy', formatShiftMoney(shifts[0].sales_summary.discrepancy)], ['Transactions', String(shifts[0].sales_summary.transaction_count)]].map(([label, value]) => <div className="metric-card" key={label}><span>{tx(label, ({'Starting Cash':'Tunai Permulaan','Cash Sales':'Jualan Tunai','QR Sales':'Jualan QR','Total Sales':'Jumlah Jualan','Expected Cash':'Tunai Dijangka','Closing Cash':'Tunai Penutup','Discrepancy':'Perbezaan','Transactions':'Transaksi'} as Record<string,string>)[label] ?? label)}</span><strong>{value}</strong></div>)}</div> : <div className="empty-state"><strong>{tx('No shift yet', 'Belum ada shift')}</strong><p>{tx('Shift records will appear here.', 'Rekod shift akan dipaparkan di sini.')}</p></div>}</section><section className="panel history-panel shift-page-panel"><div className="panel-title"><h2>{tx('Shift History', 'Sejarah Syif')}</h2></div>{shiftsLoading ? <div className="empty-state">{tx('Loading shift records...','Memuatkan rekod shift...')}</div> : <>{shiftsError ? <div className="empty-state"><strong>{tx('Unable to load shift records','Rekod shift tidak dapat dimuatkan')}</strong><p>{isMalay ? shiftsError : shiftsError === 'Rekod shift tidak dapat dimuatkan' ? 'Unable to load shift records' : shiftsError}</p></div> : <><div className="table-wrap"><table><thead><tr><th>{tx('Shift ID', 'ID Syif')}</th><th>{tx('Date', 'Tarikh')}</th><th>{tx('Start Time', 'Masa Mula')}</th><th>{tx('End Time', 'Masa Tamat')}</th><th>{tx('Starting Cash', 'Tunai Permulaan')}</th><th>{tx('Closing Cash', 'Tunai Penutup')}</th><th>{tx('Status', 'Status')}</th><th>{tx('Sales Details', 'Butiran Jualan')}</th></tr></thead><tbody>{shifts.map((shift) => <tr key={shift.shift_id}><td className="mono">#{shift.shift_id}</td><td>{formatShiftDate(shift.date)}</td><td>{formatShiftTime(shift.start_shift)}</td><td>{formatShiftTime(shift.end_shift)}</td><td>{formatShiftMoney(shift.starting_cash)}</td><td>{formatShiftMoney(shift.closing_cash)}</td><td><span className={`badge ${shift.shift_status === 'OPEN' ? 'open' : 'closed'}`}>{shift.shift_status === 'OPEN' ? tx('Open','Terbuka') : tx('Closed','Ditutup')}</span></td><td><button className="link-button" onClick={() => setSelectedShift(shift)}>{tx('View', 'Lihat')}</button></td></tr>)}</tbody></table></div>{shifts.length === 0 && <div className="empty-state"><strong>{tx('No shift history yet', 'Belum ada sejarah shift')}</strong><p>{tx('Shift records will appear here.', 'Rekod shift akan dipaparkan di sini.')}</p></div>}</>}<TableFooter count={shifts.length} language={language} label={tx('records', 'rekod')}/></>}</section></>}

        {section === 'Settlements' && <>
          <div className="settlement-heading-row"><PageHeading language={language} title={tx('Settlements','Penyelesaian')} subtitle={`${vendorBusinessName || accountName} - ${displayedSettlements.length} ${tx('settlements','penyelesaian')}`} /><button type="button" className="primary" onClick={() => { setWithdrawAmount(''); setWithdrawModalOpen(true) }}>{tx('Withdraw','Keluarkan')}</button></div>
          <div className="metric-grid settlement-metrics">
            {[
              [isMalay ? 'Jumlah Penyelesaian' : 'Settlement Total', `RM ${displayedSettlementSummary.total.toFixed(2)}`, ''],
              [isMalay ? 'Menunggu' : 'Pending', `RM ${displayedSettlementSummary.pending.toFixed(2)}`, 'orange'],
              [isMalay ? 'Sedang diproses' : 'Processing', `RM ${displayedSettlementSummary.processing.toFixed(2)}`, 'blue'],
              [isMalay ? 'Selesai' : 'Completed', `RM ${displayedSettlementSummary.completed.toFixed(2)}`, 'green'],
            ].map(([label, value, color]) => <div className="metric-card summary-card" key={label}><span>{label}</span><strong className={color}>{value}</strong></div>)}
          </div>
          <section className="panel settlements-panel settlements-page">
            {showingDemoSettlements && <div className="notice" role="status"><Icon>!</Icon>{tx('DEMO DATA - Sample settlements for preview only. No money was paid and this data is not saved to the database.','DATA DEMO - Contoh penyelesaian untuk pratonton sahaja. Tiada wang dibayar dan data ini tidak disimpan dalam pangkalan data.')}</div>}
            <div className="notice"><Icon>i</Icon>{tx('QR sales are grouped by day and become payable on the following day (T+1). Cash payments are excluded.','Jualan QR dikumpulkan mengikut hari dan dibayar pada hari berikutnya (T+1). Bayaran tunai tidak termasuk.')}</div>
            <div className="tabs">{['All', 'Pending', 'Processing', 'Completed'].map((tab) => <button key={tab} className={settlementTab === tab ? 'selected' : ''} onClick={() => setSettlementTab(tab)}>{txStatus(tab) === 'All' ? tx('All','Semua') : txStatus(tab)}</button>)}</div>
            <div className="toolbar">
              <label className="search-input"><Icon>⌕</Icon><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tx('Search settlement ID or bank reference...','Cari ID penyelesaian atau rujukan bank...')} /></label>
              <input type="date" aria-label={tx('Settlement start date','Tarikh mula settlement')} value={settlementStartDate} onChange={(event) => setSettlementStartDate(event.target.value)} />
              <span className="date-dash">–</span>
              <input type="date" aria-label={tx('Settlement end date','Tarikh akhir settlement')} value={settlementEndDate} onChange={(event) => setSettlementEndDate(event.target.value)} />
              <button className="secondary" onClick={() => setSettlementRefreshKey((key) => key + 1)} disabled={settlementsLoading}>{settlementsLoading ? tx('Loading...','Sedang dimuatkan...') : tx('Refresh','Muat semula')}</button>
              <button className="secondary export" onClick={exportSettlementsCsv} disabled={!filteredSettlements.length}><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0 5-5m-5 5-5-5"/><path d="M5 21h14"/></svg>{tx('Export CSV','Eksport CSV')}</button>
            </div>
            <div className="table-wrap">
              <table><thead><tr><th>{tx('Settlement ID','ID Penyelesaian')}</th><th>{tx('Settlement Date','Tarikh Penyelesaian')}</th><th>{tx('Vendor','Vendor')}</th><th>{tx('Amount','Amaun')}</th><th>{tx('Transactions','Transaksi')}</th><th>{tx('Status','Status')}</th><th>{tx('Bank Reference / Transfer','Rujukan Bank / Pindahan')}</th></tr></thead>
                <tbody>{filteredSettlements.map((settlement) => <tr key={settlement.settlement_id}>
                  <td className="mono">{settlement.is_demo ? `DEMO-${String(Math.abs(settlement.settlement_id)).padStart(3, '0')}` : `SET-${String(settlement.settlement_id).padStart(6, '0')}`}</td>
                  <td>{formatShiftDate(settlement.settlement_date)}</td>
                  <td>{settlement.vendor_name || vendorBusinessName || accountName}</td>
                  <td className="amount">RM {settlement.amount.toFixed(2)}</td>
                  <td>{settlement.transaction_count}</td>
                  <td><span className={`badge ${settlement.status.toLowerCase()}`}>{txStatus(settlement.status.charAt(0) + settlement.status.slice(1).toLowerCase())}</span></td>
                  <td>{settlement.bank_reference || <span className="date-dash">-</span>}</td>
                </tr>)}</tbody>
              </table>
              {settlementsError ? <div className="empty-state" role="alert"><strong>{tx('Unable to load settlements','Penyelesaian tidak dapat dimuatkan')}</strong><p>{txMessage(settlementsError)}</p></div>
                : settlementsLoading && settlements.length === 0 ? <div className="empty-state">{tx('Loading settlements...','Memuatkan penyelesaian...')}</div>
                  : filteredSettlements.length === 0 && <Empty title={tx('No settlements found.','Tiada penyelesaian ditemui.')} text={tx('Matured QR settlements will appear here.','Penyelesaian QR matang akan dipaparkan di sini.')} icon="v" />}
            </div>
            <TableFooter count={filteredSettlements.length} language={language} label={tx('settlements','penyelesaian')} />
          </section>
        </>}
        {section === 'Items' && <><PageHeading language={language} title={tx('Items / Menu', 'Item / Menu')}/> <div className="panel items-page"><div className="toolbar items-toolbar"><label className="search-input"><Icon>⌕</Icon><input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder={tx('Search items...', 'Cari item...')}/></label><select value={status} onChange={(event)=>setStatus(event.target.value)}><option value="All Status">{tx('All Status', 'Semua Status')}</option><option value="Active">{tx('Active', 'Aktif')}</option><option value="Inactive">{tx('Inactive', 'Tidak Aktif')}</option></select><div className="toolbar-spacer"/><input type="file" accept=".xlsx,.xls" onChange={importExcel} hidden id="items-upload"/><button className="secondary" disabled={importLoading} onClick={()=>document.getElementById('items-upload')?.click()}>{importLoading?tx('Uploading items...','Sedang memuat naik item...'):`↑ ${tx('Upload Items','Muat Naik Item')}`}</button><button className="secondary" onClick={exportCsv}><Icon>↧</Icon>{tx('Export CSV','Eksport CSV')}</button><button className="primary" onClick={openAddItem}>＋ {tx('Add','Tambah')}</button></div>{importError&&<div className="notice" role="alert">{txMessage(importError)}</div>}{importSuccess&&<div className="success-text" role="status" style={{padding:'0 20px 14px'}}>{txMessage(importSuccess)}</div>}<div className="table-wrap"><table><thead><tr><th>{tx('Item Name', 'Nama item')}</th><th>{tx('Quantity', 'Kuantiti')}</th><th>{tx('Unit Price', 'Harga seunit')}</th><th>{tx('Category', 'Kategori')}</th><th>{tx('Subcategory', 'Subkategori')}</th><th>{tx('Notes', 'Catatan')}</th><th>{tx('Status', 'Status')}</th><th>{tx('Eligibility', 'Kelayakan')}</th><th>{tx('Actions', 'Tindakan')}</th></tr></thead><tbody>{filteredItems.map((item,index)=><tr key={`${item.name}-${index}`} data-item-id={item.id} className={notificationTargetItemId === item.id ? 'notification-target-row' : undefined}><td><strong>{item.name}</strong></td><td>{item.quantity}</td><td className="amount">RM {item.unitPrice.toFixed(2)}</td><td>{item.category}</td><td>{item.subCategory || '—'}</td><td>{item.notes || '—'}</td><td><span className={`badge ${item.status==='Active'?'open':'closed'}`}>{item.status==='Active'?tx('Active','Aktif'):tx('Inactive','Tidak Aktif')}</span></td><td><span className={`badge ${item.aidEligible ? 'open' : 'closed'}`}>{item.aidEligible ? tx('Eligible','Layak') : tx('Non-eligible','Tidak layak')}</span></td><td><button type="button" className="link-button" onClick={()=>openEditItem(item)} aria-label={`${tx('Edit','Sunting')} ${item.name}`} title={tx('Edit item','Sunting item')} style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:32,height:32,padding:0,border:0,borderRadius:8,backgroundColor:"#2563EB",color:"#FFFFFF",marginRight:8}}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button><button type="button" className="link-button" onClick={()=>void deleteItem(item)} aria-label={`${tx('Delete','Padam')} ${item.name}`} title={tx('Delete item','Padam item')} style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:32,height:32,padding:0,border:0,borderRadius:8,backgroundColor:"#DC2626",color:"#FFFFFF"}}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button></td></tr>)}</tbody></table>{itemsLoading&&items.length===0&&<div className="empty-state">{tx('Loading items...','Memuatkan item...')}</div>}{filteredItems.length===0&&!itemsLoading&&<Empty title={tx('No items','Tiada item')} text={tx('Add an item to get started.','Tambah item untuk bermula.')} icon="▱"/>}</div><TableFooter count={filteredItems.length} language={language} label={tx('items', 'item')}/></div></>}

        {section === 'Settings' && <><PageHeading language={language} title={tx('Settings', 'Tetapan')} subtitle={tx('Manage your account information and preferences', 'Urus maklumat dan keutamaan akaun anda')}/> <section className="panel settings-panel settings-page"><div className="settings-section"><h2>{tx('Vendor Information', 'Maklumat Vendor')}</h2><div className="form-grid"><label>{tx('Business Name', 'Nama Perniagaan')}<input value={vendorBusinessName} onChange={(event) => setVendorBusinessName(event.target.value)} /></label><label>{tx('Email Address', 'Alamat E-mel')}<input value={vendorEmail} onChange={(event) => setVendorEmail(event.target.value)} type="email" /></label><label>{tx('Phone Number', 'Nombor Telefon')}<input value={vendorPhone} onChange={(event) => setVendorPhone(event.target.value)} type="tel" /></label><label>{tx('School Name', 'Nama Sekolah')}<input value={schoolName} onChange={(event) => setSchoolName(event.target.value)} /></label></div>{vendorInfoError && <p className="login-error" role="alert">{txMessage(vendorInfoError)}</p>}{vendorInfoMessage && <p className="success-text" role="status">{txMessage(vendorInfoMessage)}</p>}<button className="primary" onClick={saveVendorInformation} disabled={vendorInfoSaving}>{vendorInfoSaving ? tx('Saving...','Menyimpan...') : tx('Save Changes','Simpan Perubahan')}</button></div><div className="settings-section"><h2>{tx('Notification Preferences', 'Keutamaan Notifikasi')}</h2><p className="muted">{tx('Email alerts', 'Amaran e-mel')}</p>{notificationPreferenceOptions.map((option) => <label className="toggle-row" key={option.key}>{tx(option.label, ({'Pending verifications':'Pengesahan tertunda','New Help Centre tickets':'Tiket Pusat Bantuan baharu','Flagged withdrawals':'Pengeluaran ditandakan','BAP distribution completion':'Agihan BAP selesai'} as Record<string,string>)[option.label] ?? option.label)}<input type="checkbox" checked={preferences[option.key]} disabled={preferencesLoading || preferencesSaving} onChange={(event) => { setPreferences((current) => ({ ...current, [option.key]: event.target.checked })); setPreferencesMessage(''); setPreferencesError('') }}/><span className="toggle"/></label>)}{preferencesError && <p className="login-error" role="alert">{txMessage(preferencesError)}</p>}{preferencesMessage && <p className="success-text" role="status">{txMessage(preferencesMessage)}</p>}<button className="primary" onClick={saveNotificationPreferences} disabled={preferencesLoading || preferencesSaving}>{preferencesLoading ? tx('Loading...','Sedang dimuatkan...') : preferencesSaving ? tx('Saving...','Sedang menyimpan...') : tx('Save','Simpan')}</button></div><div className="settings-section system-info"><h2>{tx('System Information', 'Maklumat Sistem')}</h2><div><span><small>{tx('System Version', 'Versi Sistem')}</small>v1.0.0 (MVP)</span><span><small>{tx('Last Updated', 'Dikemas kini')}</small>{lastUpdatedAt ? new Intl.DateTimeFormat('en-MY', { dateStyle: 'long' }).format(lastUpdatedAt) : '-'}</span><span><small>{tx('Environment', 'Persekitaran')}</small>{tx('Demo / Prototype','Demo / Prototaip')}</span></div></div><button className="danger" onClick={logout}>{tx('Log Out', 'Log Keluar')}</button></section></>}
      </main>
    </div>
    {withdrawModalOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setWithdrawModalOpen(false) }}><form className="modal withdraw-modal" onSubmit={(event) => event.preventDefault()}><div className="modal-heading"><div><h2>{tx('Withdraw funds','Pengeluaran wang')}</h2><p className="muted">{tx('Enter the amount you want to withdraw.','Masukkan jumlah yang ingin dikeluarkan.')}</p></div><button type="button" className="close-button" onClick={() => setWithdrawModalOpen(false)} aria-label={tx('Close','Tutup')}>&times;</button></div><label>{tx('Amount (RM)','Jumlah (RM)')}<input autoFocus required type="number" min="0.01" step="0.01" value={withdrawAmount} onChange={(event) => setWithdrawAmount(event.target.value)} placeholder="0.00" /></label><div className="modal-actions"><button type="button" className="secondary" onClick={() => setWithdrawModalOpen(false)}>{tx('Cancel','Batal')}</button><button type="submit" className="primary">{tx('Withdraw','Keluarkan')}</button></div></form></div>}
    {selectedShift && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedShift(null) }}><section className="modal shift-detail-modal" role="dialog" aria-modal="true" aria-labelledby="shift-detail-title"><div className="modal-heading"><div><h2 id="shift-detail-title">{tx('Shift Details','Butiran Syif')}</h2><p className="muted">Shift #{selectedShift.shift_id} &#183; {formatShiftDate(selectedShift.date)}</p></div><button type="button" className="close-button" onClick={() => setSelectedShift(null)} aria-label={tx('Close','Tutup')}>&times;</button></div><div className="shift-detail-rows">{[['Starting Cash', formatShiftMoney(selectedShift.sales_summary.starting_cash)], ['Cash Sales', formatShiftMoney(selectedShift.sales_summary.cash_sales)], ['QR Sales', formatShiftMoney(selectedShift.sales_summary.qr_sales)], ['Total Sales', formatShiftMoney(selectedShift.sales_summary.total_sales)], ['Expected Cash', formatShiftMoney(selectedShift.sales_summary.expected_cash)], ['Closing Cash', formatShiftMoney(selectedShift.sales_summary.closing_cash)]].map(([label, value]) => <div className="shift-detail-row" key={label}><span>{tx(label, ({'Starting Cash':'Tunai Permulaan','Cash Sales':'Jualan Tunai','QR Sales':'Jualan QR','Total Sales':'Jumlah Jualan','Expected Cash':'Tunai Dijangka','Closing Cash':'Tunai Penutup'} as Record<string,string>)[label] ?? label)}</span><strong>{value}</strong></div>)}<div className="shift-detail-row"><span>{tx('Discrepancy','Perbezaan')}</span><strong className={Number(selectedShift.sales_summary.discrepancy ?? 0) === 0 ? 'shift-discrepancy-good' : 'shift-discrepancy-bad'}>{Number(selectedShift.sales_summary.discrepancy ?? 0) < 0 ? '-' : ''}{formatShiftMoney(Math.abs(Number(selectedShift.sales_summary.discrepancy ?? 0)))}</strong></div><div className="shift-detail-row last"><span>{tx('Transactions','Transaksi')}</span><strong>{String(selectedShift.sales_summary.transaction_count)}</strong></div></div></section></div>}    {showAdd&&<div className="modal-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setShowAdd(false)}}><form className="modal item-editor-modal" onSubmit={submitItem}><div className="modal-heading"><div><h2>{editingItem ? tx('Edit Item','Sunting Item') : tx('Add Item','Tambah Item')}</h2><p className="muted">{editingItem ? tx('Update item information.','Kemaskini maklumat item.') : tx('Enter new item/menu information.','Masukkan maklumat item/menu baharu.')}</p></div><button type="button" className="close-button" onClick={()=>setShowAdd(false)}>×</button></div><label>{tx('Item Name','Nama item')}<input required value={newName} onChange={(event)=>setNewName(event.target.value)} placeholder={tx('Example: Exercise book','Contoh: Buku latihan')}/></label><label>{tx('Item Quantity','Kuantiti item')}<input required type="number" min="0" step="1" value={newQuantity} onChange={(event)=>setNewQuantity(event.target.value)} placeholder="1"/></label><label>{tx('Unit Price (RM)','Harga seunit (RM)')}<input required type="number" min="0" step="0.01" value={newUnitPrice} onChange={(event)=>setNewUnitPrice(event.target.value)} placeholder="0.00"/></label><label>{tx('Category','Kategori')}<input required value={newCategory} onChange={(event)=>setNewCategory(event.target.value)} placeholder={tx('Example: Stationery','Contoh: Alat tulis')}/></label><label>{tx('Subcategory','Subkategori')}<input value={newSubCategory} onChange={(event)=>setNewSubCategory(event.target.value)} placeholder={tx('Example: Book','Contoh: Buku')}/></label><label>{tx('Basic Assistance Eligibility','Kelayakan Bantuan Asas')}<select value={newAidEligible ? "eligible" : "non_eligible"} onChange={(event)=>setNewAidEligible(event.target.value === "eligible")}><option value="eligible">{tx('Eligible','Layak')}</option><option value="non_eligible">{tx('Non-eligible','Tidak layak')}</option></select></label><label>{tx('Notes (optional)','Catatan (jika ada)')}<input value={newNotes} onChange={(event)=>setNewNotes(event.target.value)} placeholder={tx('Optional notes','Catatan pilihan')}/></label>{importError&&<div className="notice" role="alert">{txMessage(importError)}</div>}<div className="modal-actions"><button type="button" className="secondary" onClick={()=>{setShowAdd(false);setEditingItem(null)}}>{tx('Cancel','Batal')}</button><button type="submit" className="primary" disabled={itemSaving}>{itemSaving?tx('Saving...','Menyimpan...'):editingItem?tx('Save Changes','Simpan Perubahan'):tx('Save Item','Simpan Item')}</button></div></form></div>}
  </div>
}

function PageHeading({ title, subtitle, lastUpdatedAt, language }: { title: string; subtitle?: string; lastUpdatedAt?: Date | null; language: Language }) { const isMalay = language === 'ms'; return <div className="page-heading"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{lastUpdatedAt && <div className="updated"><Icon>◷</Icon>{isMalay ? 'Dikemas kini:' : 'Last Updated:'} {new Intl.DateTimeFormat('en-MY', { dateStyle: 'short', timeStyle: 'medium' }).format(lastUpdatedAt)}</div>}</div> }
function Empty({ title, text, icon }: { title: string; text: string; icon: string }) { return <div className="empty-state"><div className="empty-icon">{icon}</div><strong>{title}</strong><p>{text}</p></div> }
function TableFooter({ count, label, language }: { count: number; label: string; language: Language }) { const isMalay = language === 'ms'; return <footer className="table-footer"><span>{isMalay ? 'Jumlah' : 'Total'} {label}: <strong>{count}</strong></span><div className="pagination"><button disabled>‹</button><button className="page-number">1</button><button disabled>›</button></div><label>{isMalay ? 'Papar setiap halaman' : 'Show per page'} <select defaultValue="10"><option>10</option><option>25</option><option>50</option></select></label></footer> }

export default App

function LanguageButtons({ language, onSelect, className = '' }: { language: Language; onSelect: (language: Language) => void; className?: string }) { return <div className={`language-switch ${className}`} role="group" aria-label={language === 'ms' ? 'Pilih bahasa' : 'Choose language'}><button type="button" className={language === 'en' ? 'active' : ''} aria-pressed={language === 'en'} onClick={() => onSelect('en')}>ENG</button><button type="button" className={language === 'ms' ? 'active' : ''} aria-pressed={language === 'ms'} onClick={() => onSelect('ms')}>MY</button></div> }
