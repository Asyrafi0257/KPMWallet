import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from 'react-i18next';
import { LocalizedText as Text } from '../../components/LocalizedText';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,


  View,
} from "react-native";
import { LocalizedTextInput as TextInput } from '../../components/LocalizedTextInput';
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import api from "../../services/api";

type Period = "today" | "week" | "month" | "all";
type SalesRecord = {
  shift_id: number;
  date: string;
  start_shift: string | null;
  end_shift: string | null;
  closed_at: string | null;
  starting_cash: number;
  cash_sales: number;
  qr_sales: number;
  total_sales: number;
  expected_cash: number;
  closing_cash: number;
  discrepancy: number;
  transaction_count: number;
};
type ClosedShift = {
  shift_id: number;
  date: string;
  start_shift: string | null;
  end_shift: string | null;
  closed_at: string | null;
  shift_status: "CLOSED";
  sales_summary: SalesRecord | null;
  transactions: Array<{
    transaction_id: number;
    transaction_code: string;
    payment: string;
    amount: number;
    created_at: string;
    items: Array<{ item_name: string; quantity: number }>;
  }>;
};

const periods: Array<{ key: Period; label: string }> = [
  { key: "all", label: "All" },
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
];
const money = (value: number) => `RM ${Number(value ?? 0).toFixed(2)}`;

const formatDate = (value: string, language: string) => {
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return "Date unavailable";
  return new Date(year, month - 1, day).toLocaleDateString(language === 'ms' ? 'ms-MY' : 'en-GB', {
    weekday: "long", day: "2-digit", month: "2-digit", year: "numeric",
  });
};

