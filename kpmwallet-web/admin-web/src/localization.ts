import { useEffect } from 'react'

export type Language = 'en' | 'ms'

const entries: Array<[string, string]> = [
  ['Transactions', 'Transaksi'], ['Vendor transaction history', 'Sejarah transaksi vendor'], ['Transaction ID', 'ID Transaksi'],
  ['Vendor', 'Vendor'], ['Payment', 'Bayaran'], ['Cash', 'Tunai'], ['Items', 'Item'], ['Total', 'Jumlah'], ['Received', 'Diterima'], ['Change', 'Baki'],
  ['Date / Time', 'Tarikh / Masa'], ['All Statuses', 'Semua Status'], ['All Status', 'Semua Status'], ['Completed', 'Selesai'],
  ['Search transaction ID, item, payment, shift...', 'Cari ID transaksi, item, bayaran atau syif...'], ['Search settlement ID or bank reference...', 'Cari ID settlement atau rujukan bank...'],
  ['Search items...', 'Cari item...'], ['Refresh', 'Muat semula'], ['Loading...', 'Sedang dimuatkan...'], ['Export CSV', 'Eksport CSV'],
  ['No transactions found.', 'Tiada transaksi ditemui.'], ['No database transactions match your filters.', 'Tiada transaksi yang sepadan dengan tapisan anda.'],
  ['Unable to load transactions', 'Transaksi tidak dapat dimuatkan'], ['Loading transactions...', 'Memuatkan transaksi...'], ['transactions', 'transaksi'],
  ['Shift', 'Syif'], ['Shift Semasa', 'Syif Semasa'], ['Current Shift', 'Syif Semasa'], ['Sejarah Shift', 'Sejarah Syif'], ['Shift History', 'Sejarah Syif'],
  ['Starting Cash', 'Tunai Permulaan'], ['Cash Sales', 'Jualan Tunai'], ['QR Sales', 'Jualan QR'], ['Total Sales', 'Jumlah Jualan'],
  ['Expected Cash', 'Tunai Dijangka'], ['Closing Cash', 'Tunai Penutup'], ['Discrepancy', 'Perbezaan'], ['Transactions', 'Transaksi'],
  ['Shift ID', 'ID Syif'], ['Date', 'Tarikh'], ['Start Time', 'Masa Mula'], ['End Time', 'Masa Tamat'], ['Status', 'Status'], ['Sales Details', 'Butiran Jualan'],
  ['Terbuka', 'Open'], ['Ditutup', 'Closed'], ['Lihat', 'View'], ['Belum ada shift', 'No shift yet'], ['Belum ada sejarah shift', 'No shift history yet'],
  ['Rekod shift akan dipaparkan di sini.', 'Shift records will appear here.'], ['Rekod shift tidak dapat dimuatkan', 'Unable to load shift records'], ['Memuatkan rekod shift…', 'Loading shift records…'], ['rekod', 'records'],
  ['Settlements', 'Penyelesaian'], ['Settlement Total', 'Jumlah Penyelesaian'], ['Settlement Date', 'Tarikh Penyelesaian'], ['Settlement ID', 'ID Penyelesaian'],
  ['Pending', 'Menunggu'], ['Processing', 'Sedang Diproses'], ['Amount', 'Amaun'], ['Bank Reference / Transfer', 'Rujukan Bank / Pindahan'], ['Search settlement ID or bank reference...', 'Cari ID penyelesaian atau rujukan bank...'],
  ['DEMO DATA - Sample settlements for preview only. No money was paid and this data is not saved to the database.', 'DATA DEMO - Contoh penyelesaian untuk pratonton sahaja. Tiada wang dibayar dan data ini tidak disimpan dalam pangkalan data.'],
  ['QR sales are grouped by day and become payable on the following day (T+1). Cash payments are excluded.', 'Jualan QR dikumpulkan mengikut hari dan dibayar pada hari berikutnya (T+1). Bayaran tunai tidak termasuk.'],
  ['No settlements found.', 'Tiada penyelesaian ditemui.'], ['Matured QR settlements will appear here.', 'Penyelesaian QR matang akan dipaparkan di sini.'],
  ['Unable to load settlements', 'Penyelesaian tidak dapat dimuatkan'], ['Loading settlements...', 'Memuatkan penyelesaian...'], ['settlements', 'penyelesaian'],
  ['Items / Menu', 'Item / Menu'], ['Active', 'Aktif'], ['Inactive', 'Tidak Aktif'], ['Upload Items', 'Muat Naik Item'], ['Add', 'Tambah'], ['Nama item', 'Item Name'], ['Kuantiti', 'Quantity'],
  ['Harga seunit', 'Unit Price'], ['Kategori', 'Category'], ['Subkategori', 'Subcategory'], ['Catatan', 'Notes'], ['Eligibility', 'Kelayakan'], ['Actions', 'Tindakan'],
  ['Eligible', 'Layak'], ['Non-eligible', 'Tidak Layak'], ['No items', 'Tiada item'], ['Add an item to get started.', 'Tambah item untuk bermula.'], ['items', 'item'],
  ['Settings', 'Tetapan'], ['Urus maklumat dan keutamaan akaun anda', 'Manage your account information and preferences'], ['Maklumat Vendor', 'Vendor Information'],
  ['Nama Perniagaan', 'Business Name'], ['Alamat E-mel', 'Email Address'], ['Nombor Telefon', 'Phone Number'], ['Nama Sekolah', 'School Name'],
  ['Menyimpan...', 'Saving...'], ['Simpan Perubahan', 'Save Changes'], ['Notification Preferences', 'Keutamaan Notifikasi'], ['Email alerts', 'Amaran e-mel'],
  ['Pending verifications', 'Pengesahan tertunda'], ['New Help Centre tickets', 'Tiket Pusat Bantuan baharu'], ['Flagged withdrawals', 'Pengeluaran ditandakan'], ['BAP distribution completion', 'Agihan BAP selesai'],
  ['Loading...', 'Sedang dimuatkan...'], ['Saving...', 'Sedang menyimpan...'], ['Save', 'Simpan'], ['System Information', 'Maklumat Sistem'], ['System Version', 'Versi Sistem'], ['Last Updated', 'Dikemas Kini'], ['Environment', 'Persekitaran'], ['Demo / Prototype', 'Demo / Prototaip'], ['Log Out', 'Log Keluar'],
  ['Shift Details', 'Butiran Syif'], ['Cash Sales', 'Jualan Tunai'], ['QR Sales', 'Jualan QR'], ['Expected Cash', 'Tunai Dijangka'], ['Closing Cash', 'Tunai Penutup'],
  ['Edit Item', 'Edit Item'], ['Tambah Item', 'Add Item'], ['Kemaskini maklumat item.', 'Update item information.'], ['Masukkan maklumat item/menu baharu.', 'Enter new item/menu information.'],
  ['Kuantiti item', 'Item Quantity'], ['Harga seunit (RM)', 'Unit Price (RM)'], ['Kelayakan Bantuan Asas', 'Basic Assistance Eligibility'], ['Catatan (jika ada)', 'Notes (optional)'],
  ['Contoh: Buku latihan', 'Example: Exercise book'], ['Contoh: Alat tulis', 'Example: Stationery'], ['Contoh: Buku', 'Example: Book'], ['Catatan pilihan', 'Optional notes'],
  ['Batal', 'Cancel'], ['Simpan Item', 'Save Item'], ['Sahkan OTP', 'Verify OTP'], ['Hantar OTP', 'Send OTP'], ['Tetapkan Kata Laluan', 'Set Password'],
  ['Lupa Kata Laluan', 'Forgot Password'], ['Kata Laluan Baharu', 'New Password'], ['Pengesahan OTP', 'OTP Verification'], ['Masukkan kod OTP yang dihantar ke e-mel anda.', 'Enter the OTP sent to your email.'],
  ['Cipta kata laluan baharu (minimum 8 aksara).', 'Create a new password (minimum 8 characters).'], ['E-mel', 'Email'], ['Kod OTP', 'OTP Code'], ['Belum menerima kod?', 'Haven’t received the code?'],
  ['Receive code', 'Terima kod'], ['Sahkan kata laluan', 'Confirm password'], ['Tutup', 'Close'], ['Notifikasi', 'Notifications'], ['Tandakan semua dibaca', 'Mark all as read'], ['Tiada notifikasi baharu.', 'No new notifications.'],
  ['Mark all as read', 'Tandakan semua dibaca'], ['No new notifications.', 'Tiada notifikasi baharu.'], ['Secure system', 'Sistem selamat'], ['Sistem selamat', 'Secure system'], ['Back Office', 'Pejabat Operasi'],
  ['Log Masuk', 'Log In'], ['Masukkan Kata Laluan', 'Enter Password'], ['Masukkan emel anda untuk meneruskan', 'Enter your email to continue'],
  ['Selamat datang kembali. Sila masukkan kata laluan anda.', 'Welcome back. Please enter your password.'], ['Teruskan', 'Continue'], ['Kata Laluan', 'Password'],
  ['Masukkan kata laluan', 'Enter password'], ['Lupa kata laluan?', 'Forgot password?'], ['Ubah emel', 'Change email'], ['Sedang log masuk…', 'Logging in…'], ['Dompet Digital Pelajar', 'Student Digital Wallet'],
  ['Platform dompet digital sekolah yang menyeluruh: agihan e-BAP, top-up ibu bapa, transaksi peniaga, penyelesaian dan pengawalan kewangan pelajar dalam satu sistem selamat.', 'A complete school digital wallet for e-BAP distribution, parent top-ups, vendor transactions, settlements, and student financial controls in one secure system.'],
  ['Pilih bahasa', 'Choose language'], ['Main menu', 'Menu utama'], ['Menu utama', 'Main menu'], ['Notifications', 'Notifikasi'], ['Notification list', 'Senarai notifikasi'], ['Senarai notifikasi', 'Notification list'],
  ['Last Updated:', 'Dikemas kini:'], ['Show per page', 'Papar setiap halaman'], ['Total', 'Jumlah'], ['Each', 'Setiap'],
  ['transaksi', 'transactions'], ['transactions', 'transaksi'], ['rekod', 'records'], ['records', 'rekod'], ['penyelesaian', 'settlements'], ['settlements', 'penyelesaian'], ['item', 'items'], ['items', 'item'],
  ['Tarikh mula', 'Start date'], ['Tarikh akhir', 'End date'], ['Tarikh mula settlement', 'Settlement start date'], ['Tarikh akhir settlement', 'Settlement end date'],
  ['ID Shift', 'Shift ID'], ['Masa Mula', 'Start Time'], ['Masa Tamat', 'End Time'], ['Tunai Permulaan', 'Starting Cash'], ['Tunai Penutup', 'Closing Cash'], ['Butiran Jualan', 'Sales Details'],
  ['Search transaction ID, item, payment, shift...', 'Cari ID transaksi, item, bayaran atau syif...'], ['Uploading items...', 'Sedang memuat naik item...'], ['↑ Upload Items', '↑ Muat Naik Item'], ['＋ Add', '＋ Tambah'],
  ['ID transaksi', 'Transaction ID'], ['Cari ID transaksi, item, bayaran atau syif...', 'Search transaction ID, item, payment, shift...'], ['Muat semula', 'Refresh'], ['Eksport CSV', 'Export CSV'],
  ['Settlement masih diproses', 'Settlement is processing'], ['Stok habis:', 'Out of stock:'], ['Stok hampir habis:', 'Low stock:'], ['Item ini tiada stok.', 'This item is out of stock.'], ['Baki stok tinggal', 'Stock remaining'],
  ['Shift masih terbuka', 'Shift is still open'], ['Pastikan shift ditutup selepas operasi selesai.', 'Remember to close the shift after operations end.'],
  ['Buku', 'Book'], ['Tunai Permulaan', 'Starting Cash'], ['Masa Mula', 'Start Time'], ['Masa Tamat', 'End Time'], ['Tarikh', 'Date'], ['Status', 'Status'],
  ['Submit', 'Hantar'], ['Teruskan', 'Continue'], ['Simpan Perubahan', 'Save Changes'], ['Kata laluan baharu', 'New password'], ['Sahkan kata laluan', 'Confirm password'],
  ['Masukkan maklumat item/menu baharu.', 'Enter new item/menu information.'], ['Masukkan maklumat vendor.', 'Enter vendor information.'], ['Search', 'Cari'], ['Cari', 'Search'],
  ['Tidak dapat memuatkan rekod shift.', 'Unable to load shift records.'], ['Tidak dapat memuatkan settlement.', 'Unable to load settlements.'], ['Sila cuba lagi.', 'Please try again.'],
  ['Invalid email or password.', 'E-mel atau kata laluan tidak sah.'], ['Password must be at least 8 characters.', 'Kata laluan mesti sekurang-kurangnya 8 aksara.'],
  ['Settlement status', 'Status penyelesaian'], ['Vendor transaction history', 'Sejarah transaksi vendor'], ['Vendor Information', 'Maklumat Vendor'], ['Business Name', 'Nama Perniagaan'], ['Email Address', 'Alamat E-mel'], ['Phone Number', 'Nombor Telefon'], ['School Name', 'Nama Sekolah'],
  ['Cancel', 'Batal'], ['Close', 'Tutup'], ['View', 'Lihat'], ['No shift yet', 'Belum ada shift'], ['No shift history yet', 'Belum ada sejarah shift'],
  ['records', 'rekod'], ['Setiap halaman', 'Show per page'], ['Dikemas kini:', 'Last Updated:'], ['Muat Naik Item', 'Upload Items'], ['Tambah', 'Add'],
  ['Aktif', 'Active'], ['Tidak Aktif', 'Inactive'], ['Sedang Diproses', 'Processing'], ['Menunggu', 'Pending'], ['Selesai', 'Completed'], ['Jumlah Jualan', 'Total Sales'], ['Jualan Tunai', 'Cash Sales'], ['Jualan QR', 'QR Sales'], ['Tunai Dijangka', 'Expected Cash'], ['Perbezaan', 'Discrepancy'],
  ['Lupa Kata Laluan', 'Forgot Password'], ['Pengesahan OTP', 'OTP Verification'], ['Kata Laluan Baharu', 'New Password'], ['E-mel', 'Email'], ['Alamat E-mel', 'Email Address'],
  ['Nama item', 'Item name'], ['Kuantiti', 'Quantity'], ['Harga seunit', 'Unit price'], ['Subkategori', 'Subcategory'], ['Catatan', 'Notes'], ['Kelayakan', 'Eligibility'], ['Tindakan', 'Actions'], ['Jumlah', 'Total'], ['Diterima', 'Received'], ['Baki', 'Change'], ['Bayaran', 'Payment'],
  ['Nama Perniagaan', 'Business Name'], ['Alamat E-mel', 'Email Address'], ['Nombor Telefon', 'Phone Number'], ['Nama Sekolah', 'School Name'], ['Maklumat Vendor', 'Vendor Information'], ['Keutamaan Notifikasi', 'Notification Preferences'], ['Amaran e-mel', 'Email alerts'], ['Maklumat Sistem', 'System Information'], ['Versi Sistem', 'System Version'], ['Persekitaran', 'Environment'], ['Log Keluar', 'Log Out'],
  ['Tandakan semua dibaca', 'Mark all as read'], ['Tiada notifikasi baharu.', 'No new notifications.'], ['Pilihan bahasa', 'Language selection'], ['Pilih bahasa', 'Choose language'], ['Choose language', 'Pilih bahasa'],
  ['e-BAP Back Office', 'e-BAP Pejabat Operasi'], ['Dompet Digital Pelajar · Selamat, Mudah, Terkawal', 'Student Digital Wallet · Safe, Easy, Trusted'], ['e-BAP - Dompet Digital Pelajar', 'e-BAP - Student Digital Wallet'],
  ['Settlement Total', 'Jumlah Penyelesaian'], ['Items / Menu', 'Item / Menu'], ['Current Shift', 'Syif Semasa'], ['transactions', 'transaksi'], ['settlements', 'penyelesaian'],
  ['Total transactions:', 'Jumlah transaksi:'], ['Total settlements:', 'Jumlah penyelesaian:'], ['Total items:', 'Jumlah item:'], ['Total rekod:', 'Total records:'],
  ['OTP expires in', 'OTP tamat dalam'], ['OTP tamat dalam', 'OTP expires in'], ['OTP has expired', 'OTP telah tamat tempoh'], ['OTP telah tamat tempoh', 'OTP has expired'],
  ['Maklumat vendor berjaya dikemas kini.', 'Vendor information updated successfully.'], ['Vendor information updated successfully.', 'Maklumat vendor berjaya dikemas kini.'],
  ['Keutamaan notifikasi berjaya dikemas kini.', 'Notification preferences updated successfully.'], ['Notification preferences updated successfully.', 'Keutamaan notifikasi berjaya dikemas kini.'],
  ['Tidak dapat menghantar OTP.', 'Unable to send OTP.'], ['Unable to send OTP.', 'Tidak dapat menghantar OTP.'], ['OTP tidak sah.', 'Invalid OTP.'], ['Invalid OTP.', 'OTP tidak sah.'],
  ['Kata laluan berjaya ditukar. Sila log masuk.', 'Password changed successfully. Please log in.'], ['Password changed successfully. Please log in.', 'Kata laluan berjaya ditukar. Sila log masuk.'],
  ['Pilih bahasa', 'Choose language'], ['All', 'Semua'], ['Semua', 'All'], ['Masa Mula', 'Start Time'], ['Masa Tamat', 'End Time'], ['Settlement', 'Penyelesaian'],
]

