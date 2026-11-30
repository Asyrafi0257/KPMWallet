import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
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
  items: string
  student: string
  vendor: string
  school: string
  walletTypeUsed: string
  amount: number
  date: string
  dateKey: string
  status: string
}

type ApiTransaction = {
  transaction_id: number
  transaction_code: string
  payment?: string
  wallet_type_used?: string | null
  student_name?: string | null
  vendor_name?: string | null
  school_name?: string | null
  amount: number
  created_at: string
  items?: Array<{ name: string; quantity: number }>
}

type MenuItem = { id: number; name: string; quantity: number; unitPrice: number; category: string; notes: string; status: string }

function mapMenuItem(item: { item_id: number; name: string; stock: number; price: number; category: string; description: string | null; is_active: boolean }): MenuItem {
  const quantity = Number(item.stock)
  return { id: item.item_id, name: item.name, quantity, unitPrice: Number(item.price), category: item.category ?? '', notes: item.description ?? '', status: item.is_active && quantity > 0 ? 'Active' : 'Inactive' }
}

function Icon({ children }: { children: string }) { return <span className="icon" aria-hidden="true">{children}</span> }
function matchesSearch(value: string, terms: string[]) {
  const normalized = value.toLowerCase()
  return terms.every((term) => normalized.includes(term))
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
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null)
  const [hasNewNotification] = useState(false)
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
  const [items, setItems] = useState<MenuItem[]>([])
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
  const [closingCash, setClosingCash] = useState('')
  const [shiftOpen, setShiftOpen] = useState(true)
  const [saved, setSaved] = useState(false)
  const [preferences, setPreferences] = useState([true, true, true, true])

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
            items: (transaction.items ?? []).map((item) => `${item.name} × ${item.quantity}`).join(', ') || '—',
            student: transaction.student_name || '—',
            vendor: transaction.vendor_name || accountName,
            school: transaction.school_name || schoolName,
            walletTypeUsed: transaction.wallet_type_used || '—',
            amount: Number(transaction.amount),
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
        if (!active || !profile.profile_image_url) return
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
      return
    }
    const token = sessionStorage.getItem('bapay_access_token')
    if (!token) return
    let active = true
    fetch(`${API_BASE_URL}/items/manage`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Tidak dapat memuatkan item daripada sistem.')
        return response.json()
      })
      .then((data: unknown) => { if (active && Array.isArray(data)) setItems(data.map(mapMenuItem)) })
      .catch((error: unknown) => { if (active) setImportError(error instanceof Error ? error.message : 'Tidak dapat memuatkan item.') })
    return () => { active = false }
  }, [loggedIn])

  const filteredTransactions = useMemo(() => transactions.filter((row) => {
    const formattedAmount = row.amount.toFixed(2)
    const matches = matchesSearch(`${row.id} ${row.items} ${row.student} ${row.vendor} ${row.school} ${row.walletTypeUsed} ${row.amount} ${formattedAmount} RM ${formattedAmount} ${row.date} ${row.status}`, [query.trim().toLowerCase()].filter(Boolean))
    const afterStart = !startDate || row.dateKey >= startDate
    const beforeEnd = !endDate || row.dateKey <= endDate
    return matches && afterStart && beforeEnd && (status === 'All Statuses' || row.status === status)
  }), [endDate, query, startDate, status, transactions])
  const filteredItems = useMemo(() => items.filter((item) => {
    const matches = matchesSearch(`${item.name} ${item.quantity} ${item.unitPrice} ${item.category} ${item.notes} ${item.status}`, [query.trim().toLowerCase()].filter(Boolean))
    return matches && (status === 'All Status' || item.status === status)
  }), [items, query, status])

  const exportCsv = () => {
    const rows = section === 'Items' ? filteredItems : filteredTransactions
    if (!rows.length) return
    const csv = [Object.keys(rows[0]).join(','), ...rows.map((row) => Object.values(row).join(','))].join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    link.download = `${section.toLowerCase()}-e-bap.csv`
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
      setImportSuccess(`${imported.length} item berjaya diimport dan disimpan.`)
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
    sessionStorage.removeItem('bapay_account_name')
    setProfileImageUrl(null)
    setLoggedIn(false)
    setPassword('')
    setLoginStep('email')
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
    <aside className="sidebar"><a className="wordmark" href="#home" onClick={(event) => { event.preventDefault(); setSection('Transactions') }}>e-BAP <span>Back Office</span></a><nav aria-label="Menu utama">{menu.map((item) => <button key={item.name} className={`nav-link ${section === item.name ? 'active' : ''}`} onClick={() => { setSection(item.name); setQuery(''); setStatus(item.name === 'Items' ? 'All Status' : 'All Statuses') }}><Icon>{item.icon}</Icon>{item.name}</button>)}</nav><div className="sidebar-bottom"><div className="secure-dot"/>Sistem selamat<div className="version">e-BAP Admin · v1.0.0</div></div></aside>
    <div className="workspace"><header className="topbar"><div className="top-actions"><button className="notification" aria-label="Notifikasi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>{hasNewNotification && <i />}</button><div className="avatar">{profileImageUrl ? <img className="avatar-image" src={profileImageUrl} alt="Gambar profil vendor" onError={() => setProfileImageUrl(null)} /> : accountName.slice(0,2).toUpperCase()}</div><div className="account"><strong>{accountName}</strong><span>Vendor</span></div><button className="mobile-menu" onClick={() => setSection(section === 'Transactions' ? 'Shift' : 'Transactions')}>☰</button></div></header>
      <main className="main-content">
        {section === 'Transactions' && <><PageHeading title="Transactions" subtitle="Vendor transaction history" lastUpdatedAt={lastUpdatedAt}/><div className="panel"><div className="toolbar"><label className="search-input transaction-search"><Icon>⌕</Icon><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ID, student, vendor, school, wallet..." /></label><select value={status} onChange={(event) => setStatus(event.target.value)}><option>All Statuses</option><option>Completed</option></select><input aria-label="Tarikh mula" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /><span className="date-dash">—</span><input aria-label="Tarikh akhir" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /><button className="secondary" onClick={() => setTransactionRefreshKey((key) => key + 1)} disabled={transactionsLoading}>{transactionsLoading ? 'Loading...' : 'Refresh'}</button><button className="secondary export" onClick={exportCsv} disabled={!filteredTransactions.length}><Icon>↧</Icon>Export CSV</button></div><div className="table-wrap"><table><thead><tr><th>Transaction ID</th><th>Student</th><th>Vendor</th><th>School</th><th>Items</th><th>Wallet Type Used</th><th>Amount</th><th>Date / Time</th><th>Status</th></tr></thead><tbody>{filteredTransactions.map((row) => <tr key={row.id}><td className="mono">{row.id}</td><td>{row.student}</td><td>{row.vendor}</td><td>{row.school}</td><td>{row.items}</td><td>{row.walletTypeUsed}</td><td className="amount">RM {row.amount.toFixed(2)}</td><td>{row.date}</td><td><span className={`badge ${row.status.toLowerCase()}`}>{row.status}</span></td></tr>)}</tbody></table>{transactionsError ? <div className="empty-state" role="alert"><strong>Unable to load transactions</strong><p>{transactionsError}</p></div> : transactionsLoading && transactions.length === 0 ? <div className="empty-state">Loading transactions...</div> : filteredTransactions.length === 0 && <Empty title="No transactions found." text="No database transactions match your filters." icon="▱"/>}</div><TableFooter count={filteredTransactions.length} label="transactions"/></div></>}

        {section === 'Shift' && <><PageHeading title="Shift"/><section className="panel shift-panel"><div className="panel-title"><h2>Syif Semasa</h2><span className={`badge ${shiftOpen ? 'open' : 'closed'}`}>{shiftOpen ? 'Terbuka' : 'Ditutup'}</span></div><div className="metric-grid shift-metrics">{[['▱','Starting Cash','RM 100.00'],['＄','Cash Sales','RM 10.50'],['▦','QR Sales','RM 0.00'],['▤','Total Sales','RM 10.50'],['▣','Expected Cash','RM 110.50'],['✓','Closing Cash',shiftOpen ? '–' : `RM ${Number(closingCash || 0).toFixed(2)}`],['!','Discrepancy',shiftOpen ? '–' : `RM ${(Number(closingCash || 0)-110.5).toFixed(2)}`],['♧','Transactions','1']].map(([icon,label,value]) => <div className="metric-card" key={label}><Icon>{icon}</Icon><span>{label}</span><strong>{value}</strong></div>)}</div>{shiftOpen && <div className="closing-row"><label>Tunai Penutup<input type="number" min="0" step="0.01" value={closingCash} onChange={(event) => setClosingCash(event.target.value)} placeholder="0.00"/></label><button className="primary" onClick={() => setShiftOpen(false)}>Tutup Syif</button></div>}</section><section className="panel history-panel"><div className="panel-title"><h2>Sejarah Syif</h2></div><div className="table-wrap"><table><thead><tr><th>Dibuka</th><th>Status</th><th>Tunai Permulaan</th><th>Jangkaan</th><th>Tunai Penutup</th><th>Percanggahan</th><th>Tindakan</th></tr></thead><tbody><tr><td>10/8/2026, 3:11:00 PTG</td><td><span className="badge open">Terbuka</span></td><td>RM 100.00</td><td>RM 110.50</td><td>–</td><td>–</td><td><button className="link-button" onClick={() => window.alert('Butiran syif semasa')}>Lihat</button></td></tr><tr><td>30/7/2026, 4:56:52 PTG</td><td><span className="badge closed">Ditutup</span></td><td>RM 100.00</td><td>RM 100.00</td><td>RM 100.00</td><td className="success-text">RM 0.00</td><td><button className="link-button" onClick={() => window.alert('Butiran syif terdahulu')}>Lihat</button></td></tr></tbody></table></div><TableFooter count={2} label="rekod"/></section></>}

        {section === 'Settlements' && <><PageHeading title="Settlements" subtitle="SKSB Bookstore — 0 settlements"/><div className="metric-grid settlement-metrics">{[['Settlement Total','RM 0.00',''],['Pending','RM 0.00','orange'],['Processing','RM 0.00','blue'],['Completed','RM 0.00','green']].map(([label,value,color])=><div className="metric-card summary-card" key={label}><span>{label}</span><strong className={color}>{value}</strong></div>)}</div><section className="panel settlements-panel"><div className="notice"><Icon>ⓘ</Icon>Settlements are processed automatically T+1 (next day) to the vendor bank account.</div><div className="tabs">{['All','Pending','Processing','Completed'].map((tab)=><button key={tab} className={settlementTab === tab ? 'selected' : ''} onClick={()=>setSettlementTab(tab)}>{tab}</button>)}</div><div className="toolbar"><label className="search-input"><Icon>⌕</Icon><input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Search settlement id, vendor..."/></label><input type="date" aria-label="Tarikh mula"/><span className="date-dash">—</span><input type="date" aria-label="Tarikh akhir"/><button className="secondary export" onClick={exportCsv}><Icon>↧</Icon>Export CSV</button></div><div className="table-wrap"><table><thead><tr><th>Settlement ID</th><th>Settled Date</th><th>Vendor</th><th>Amount</th><th>Settlement Status</th><th>Bank Reference / Transfer</th></tr></thead></table><Empty title="No settlement records found." text="No settlement records found." icon="▤"/></div><TableFooter count={0} label="settlements"/></section></>}

        {section === 'Items' && <><PageHeading title="Items / Menu"/><div className="panel"><div className="toolbar"><label className="search-input"><Icon>⌕</Icon><input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Search items..."/></label><select value={status} onChange={(event)=>setStatus(event.target.value)}><option>All Status</option><option>Active</option><option>Inactive</option></select><div className="toolbar-spacer"/><input type="file" accept=".xlsx,.xls" onChange={importExcel} hidden id="items-upload"/><button className="secondary" disabled={importLoading} onClick={()=>document.getElementById('items-upload')?.click()}>{importLoading?'Uploading items...':'↑ Upload Items'}</button><button className="secondary" onClick={exportCsv}><Icon>↧</Icon>Export CSV</button><button className="primary" onClick={openAddItem}>＋ Add</button></div>{importError&&<div className="notice" role="alert">{importError}</div>}{importSuccess&&<div className="success-text" role="status" style={{padding:'0 20px 14px'}}>{importSuccess}</div>}<div className="table-wrap"><table><thead><tr><th>Nama item</th><th>Kuantiti</th><th>Harga seunit</th><th>Kategori</th><th>Catatan</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filteredItems.map((item,index)=><tr key={`${item.name}-${index}`}><td><strong>{item.name}</strong></td><td>{item.quantity}</td><td className="amount">RM {item.unitPrice.toFixed(2)}</td><td>{item.category}</td><td>{item.notes || '—'}</td><td><span className={`badge ${item.status==='Active'?'open':'closed'}`}>{item.status}</span></td><td><button type="button" className="link-button" onClick={()=>openEditItem(item)} aria-label={`Edit ${item.name}`} title="Edit item" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:32,height:32,padding:0,border:0,borderRadius:8,backgroundColor:"#2563EB",color:"#FFFFFF",marginRight:8}}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button><button type="button" className="link-button" onClick={()=>void deleteItem(item)} aria-label={`Delete ${item.name}`} title="Delete item" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:32,height:32,padding:0,border:0,borderRadius:8,backgroundColor:"#DC2626",color:"#FFFFFF"}}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button></td></tr>)}</tbody></table>{filteredItems.length===0&&<Empty title="No items" text="Add an item to get started." icon="▱"/>}</div><TableFooter count={filteredItems.length} label="items"/></div></>}

        {section === 'Settings' && <><PageHeading title="Settings" subtitle="Urus maklumat dan keutamaan akaun anda"/><section className="panel settings-panel"><div className="settings-section"><h2>Maklumat Vendor</h2><div className="form-grid"><label>Nama Perniagaan<input defaultValue={accountName}/></label><label>Alamat E-mel<input defaultValue={email} type="email"/></label><label>Nombor Telefon<input defaultValue="+60 12-345 6789"/></label><label>Nama Sekolah<input value={schoolName} onChange={(event)=>setSchoolName(event.target.value)}/></label></div><button className="primary" onClick={()=>{const value=schoolName.trim();localStorage.setItem('bapay_school_name',value);setSchoolName(value);setSaved(true);window.setTimeout(()=>setSaved(false),2500)}}>Simpan Perubahan</button>{saved&&<span className="saved-note">Perubahan berjaya disimpan.</span>}</div><div className="settings-section"><h2>Notification Preferences</h2><p className="muted">Email alerts</p>{['Pending verifications','New Help Centre tickets','Flagged withdrawals','BAP distribution completion'].map((name,index)=><label className="toggle-row" key={name}>{name}<input type="checkbox" checked={preferences[index]} onChange={()=>setPreferences(preferences.map((value,i)=>i===index?!value:value))}/><span className="toggle"/></label>)}<button className="primary" onClick={()=>{setSaved(true);window.setTimeout(()=>setSaved(false),2500)}}>Save</button></div><div className="settings-section system-info"><h2>System Information</h2><div><span><small>System Version</small>v1.0.0 (MVP)</span><span><small>Last Updated</small>2 July 2026</span><span><small>Environment</small>Demo / Prototype</span></div></div><button className="danger" onClick={logout}>Log Out</button></section></>}
      </main>
    </div>
    {showAdd&&<div className="modal-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setShowAdd(false)}}><form className="modal" onSubmit={submitItem}><div className="modal-heading"><div><h2>{editingItem ? 'Edit Item' : 'Tambah Item'}</h2><p className="muted">{editingItem ? 'Kemaskini maklumat item.' : 'Masukkan maklumat item/menu baharu.'}</p></div><button type="button" className="close-button" onClick={()=>setShowAdd(false)}>×</button></div><label>Nama item<input required value={newName} onChange={(event)=>setNewName(event.target.value)} placeholder="Contoh: Buku latihan"/></label><label>Kuantiti item<input required type="number" min="0" step="1" value={newQuantity} onChange={(event)=>setNewQuantity(event.target.value)} placeholder="1"/></label><label>Harga seunit (RM)<input required type="number" min="0" step="0.01" value={newUnitPrice} onChange={(event)=>setNewUnitPrice(event.target.value)} placeholder="0.00"/></label><label>Kategori<input required value={newCategory} onChange={(event)=>setNewCategory(event.target.value)} placeholder="Contoh: Alat tulis"/></label><label>Catatan (jika ada)<input value={newNotes} onChange={(event)=>setNewNotes(event.target.value)} placeholder="Catatan pilihan"/></label>{importError&&<div className="notice" role="alert">{importError}</div>}<div className="modal-actions"><button type="button" className="secondary" onClick={()=>{setShowAdd(false);setEditingItem(null)}}>Batal</button><button type="submit" className="primary" disabled={itemSaving}>{itemSaving?'Menyimpan...':editingItem?'Simpan Perubahan':'Simpan Item'}</button></div></form></div>}
  </div>
}

function PageHeading({ title, subtitle, lastUpdatedAt }: { title: string; subtitle?: string; lastUpdatedAt?: Date | null }) { return <div className="page-heading"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{lastUpdatedAt && <div className="updated"><Icon>◷</Icon>Last Updated: {new Intl.DateTimeFormat('en-MY', { dateStyle: 'short', timeStyle: 'medium' }).format(lastUpdatedAt)}</div>}</div> }
function Empty({ title, text, icon }: { title: string; text: string; icon: string }) { return <div className="empty-state"><div className="empty-icon">{icon}</div><strong>{title}</strong><p>{text}</p></div> }
function TableFooter({ count, label }: { count: number; label: string }) { return <footer className="table-footer"><span>Total {label}: <strong>{count}</strong></span><div className="pagination"><button disabled>‹</button><button className="page-number">1</button><button disabled>›</button></div><label>Show per page <select defaultValue="10"><option>10</option><option>25</option><option>50</option></select></label></footer> }

export default App