const formatShiftTime12Hour = (value: string | null) => {
  const match = value?.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "--:--";
  const hour = Number(match[1]);
  const minute = match[2];
  if (hour > 23) return "--:--";
  const period = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${minute} ${period}`;
};

export default function VendorTransactionScreen() {
  const navigation = useNavigation();
  const { i18n } = useTranslation();
  const [period, setPeriod] = useState<Period>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [records, setRecords] = useState<ClosedShift[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<ClosedShift | null>(null);
  const [expandedShiftId, setExpandedShiftId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => navigation.addListener("focus", () => setPeriod("all")), [navigation]);

  const loadRecords = useCallback(async () => {
    try {
      setError("");
      const response = await api.get<ClosedShift[]>("/shift/closed-history", {
        params: { period, search: debouncedSearch || undefined },
      });
      setRecords(response.data ?? []);
    } catch (requestError: any) {
      console.error("Failed to load closed shift records:", requestError?.response?.data ?? requestError);
      const message = requestError?.response?.data?.message;
      setError(Array.isArray(message) ? message.join("\n") : message || "Unable to load closed shifts. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [period, debouncedSearch]);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    void loadRecords();
  }, [loadRecords]));

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Transaction</Text>
            <Text style={styles.subtitle}>Closed shift sales</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={i18n.language === 'ms' ? 'Muat semula transaksi' : 'Refresh transactions'} hitSlop={6} style={({ pressed }) => [styles.refreshButton, pressed && styles.buttonPressed]} onPress={() => { setLoading(true); void loadRecords(); }}>
            <Ionicons name="refresh-outline" size={20} color="#4F46E5" />
          </Pressable>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={19} color="#64748B" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search shift ID"
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
            keyboardType="numeric"
            returnKeyType="search"
          />
          {!!search && (
            <Pressable accessibilityRole="button" accessibilityLabel={i18n.language === 'ms' ? 'Kosongkan carian' : 'Clear search'} style={styles.iconAction} onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={19} color="#94A3B8" />
            </Pressable>
          )}
        </View>

        <View style={styles.periodRow}>
          {periods.map((option) => {
            const selected = period === option.key;
            return (
              <Pressable
                key={option.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setPeriod(option.key)}
                style={({ pressed }) => [styles.periodChip, selected && styles.periodChipSelected, pressed && !selected && styles.buttonPressed]}
              >
                <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.periodText, selected && styles.periodTextSelected]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color="#4F46E5" />
            <Text style={styles.stateText}>Loading sales records...</Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Ionicons name="cloud-offline-outline" size={42} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Sales unavailable</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable accessibilityRole="button" style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]} onPress={() => { setLoading(true); void loadRecords(); }}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : records.length === 0 ? (
          <View style={styles.centerState}>
            <Ionicons name="receipt-outline" size={48} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No closed shifts found</Text>
            <Text style={styles.stateText}>
              {search ? "No closed shift matches that shift ID." : "Closed shift sales records will appear here."}
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            {records.map((record) => (
              <View key={record.shift_id}>
                <View style={styles.shiftCard}>
                    <View style={styles.shiftCardMain}>
                      <View style={styles.shiftIcon}>
                        <Ionicons name="calendar-outline" size={30} color="#FFFFFF" />
                      </View>
                      <View style={styles.shiftDivider} />
                      <View style={styles.shiftInfo}>
                        <View style={styles.shiftInfoHeader}>
                          <Text style={styles.shiftTitle}>SHIFT-{String(record.shift_id).padStart(2, '0')}</Text>
                          <View style={styles.closedBadge}>
                            <View style={styles.statusDot} />
                            <Text style={styles.closedBadgeText}>Ended</Text>
                          </View>
                        </View>
                        <View style={styles.shiftMetaRow}>
                          <Ionicons name="calendar-outline" size={17} color="#334155" />
                          <Text style={styles.shiftDate}>{formatDate(record.date, i18n.language)}</Text>
                        </View>
                        <View style={styles.shiftMetaRow}>
                          <Ionicons name="time-outline" size={17} color="#334155" />
                          <Text style={styles.shiftDate}>
                            {formatShiftTime12Hour(record.start_shift)} - {formatShiftTime12Hour(record.end_shift)}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.cardFooter}>
                      <Pressable accessibilityRole="button" style={({ pressed }) => [styles.detailButton, pressed && styles.buttonPressed]} onPress={() => setSelectedRecord(record)}>
                        <Text style={styles.detailButtonText}>Detail</Text>
                        <Ionicons name="arrow-forward" size={21} color="#0E7490" />
                      </Pressable>
                    </View>
                {record.transactions.length > 0 && (
                  <View style={styles.cardTransactions}>
                    <View style={styles.transactionSectionHeader}>
                      <Text style={styles.transactionsHeading}>Transactions</Text>
                      <Text style={styles.transactionMetaInline}>
                        {new Date(record.transactions[0].created_at).toLocaleString(i18n.language === 'ms' ? 'ms-MY' : 'en-GB', {
                          day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                        })}
                      </Text>
                    </View>
                    {record.transactions.slice(0, expandedShiftId === record.shift_id ? undefined : 2).map((transaction) => (
                      <View key={transaction.transaction_id} style={styles.transactionRow}>
                        <View style={styles.transactionInfo}>
                          <Text style={styles.transactionCode} numberOfLines={1}>
                            {transaction.transaction_code || `#${transaction.transaction_id}`} · {transaction.payment}
                          </Text>
                        </View>
                        <Text style={styles.transactionAmount}>{money(transaction.amount)}</Text>
                      </View>
                    ))}
                    {record.transactions.length > 2 && (
                      <Pressable
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.seeAllButton, pressed && styles.buttonPressed]}
                        onPress={() => setExpandedShiftId(expandedShiftId === record.shift_id ? null : record.shift_id)}
                      >
                        <Text style={styles.seeAllText}>
                          {expandedShiftId === record.shift_id ? "See less" : `See all (${record.transactions.length})`}
                        </Text>
                        <Ionicons name={expandedShiftId === record.shift_id ? "chevron-up" : "chevron-down"} size={15} color="#4F46E5" />
                      </Pressable>
                    )}
                  </View>
                )}
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <Modal visible={selectedRecord !== null} transparent animationType="fade" onRequestClose={() => setSelectedRecord(null)}>
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedRecord(null)}>
          <Pressable style={styles.detailModal} onPress={() => {}}>
            {selectedRecord && (
              <>
                <View style={styles.modalHeader}>
                  <View>
                    <Text style={styles.modalTitle}>Shift Details</Text>
                    <Text style={styles.modalSubtitle}>Shift #{selectedRecord.shift_id} · {formatDate(selectedRecord.date, i18n.language)}</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={i18n.language === 'ms' ? 'Tutup' : 'Close'} style={styles.iconAction} onPress={() => setSelectedRecord(null)}>
                    <Ionicons name="close-circle" size={27} color="#94A3B8" />
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {selectedRecord.sales_summary ? (
                    <>
                      <DetailRow label="Starting Cash" value={money(selectedRecord.sales_summary.starting_cash)} />
                      <DetailRow label="Cash Sales" value={money(selectedRecord.sales_summary.cash_sales)} />
                      <DetailRow label="QR Sales" value={money(selectedRecord.sales_summary.qr_sales)} />
                      <DetailRow label="Total Sales" value={money(selectedRecord.sales_summary.total_sales)} />
                      <DetailRow label="Expected Cash" value={money(selectedRecord.sales_summary.expected_cash)} />
                      <DetailRow label="Closing Cash" value={money(selectedRecord.sales_summary.closing_cash)} />
                      <DetailRow
                        label="Discrepancy"
                        value={`${selectedRecord.sales_summary.discrepancy < 0 ? "-" : ""}${money(Math.abs(selectedRecord.sales_summary.discrepancy))}`}
                        valueStyle={selectedRecord.sales_summary.discrepancy === 0 ? styles.discrepancyGood : styles.discrepancyBad}
                      />
                      <DetailRow label="Transactions" value={String(selectedRecord.sales_summary.transaction_count)} last />
                    </>
                  ) : (
                    <Text style={styles.stateText}>No sales summary was saved for this shift.</Text>
                  )}
                </ScrollView>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function DetailRow({
  label,
  value,
  last = false,
  valueStyle,
}: {
  label: string;
  value: string;
  last?: boolean;
  valueStyle?: object;
}) {
  return (
    <View style={[styles.detailRow, last && styles.detailRowLast]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, valueStyle]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  container: { flex: 1, width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 16 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 14, paddingBottom: 16 },
  title: { fontSize: 27, fontWeight: "800", color: "#1E1B4B", letterSpacing: -0.4 },
  subtitle: { marginTop: 4, fontSize: 14, color: "#64748B" },
  refreshButton: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0" },
  iconAction: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  buttonPressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
  searchBox: { height: 46, flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 13, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 13 },
  searchInput: { flex: 1, height: "100%", color: "#1E293B", fontSize: 13 },
  periodRow: { flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 14 },
  periodChip: { flex: 1, minWidth: 0, minHeight: 42, alignItems: "center", justifyContent: "center", paddingHorizontal: 7, borderRadius: 12, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0" },
  periodChipSelected: { backgroundColor: "#4F46E5", borderColor: "#4F46E5" },
  periodText: { fontSize: 12, fontWeight: "700", color: "#64748B", textAlign: "center" },
  periodTextSelected: { color: "#FFFFFF" },
  list: { paddingBottom: 30, gap: 12 },
  shiftCard: { paddingHorizontal: 14, paddingTop: 14, borderRadius: 21, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E0E7F0", shadowColor: "#0F172A", shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  shiftCardMain: { minHeight: 94, flexDirection: "row", alignItems: "center", gap: 11 },
  cardTransactions: { marginTop: 3, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#E7EAF0", borderBottomLeftRadius: 17, borderBottomRightRadius: 17, backgroundColor: "#FFFFFF" },
  transactionSectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 4 },
  shiftIcon: { width: 60, height: 60, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "#0E7490" },
  shiftDivider: { width: 1, height: 78, backgroundColor: "#CBD5E1" },
  shiftInfo: { flex: 1, minWidth: 0, gap: 6 },
  shiftInfoHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  shiftTitle: { flexShrink: 1, fontSize: 17, fontWeight: "800", color: "#172554" },
  shiftDate: { flexShrink: 1, fontSize: 12, color: "#334155" },
  shiftMetaRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  closedBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "#E5E7EB" },
  statusDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#64748B" },
  closedBadgeText: { fontSize: 12, fontWeight: "700", color: "#475569" },
  cardFooter: { marginTop: 11, borderTopWidth: 1, borderTopColor: "#D8E0EA", alignItems: "flex-end" },
  detailButton: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingHorizontal: 4 },
  detailButtonText: { fontSize: 15, fontWeight: "600", color: "#0E7490" },
  transactionsHeading: { marginBottom: 4, fontSize: 12, fontWeight: "800", color: "#64748B" },
  transactionRow: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  transactionInfo: { flex: 1, justifyContent: "center", gap: 3 },
  transactionCode: { fontSize: 12, color: "#64748B" },
  transactionMetaInline: { fontSize: 11, color: "#64748B" },
  transactionAmount: { fontSize: 12, fontWeight: "700", color: "#111827" },
  seeAllButton: { minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", justifyContent: "flex-start", gap: 5, paddingHorizontal: 2 },
  seeAllText: { fontSize: 13, fontWeight: "700", color: "#4F46E5" },
  centerState: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  stateText: { marginTop: 9, fontSize: 13, lineHeight: 19, color: "#64748B", textAlign: "center" },
  emptyTitle: { marginTop: 14, fontSize: 17, fontWeight: "800", color: "#1E1B4B", textAlign: "center" },
  retryButton: { minHeight: 44, marginTop: 14, paddingHorizontal: 20, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#4F46E5" },
  retryText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  modalOverlay: { flex: 1, justifyContent: "center", padding: 20, backgroundColor: "rgba(15,23,42,0.55)" },
  detailModal: { width: "100%", maxWidth: 520, maxHeight: "85%", alignSelf: "center", padding: 20, borderRadius: 20, backgroundColor: "#FFFFFF" },
  modalHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 14 },
  modalTitle: { fontSize: 20, fontWeight: "800", color: "#1E1B4B" },
  modalSubtitle: { marginTop: 4, fontSize: 12, color: "#64748B" },
  detailRow: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E7EAF0" },
  detailRowLast: { borderBottomWidth: 0 },
  detailLabel: { fontSize: 12, color: "#64748B" },
  detailValue: { fontSize: 12, fontWeight: "700", color: "#111827" },
  discrepancyGood: { color: "#15803D" },
  discrepancyBad: { color: "#DC2626" },
});