const enToMs = new Map<string, string>()
const msToEn = new Map<string, string>()
for (const [english, malay] of entries) {
  enToMs.set(english, malay)
  msToEn.set(malay, english)
}
// Resolve legacy entries whose source text is already Malay and repeated pairs.
for (const [english, malay] of [
  ['Open', 'Terbuka'], ['Closed', 'Ditutup'], ['View', 'Lihat'], ['No shift yet', 'Belum ada shift'], ['No shift history yet', 'Belum ada sejarah shift'],
  ['Shift records will appear here.', 'Rekod shift akan dipaparkan di sini.'], ['Unable to load shift records', 'Rekod shift tidak dapat dimuatkan'], ['Loading shift records…', 'Memuatkan rekod shift…'],
  ['Item Name', 'Nama item'], ['Quantity', 'Kuantiti'], ['Unit Price', 'Harga seunit'], ['Category', 'Kategori'], ['Subcategory', 'Subkategori'], ['Notes', 'Catatan'],
  ['Saving...', 'Menyimpan...'], ['Save Changes', 'Simpan Perubahan'], ['Add Item', 'Tambah Item'], ['Update item information.', 'Kemaskini maklumat item.'], ['Enter new item/menu information.', 'Masukkan maklumat item/menu baharu.'],
  ['Item Quantity', 'Kuantiti item'], ['Unit Price (RM)', 'Harga seunit (RM)'], ['Basic Assistance Eligibility', 'Kelayakan Bantuan Asas'], ['Notes (optional)', 'Catatan (jika ada)'],
  ['Example: Exercise book', 'Contoh: Buku latihan'], ['Example: Stationery', 'Contoh: Alat tulis'], ['Example: Book', 'Contoh: Buku'], ['Optional notes', 'Catatan pilihan'],
  ['Cancel', 'Batal'], ['Verify OTP', 'Sahkan OTP'], ['Send OTP', 'Hantar OTP'], ['Set Password', 'Tetapkan Kata Laluan'], ['Forgot Password', 'Lupa Kata Laluan'],
  ['New Password', 'Kata Laluan Baharu'], ['OTP Verification', 'Pengesahan OTP'], ['Enter the OTP sent to your email.', 'Masukkan kod OTP yang dihantar ke e-mel anda.'],
  ['Create a new password (minimum 8 characters).', 'Cipta kata laluan baharu (minimum 8 aksara).'], ['Email', 'E-mel'], ['OTP Code', 'Kod OTP'], ['Haven’t received the code?', 'Belum menerima kod?'],
  ['Receive code', 'Terima kod'], ['Confirm password', 'Sahkan kata laluan'], ['Close', 'Tutup'], ['Notifications', 'Notifikasi'], ['Mark all as read', 'Tandakan semua dibaca'], ['No new notifications.', 'Tiada notifikasi baharu.'],
  ['Secure system', 'Sistem selamat'], ['Log In', 'Log Masuk'], ['Enter Password', 'Masukkan Kata Laluan'], ['Enter your email to continue', 'Masukkan emel anda untuk meneruskan'],
  ['Welcome back. Please enter your password.', 'Selamat datang kembali. Sila masukkan kata laluan anda.'], ['Continue', 'Teruskan'], ['Password', 'Kata Laluan'],
  ['Enter password', 'Masukkan kata laluan'], ['Forgot password?', 'Lupa kata laluan?'], ['Change email', 'Ubah emel'], ['Logging in…', 'Sedang log masuk…'],
  ['Choose language', 'Pilih bahasa'], ['Main menu', 'Menu utama'], ['Notification list', 'Senarai notifikasi'], ['Last Updated:', 'Dikemas kini:'], ['Show per page', 'Papar setiap halaman'],
  ['Business Name', 'Nama Perniagaan'], ['Email Address', 'Alamat E-mel'], ['Phone Number', 'Nombor Telefon'], ['School Name', 'Nama Sekolah'], ['Vendor Information', 'Maklumat Vendor'],
  ['Notification Preferences', 'Keutamaan Notifikasi'], ['Email alerts', 'Amaran e-mel'], ['System Information', 'Maklumat Sistem'], ['System Version', 'Versi Sistem'], ['Environment', 'Persekitaran'], ['Log Out', 'Log Keluar'],
  ['Search', 'Cari'], ['Search transaction ID, item, payment, shift...', 'Cari ID transaksi, item, bayaran atau syif...'], ['Refresh', 'Muat semula'], ['Export CSV', 'Eksport CSV'], ['No database transactions match your filters.', 'Tiada transaksi yang sepadan dengan tapisan anda.'], ['No transactions found.', 'Tiada transaksi ditemui.'],
  ['This item is out of stock.', 'Item ini tiada stok.'], ['Shift is still open', 'Shift masih terbuka'], ['Remember to close the shift after operations end.', 'Pastikan shift ditutup selepas operasi selesai.'],
  ['Unable to send OTP.', 'Tidak dapat menghantar OTP.'], ['Invalid OTP.', 'OTP tidak sah.'], ['Invalid email or password.', 'E-mel atau kata laluan tidak sah.'], ['Book', 'Buku'], ['Settlement is processing', 'Settlement masih diproses'],
  ['↑ Upload Items', '↑ Muat Naik Item'], ['＋ Add', '＋ Tambah'],
  ['Loading items...', 'Memuatkan item...'],
  ['Start date', 'Tarikh mula'], ['End date', 'Tarikh akhir'], ['Settlement start date', 'Tarikh mula settlement'], ['Settlement end date', 'Tarikh akhir settlement'],
  ['New password', 'Kata laluan baharu'], ['Unable to load shift records.', 'Tidak dapat memuatkan rekod shift.'], ['Unable to load settlements.', 'Tidak dapat memuatkan settlement.'], ['Please try again.', 'Sila cuba lagi.'], ['Eligibility', 'Kelayakan'],
  ['Manage your account information and preferences', 'Urus maklumat dan keutamaan akaun anda'], ['Shift History', 'Sejarah Shift'], ['Current Shift', 'Shift Semasa'], ['Shift ID', 'ID Shift'],
  ['Save Item', 'Simpan Item'], ['Create a new password (minimum 8 characters).', 'Cipta kata laluan baharu (minimum 8 aksara).'], ['Edit Item', 'Sunting Item'],
  ['Total', 'Jumlah'], ['Completed', 'Selesai'], ['Active', 'Aktif'], ['Inactive', 'Tidak Aktif'], ['Processing', 'Sedang Diproses'], ['Pending', 'Menunggu'],
] as Array<[string, string]>) {
  enToMs.set(english, malay)
  msToEn.set(malay, english)
}

// Legacy JSX contains some Malay-first pairs; keep Malay originals from being
// mistaken for English when the DOM language observer processes them.
for (const malaySource of [
  'Urus maklumat dan keutamaan akaun anda', 'Maklumat Vendor', 'Nama Perniagaan', 'Alamat E-mel', 'Nombor Telefon', 'Nama Sekolah',
  'Nama item', 'Kuantiti', 'Harga seunit', 'Kategori', 'Subkategori', 'Catatan', 'Menyimpan...', 'Simpan Perubahan', 'Tambah Item',
  'Kemaskini maklumat item.', 'Masukkan maklumat item/menu baharu.', 'Kuantiti item', 'Harga seunit (RM)', 'Kelayakan Bantuan Asas', 'Catatan (jika ada)',
  'Contoh: Buku latihan', 'Contoh: Alat tulis', 'Contoh: Buku', 'Catatan pilihan', 'Batal', 'Simpan Item', 'Sahkan OTP', 'Hantar OTP', 'Tetapkan Kata Laluan',
  'Lupa Kata Laluan', 'Kata Laluan Baharu', 'Pengesahan OTP', 'Masukkan kod OTP yang dihantar ke e-mel anda.', 'Cipta kata laluan baharu (minimum 8 aksara).',
  'E-mel', 'Kod OTP', 'Belum menerima kod?', 'Terima kod', 'Sahkan kata laluan', 'Tutup', 'Notifikasi', 'Tandakan semua dibaca', 'Tiada notifikasi baharu.',
  'Log Masuk', 'Masukkan Kata Laluan', 'Masukkan emel anda untuk meneruskan', 'Selamat datang kembali. Sila masukkan kata laluan anda.', 'Teruskan', 'Kata Laluan',
  'Masukkan kata laluan', 'Lupa kata laluan?', 'Ubah emel', 'Sedang log masuk…', 'Tarikh mula', 'Tarikh akhir', 'Tarikh mula settlement', 'Tarikh akhir settlement',
  'ID Shift', 'Masa Mula', 'Masa Tamat', 'Tunai Permulaan', 'Tunai Penutup', 'Butiran Jualan', 'Cari ID transaksi, item, bayaran atau syif...', 'Muat semula', 'Eksport CSV',
  'Stok habis:', 'Stok hampir habis:', 'Item ini tiada stok.', 'Baki stok tinggal', 'Shift masih terbuka', 'Pastikan shift ditutup selepas operasi selesai.', 'Sedang Diproses',
  'Jumlah Jualan', 'Jualan Tunai', 'Jualan QR', 'Tunai Dijangka', 'Perbezaan', 'Diterima', 'Baki', 'Bayaran', 'Kelayakan', 'Tindakan',
  'Aktif', 'Tidak Aktif', 'Sedang Diproses', 'Menunggu', 'Selesai', 'Muat Naik Item', 'Tambah', 'Log Keluar', 'Maklumat Sistem', 'Versi Sistem', 'Persekitaran', 'item',
  'Keutamaan Notifikasi', 'Amaran e-mel', 'Pengesahan tertunda', 'Tiket Pusat Bantuan baharu', 'Pengeluaran ditandakan', 'Agihan BAP selesai',
]) enToMs.delete(malaySource)
msToEn.delete('Manage your account information and preferences')

const textNodes = new WeakMap<Text, { source: string; rendered: string }>()
const attributeValues = new WeakMap<Element, Map<string, { source: string; rendered: string }>>()
const translatedAttributes = ['placeholder', 'aria-label', 'title']

function localizeValue(source: string, language: Language) {
  const trimmed = source.trim()
  const localized = (language === 'ms' ? enToMs : msToEn).get(trimmed)
  let value = localized ?? source
  if (!localized && language === 'ms') {
    if (trimmed.startsWith('Last Updated:')) value = trimmed.replace('Last Updated:', 'Dikemas kini:')
    else if (trimmed.startsWith('OTP expires in ')) value = trimmed.replace('OTP expires in ', 'OTP tamat dalam ')
    else if (trimmed.startsWith('RM ') && trimmed.endsWith(' transactions')) value = trimmed.replace(/ transactions$/, ' transaksi')
    else if (trimmed.startsWith('Out of stock: ')) value = trimmed.replace('Out of stock: ', 'Stok habis: ')
    else if (trimmed.startsWith('Low stock: ')) value = trimmed.replace('Low stock: ', 'Stok hampir habis: ')
    else if (trimmed.startsWith('Stock remaining ')) value = trimmed.replace('Stock remaining ', 'Baki stok tinggal ')
    else if (trimmed.startsWith('Settlement ')) value = trimmed.replace('Settlement ', 'Penyelesaian ')
    else if (trimmed.startsWith('Shift is still open')) value = trimmed.replace('Shift is still open', 'Shift masih terbuka')
    else if (trimmed.startsWith('This item is out of stock.')) value = trimmed.replace('This item is out of stock.', 'Item ini tiada stok.')
    else if (trimmed.startsWith('Remember to close the shift')) value = trimmed.replace('Remember to close the shift after operations end.', 'Pastikan shift ditutup selepas operasi selesai.')
    else if (trimmed.startsWith('OTP will be sent to ')) value = trimmed.replace('OTP will be sent to ', 'OTP akan dihantar ke ')
    else if (trimmed.startsWith('Settlement pending')) value = trimmed.replace('Settlement pending', 'Penyelesaian menunggu')
    else if (trimmed.startsWith('Settlement processing')) value = trimmed.replace('Settlement processing', 'Penyelesaian sedang diproses')
    else if (trimmed.startsWith('Settlement completed')) value = trimmed.replace('Settlement completed', 'Penyelesaian selesai')
    else if (trimmed.startsWith('Edit ')) value = trimmed.replace(/^Edit /, 'Sunting ')
    else if (trimmed.startsWith('Delete ')) value = trimmed.replace(/^Delete /, 'Padam ')
    else if (/^.+ - \d+ settlements$/.test(trimmed)) value = trimmed.replace(/settlements$/, 'penyelesaian')
  } else if (!localized && language === 'en') {
    if (trimmed.startsWith('Dikemas kini:')) value = trimmed.replace('Dikemas kini:', 'Last Updated:')
    else if (trimmed.startsWith('OTP tamat dalam ')) value = trimmed.replace('OTP tamat dalam ', 'OTP expires in ')
    else if (trimmed.startsWith('RM ') && trimmed.endsWith(' transaksi')) value = trimmed.replace(/ transaksi$/, ' transactions')
    else if (trimmed.startsWith('Stok habis: ')) value = trimmed.replace('Stok habis: ', 'Out of stock: ')
    else if (trimmed.startsWith('Stok hampir habis: ')) value = trimmed.replace('Stok hampir habis: ', 'Low stock: ')
    else if (trimmed.startsWith('Baki stok tinggal ')) value = trimmed.replace('Baki stok tinggal ', 'Stock remaining ')
    else if (trimmed.startsWith('Penyelesaian ')) value = trimmed.replace('Penyelesaian ', 'Settlement ')
    else if (trimmed.startsWith('Shift masih terbuka')) value = trimmed.replace('Shift masih terbuka', 'Shift is still open')
    else if (trimmed.startsWith('Item ini tiada stok.')) value = trimmed.replace('Item ini tiada stok.', 'This item is out of stock.')
    else if (trimmed.startsWith('Pastikan shift ditutup selepas operasi selesai.')) value = trimmed.replace('Pastikan shift ditutup selepas operasi selesai.', 'Remember to close the shift after operations end.')
    else if (trimmed.startsWith('OTP akan dihantar ke ')) value = trimmed.replace('OTP akan dihantar ke ', 'OTP will be sent to ')
    else if (trimmed.startsWith('Penyelesaian menunggu')) value = trimmed.replace('Penyelesaian menunggu', 'Settlement pending')
    else if (trimmed.startsWith('Penyelesaian sedang diproses')) value = trimmed.replace('Penyelesaian sedang diproses', 'Settlement processing')
    else if (trimmed.startsWith('Penyelesaian selesai')) value = trimmed.replace('Penyelesaian selesai', 'Settlement completed')
    else if (trimmed.startsWith('Notifikasi, ')) value = trimmed.replace('Notifikasi, ', 'Notifications, ').replace(' belum dibaca', ' unread')
    else if (trimmed.startsWith('Notifications, ')) value = trimmed.replace('Notifications, ', 'Notifikasi, ')
    else if (trimmed.startsWith('Sunting ')) value = trimmed.replace(/^Sunting /, 'Edit ')
    else if (trimmed.startsWith('Padam ')) value = trimmed.replace(/^Padam /, 'Delete ')
    else if (/^.+ - \d+ penyelesaian$/.test(trimmed)) value = trimmed.replace(/penyelesaian$/, 'settlements')
  }
  if (value === source) return source
  const leading = source.match(/^\s*/)?.[0] ?? ''
  const trailing = source.match(/\s*$/)?.[0] ?? ''
  return `${leading}${value}${trailing}`
}

function localizeSubtree(root: Node, language: Language) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  if (root.nodeType === Node.TEXT_NODE) nodes.push(root as Text)
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)

  for (const node of nodes) {
    if (!node.data.trim()) continue
    const parent = node.parentElement
    if (parent?.closest('.page-heading, .items-page, .transactions-page, .settlements-page, .settlement-metrics, .settings-page, .item-editor-modal, .shift-detail-modal, .login-page, .recovery-page')) continue
    if (parent?.closest('.shift-page-panel')) continue
    if (parent?.closest('.account, .avatar, .mono, .transaction-item-list')) continue
    if (parent?.closest('tbody') && !parent.closest('.badge, .link-button')) continue
    let state = textNodes.get(node)
    if (!state || node.data !== state.rendered) state = { source: node.data, rendered: node.data }
    const rendered = localizeValue(state.source, language)
    state.rendered = rendered
    textNodes.set(node, state)
    if (node.data !== rendered) node.data = rendered
  }

  const elements = root instanceof Element ? [root, ...root.querySelectorAll('*')] : root instanceof Document ? [...root.querySelectorAll('*')] : []
  for (const element of elements) {
    if (element.closest('.page-heading, .items-page, .transactions-page, .settlements-page, .settlement-metrics, .settings-page, .shift-page-panel, .item-editor-modal, .shift-detail-modal, .login-page, .recovery-page')) continue
    let values = attributeValues.get(element)
    for (const attribute of translatedAttributes) {
      const current = element.getAttribute(attribute)
      if (current === null) continue
      values ??= new Map()
      let state = values.get(attribute)
      if (!state || current !== state.rendered) state = { source: current, rendered: current }
      const rendered = localizeValue(state.source, language)
      state.rendered = rendered
      values.set(attribute, state)
      if (current !== rendered) element.setAttribute(attribute, rendered)
    }
    if (values) attributeValues.set(element, values)
  }
}

export function usePageLanguage(language: Language) {
  useEffect(() => {
    const root = document.body
    document.documentElement.lang = language === 'ms' ? 'ms' : 'en'
    localizeSubtree(root, language)
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'childList') record.addedNodes.forEach((node) => localizeSubtree(node, language))
        else if (record.type === 'characterData') localizeSubtree(record.target, language)
        else if (record.type === 'attributes') localizeSubtree(record.target, language)
      }
    })
    observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: translatedAttributes })
    return () => observer.disconnect()
  }, [language])
}
