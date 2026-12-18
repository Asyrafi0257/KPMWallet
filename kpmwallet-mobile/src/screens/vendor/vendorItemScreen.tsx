import React, { useCallback, useMemo, useRef, useState } from 'react';
import { LocalizedText as Text } from '../../components/LocalizedText';
import {
  Animated,
  ScrollView,
  RefreshControl,
  StyleSheet,


  View,
  Pressable,
  useWindowDimensions,
  Modal,
  type GestureResponderEvent,
} from 'react-native';
import { LocalizedTextInput as TextInput } from '../../components/LocalizedTextInput';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { consumeNewCustomerRequest, getVendorItems, setVendorItems, type VendorItem } from './vendorItemsStore';
import api from '../../services/api';

type Category = string;

const categoryLabelTranslations: Record<string, { en: string; ms: string }> = {
  'food & drink': { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  'food and drink': { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  'food & drinks': { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  'food and drinks': { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  food: { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  drink: { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  drinks: { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  beverage: { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  beverages: { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  'makanan & minuman': { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  'makanan dan minuman': { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  makanan: { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  minuman: { en: 'Food & Drink', ms: 'Makanan & Minuman' },
  snacks: { en: 'Snacks', ms: 'Snek' },
  snek: { en: 'Snacks', ms: 'Snek' },
  snack: { en: 'Snacks', ms: 'Snek' },
  stationery: { en: 'Stationery', ms: 'Alat Tulis' },
  stationary: { en: 'Stationery', ms: 'Alat Tulis' },
  'school supplies': { en: 'Stationery', ms: 'Alat Tulis' },
  'alat tulis': { en: 'Stationery', ms: 'Alat Tulis' },
  'keperluan sekolah': { en: 'Stationery', ms: 'Alat Tulis' },
  clothing: { en: 'Clothing', ms: 'Pakaian' },
  clothes: { en: 'Clothing', ms: 'Pakaian' },
  apparel: { en: 'Clothing', ms: 'Pakaian' },
  pakaian: { en: 'Clothing', ms: 'Pakaian' },
  'pakaian sukan': { en: 'Clothing', ms: 'Pakaian' },
  'pakaian sekolah': { en: 'Clothing', ms: 'Pakaian' },
  'baju sukan': { en: 'Clothing', ms: 'Pakaian' },
  cenderamata: { en: 'Souvenirs', ms: 'Cenderamata' },
  souvenir: { en: 'Souvenirs', ms: 'Cenderamata' },
  souvenirs: { en: 'Souvenirs', ms: 'Cenderamata' },
  kelengkapan: { en: 'Equipment', ms: 'Kelengkapan' },
  equipment: { en: 'Equipment', ms: 'Kelengkapan' },
  'kelengkapan sekolah': { en: 'School Supplies', ms: 'Kelengkapan Sekolah' },
  'school equipment': { en: 'School Supplies', ms: 'Kelengkapan Sekolah' },
  'buku & bahan bacaan': { en: 'Books & Reading Materials', ms: 'Buku & Bahan Bacaan' },
  'books & reading materials': { en: 'Books & Reading Materials', ms: 'Buku & Bahan Bacaan' },
  'kelengkapan asrama': { en: 'Boarding Supplies', ms: 'Kelengkapan Asrama' },
  'boarding supplies': { en: 'Boarding Supplies', ms: 'Kelengkapan Asrama' },
  'kertas & bahan cetakan': { en: 'Paper & Printed Materials', ms: 'Kertas & Bahan Cetakan' },
  'kertas dan bahan cetakan': { en: 'Paper & Printed Materials', ms: 'Kertas & Bahan Cetakan' },
  'paper & printed materials': { en: 'Paper & Printed Materials', ms: 'Kertas & Bahan Cetakan' },
  'paper and printed materials': { en: 'Paper & Printed Materials', ms: 'Kertas & Bahan Cetakan' },
  other: { en: 'Other', ms: 'Lain-lain' },
  'lain-lain': { en: 'Other', ms: 'Lain-lain' },
};

function getCategoryLabel(category: string, language: string) {
  const normalized = category.trim().normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ');
  const canonicalGroup = normalizeCategory(category, '');
  const translation = categoryLabelTranslations[normalized]
    ?? (canonicalGroup !== 'Other' ? categoryLabelTranslations[canonicalGroup.toLocaleLowerCase()] : undefined);
  return translation ? translation[language === 'ms' ? 'ms' : 'en'] : category;
}

function getCategoryGroupKey(category: string) {
  const normalized = category.trim().normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ');
  const canonicalGroup = normalizeCategory(category, '');
  if (canonicalGroup !== 'Other') return canonicalGroup.toLocaleLowerCase();
  if (categoryLabelTranslations[normalized]) return categoryLabelTranslations[normalized].en.toLocaleLowerCase();
  return normalized;
}

function normalizeCategory(rawCategory: unknown, itemText: string): string {
  const category = String(rawCategory ?? '').trim();
  const normalizedCategory = category.toLocaleLowerCase().normalize('NFKC');
  const normalizedItem = itemText.toLocaleLowerCase().normalize('NFKC');
  const clothingPattern = /\b(clothing|clothes|apparel|pakaian|accessor(?:y|ies)|aksesori|rumah\s*sukan|sports?\s*house|sportswear|jerseys?|uniforms?|t[ -]?shirts?|shirts?|baju|seluar|pants|trousers|skirts?|socks?|shoes|kasut|hoodies?|jackets?|dresses?)\b/;
  const stationeryPattern = /\b(stationer(?:y|ies)|stationary|alat\s*tulis|office\s*(supplies|stationery)?|pejabat|school\s*supplies|pens?|pencils?|notebooks?|books?|erasers?|rulers?|highlighters?|files?|folders?|paper)\b/;
  const snackPattern = /\b(snacks?|snek|jajan|crisps?|chips|biscuits?|cookies?|crackers?|candy|sweets?|chocolates?|keropok|wafers?)\b/;
  const foodPattern = /\b(food|drink|beverages?|makanan|minuman|canteen|nasi|rice|noodles?|mee|bread|roti|bakery|kuih|water|juice|milo|coffee|tea|milk|eggs?)\b/;

  // Respect a recognized category first; use the item name/description when
  // the uploaded category is missing or too specific to be a common group.
  if (clothingPattern.test(normalizedCategory)) return 'Clothing';
  if (stationeryPattern.test(normalizedCategory)) return 'Stationery';
  if (snackPattern.test(normalizedCategory)) return 'Snacks';
  if (foodPattern.test(normalizedCategory)) return 'Food & Drink';
  if (clothingPattern.test(normalizedItem)) return 'Clothing';
  if (stationeryPattern.test(normalizedItem)) return 'Stationery';
  if (snackPattern.test(normalizedItem)) return 'Snacks';
  if (foodPattern.test(normalizedItem)) return 'Food & Drink';
  return 'Other';
}

function getClothingSubcategory(rawCategory: unknown, itemText: string): string {
  const category = String(rawCategory ?? '').trim();
  const normalizedCategory = category.toLocaleLowerCase().normalize('NFKC');
  const normalizedItem = itemText.toLocaleLowerCase().normalize('NFKC');
  const sportsHousePattern = /\b(rumah\s*sukan|sports?\s*house)\b/;
  const accessoriesPattern = /\b(accessor(?:y|ies)|aksesori)\b/;
  const uniformPattern = /\b(uniforms?|school\s*wear|pakaian\s*sekolah)\b/;
  const footwearPattern = /\b(shoes|kasut|socks?|footwear)\b/;
  const clothingCategoryPattern = /\b(clothing|clothes|apparel|pakaian)\b/;

  if (sportsHousePattern.test(normalizedCategory) || sportsHousePattern.test(normalizedItem)) return 'Sports House';
  if (accessoriesPattern.test(normalizedCategory) || accessoriesPattern.test(normalizedItem)) return 'Accessories';
  if (uniformPattern.test(normalizedCategory) || uniformPattern.test(normalizedItem)) return 'Uniforms';
  if (footwearPattern.test(normalizedCategory) || footwearPattern.test(normalizedItem)) return 'Footwear';
  if (/\b(t[ -]?shirts?|shirts?|baju)\b/.test(normalizedCategory) || /\b(t[ -]?shirts?|shirts?|baju)\b/.test(normalizedItem)) return 'Tops';
  if (/\b(seluar|pants|trousers|skirts?)\b/.test(normalizedCategory) || /\b(seluar|pants|trousers|skirts?)\b/.test(normalizedItem)) return 'Bottoms';

  if (category && !clothingCategoryPattern.test(normalizedCategory)) {
    return category.replace(/\s+/g, ' ');
  }
  return 'Other Clothing';
}

const formatPrice = (price: number) => `RM ${price.toFixed(2)}`;

function SwipeableCartItem({
  item,
  quantity,
  onUpdateQuantity,
  onRemove,
}: {
  item: VendorItem;
  quantity: number;
  onUpdateQuantity: (change: number) => void;
  onRemove: () => void;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const openOffset = useRef(0);
  const swipeDistance = 100;
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const dragOffset = useRef(0);
  const swipeStarted = useRef(false);

  const handleTouchStart = (event: GestureResponderEvent) => {
    touchStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
    dragOffset.current = openOffset.current;
    swipeStarted.current = false;
  };

  const handleTouchMove = (event: GestureResponderEvent) => {
    if (!touchStart.current) return;
    const dx = event.nativeEvent.pageX - touchStart.current.x;
    const dy = event.nativeEvent.pageY - touchStart.current.y;
    if (Math.abs(dx) <= 5 || Math.abs(dx) <= Math.abs(dy) * 0.7) return;

    swipeStarted.current = true;
    dragOffset.current = Math.max(-swipeDistance, Math.min(0, openOffset.current + dx));
    translateX.setValue(dragOffset.current);
    event.stopPropagation();
  };

  const finishSwipe = () => {
    touchStart.current = null;
    if (!swipeStarted.current) return;
    swipeStarted.current = false;
    openOffset.current = dragOffset.current < -50 ? -swipeDistance : 0;
    Animated.spring(translateX, {
      toValue: openOffset.current,
      useNativeDriver: true,
      bounciness: 0,
    }).start();
  };

  return (
    <View
      style={styles.cartSwipeContainer}
      onTouchStartCapture={handleTouchStart}
      onTouchMoveCapture={handleTouchMove}
      onTouchEndCapture={finishSwipe}
      onTouchCancelCapture={finishSwipe}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${item.name} from cart`}
        onPress={onRemove}
        style={styles.cartRemoveAction}
      >
        <Ionicons name="trash-outline" size={19} color="#FFFFFF" />
        <Text style={styles.cartRemoveText}>Remove</Text>
      </Pressable>
      <Animated.View
        style={[styles.cartItemRow, { transform: [{ translateX }] }]}
      >
        <View style={[styles.itemIcon, styles.cartItemIcon, { backgroundColor: item.background }]}>
          <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={20} color={item.tint} />
        </View>
        <View style={styles.cartItemInfo}>
          <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.itemDetail}>{formatPrice(item.price)} each</Text>
        </View>
        <View style={styles.quantityControl}>
          <Pressable onPress={() => onUpdateQuantity(-1)} style={styles.quantityButton} accessibilityRole="button" accessibilityLabel={`Remove one ${item.name}`}>
            <Ionicons name="remove" size={16} color="#1769E0" />
          </Pressable>
          <Text style={styles.quantityText}>{quantity}</Text>
          <Pressable onPress={() => onUpdateQuantity(1)} disabled={quantity >= item.stock} style={[styles.quantityButton, quantity >= item.stock && styles.quantityButtonDisabled]} accessibilityRole="button" accessibilityLabel={`Add one ${item.name}`}>
            <Ionicons name="add" size={16} color="#1769E0" />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const categoryVisuals: Record<string, Pick<VendorItem, 'icon' | 'tint' | 'background'>> = {
  'Food & Drink': { icon: 'fast-food-outline', tint: '#E68132', background: '#FFF1E5' },
  Snacks: { icon: 'ice-cream-outline', tint: '#D59B20', background: '#FFF7DF' },
  Stationery: { icon: 'book-outline', tint: '#7663C8', background: '#F0EDFF' },
  Clothing: { icon: 'shirt-outline', tint: '#287A6A', background: '#E8F6F2' },
  Other: { icon: 'pricetag-outline', tint: '#64748B', background: '#F1F5F9' },
};

function getCategoryVisual(category: string) {
  return categoryVisuals[normalizeCategory(category, '')] ?? categoryVisuals.Other;
}

const extraCategoryVisuals: Array<{ matches: RegExp; visual: Pick<VendorItem, 'icon' | 'tint' | 'background'> }> = [
  { matches: /souvenir|cenderamata/i, visual: { icon: 'gift-outline', tint: '#B45F93', background: '#FCEAF4' } },
  { matches: /boarding|asrama/i, visual: { icon: 'business-outline', tint: '#367A9B', background: '#E5F3F8' } },
  { matches: /equipment|kelengkapan/i, visual: { icon: 'construct-outline', tint: '#64748B', background: '#E8EDF4' } },
  { matches: /book|buku|reading/i, visual: { icon: 'library-outline', tint: '#7663C8', background: '#F0EDFF' } },
  { matches: /paper|kertas|printed|cetakan/i, visual: { icon: 'document-text-outline', tint: '#4F7D97', background: '#E9F3F8' } },
];

const additionalCategoryIcons = [
  'restaurant-outline', 'basketball-outline', 'medkit-outline', 'briefcase-outline',
  'cube-outline', 'hammer-outline', 'build-outline', 'school-outline',
  'water-outline', 'bus-outline', 'football-outline', 'flask-outline',
];

function getUniqueCategoryVisual(category: string, usedIcons: Set<string>, items: VendorItem[] = []) {
  const categoryVisual = extraCategoryVisuals.find(({ matches }) => matches.test(category))?.visual ?? getCategoryVisual(category);
  const boardingItem = /boarding|asrama/i.test(category)
    ? items.find((item) => item.icon !== categoryVisuals.Other.icon) ?? items[0]
    : undefined;
  const preferred = boardingItem
    ? { ...categoryVisual, icon: boardingItem.icon, tint: boardingItem.tint }
    : categoryVisual;
  const icon = usedIcons.has(preferred.icon)
    ? additionalCategoryIcons.find((candidate) => !usedIcons.has(candidate)) ?? preferred.icon
    : preferred.icon;
  usedIcons.add(icon);
  return { ...preferred, icon };
}

function getCategoryCardColor(index: number) {
  const hue = (index * 137.508) % 360;
  const saturation = 0.48;
  const lightness = 0.84;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const hueSegment = hue / 60;
  const secondary = chroma * (1 - Math.abs((hueSegment % 2) - 1));
  const [red, green, blue] = hueSegment < 1 ? [chroma, secondary, 0]
    : hueSegment < 2 ? [secondary, chroma, 0]
      : hueSegment < 3 ? [0, chroma, secondary]
        : hueSegment < 4 ? [0, secondary, chroma]
          : hueSegment < 5 ? [secondary, 0, chroma]
            : [chroma, 0, secondary];
  const toHex = (value: number) => Math.round((value + lightness - chroma / 2) * 255).toString(16).padStart(2, '0');
  return `#${toHex(red)}${toHex(green)}${toHex(blue)}`;
}

function getProductIcon(name: string, detail: string, fallbackIcon: string) {
  const productText = `${name} ${detail}`.toLocaleLowerCase();
  const productIconRules: Array<{ matches: RegExp; icon: string }> = [
    { matches: /cadar|selimut|bantal|bedsheets?|blankets?|pillows?|mattress|tilam|bedding/, icon: 'bed-outline' },
    { matches: /water|air mineral|bottle/, icon: 'water-outline' },
    { matches: /milo|coffee|kopi|tea|teh|juice|jus|milk|susu|beverage/, icon: 'cafe-outline' },
    { matches: /calculator|kalkulator/, icon: 'calculator-outline' },
    { matches: /pencils?|pens?|markers?|highlighters?|erasers?|rulers?|alat tulis/, icon: 'pencil-outline' },
    { matches: /books?|buku|novel|textbook|reading/, icon: 'book-outline' },
    { matches: /paper|kertas|folder|file|document|cetakan/, icon: 'document-text-outline' },
    { matches: /shirts?|baju|uniform|pakaian|jersey|hoodie/, icon: 'shirt-outline' },
    { matches: /shoes|kasut|socks?|stokin|footwear/, icon: 'footsteps-outline' },
    { matches: /backpack|back pack|school bag|beg sekolah|bag/, icon: 'bag-outline' },
    { matches: /basketball|football|bola|sports?/, icon: 'basketball-outline' },
    { matches: /snacks?|snek|chips|crisps|biscuits?|cookies?|candy|sweets?|chocolate|keropok/, icon: 'ice-cream-outline' },
    { matches: /food|makanan|rice|nasi|noodles?|mee|bread|roti|kuih/, icon: 'fast-food-outline' },
  ];
  return productIconRules.find((rule) => rule.matches.test(productText))?.icon ?? fallbackIcon;
}

function mapItemFromApi(raw: any): VendorItem {
  const name = String(raw.name ?? '');
  const detail = String(raw.description ?? '');
  const categoryName = String(raw.category ?? '').trim();
  const visualCategory = normalizeCategory(raw.category, `${name} ${detail}`);
  const category = categoryName || visualCategory;
  const subcategory = String(raw.sub_category ?? '').trim() || (visualCategory === 'Clothing'
    ? getClothingSubcategory(raw.category, `${name} ${detail}`)
    : 'Other');
  const visual = categoryVisuals[visualCategory];
  const icon = getProductIcon(name, detail, visual.icon);

  return {
    id: String(raw.item_id),
    name,
    detail: detail || category,
    price: Number(raw.price),
    stock: Number(raw.stock),
    aidEligible: raw.is_aid_eligible === true || raw.is_aid_eligible === 1 || raw.is_aid_eligible === '1',
    category,
    categoryName: categoryName || category,
    subcategory,
    ...visual,
    icon,
  };
}

export default function VendorItemScreen() {
  const navigation = useNavigation<any>();
  const { i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const [activeCategory, setActiveCategory] = useState('All');
  const pageScrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [query, setQuery] = useState('');
  const [itemList, setItemList] = useState<VendorItem[]>(getVendorItems);
  const [refreshing, setRefreshing] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartVisible, setCartVisible] = useState(false);
  const [cartInfoVisible, setCartInfoVisible] = useState(false);
  const [aidInfoVisible, setAidInfoVisible] = useState(false);

  const refreshItems = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await api.get('/items');
      const nextItems = (response.data as any[]).map(mapItemFromApi);
      setVendorItems(nextItems);
      setItemList(nextItems);
    } catch (error) {
      console.log('Failed to load items:', error);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    if (consumeNewCustomerRequest()) setCart({});
    setItemList(getVendorItems());
    void refreshItems();
  }, [refreshItems]));

  const categoryGroups = [...new Set(itemList.map((item) => item.category.trim()).filter(Boolean))]
    .reduce<Array<{ key: string; category: string; values: string[] }>>((groups, category) => {
      const key = getCategoryGroupKey(category);
      const existing = groups.find((group) => group.key === key);
      if (existing) existing.values.push(category);
      else groups.push({ key, category, values: [category] });
      return groups;
    }, [])
    .sort((first, second) => getCategoryLabel(first.category, i18n.language).localeCompare(getCategoryLabel(second.category, i18n.language)));
  const normalizedQuery = query.trim().toLowerCase();
  const filteredItems = itemList.filter((item) => {
    const matchesCategory = activeCategory === 'All' || getCategoryGroupKey(item.category) === activeCategory;
    const matchesSearch = !normalizedQuery ||
      `${item.name} ${item.detail} ${item.category} ${item.subcategory}`.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesSearch;
  });
  const mainCategoryCards = categoryGroups.map((group) => {
    const items = itemList.filter((item) => getCategoryGroupKey(item.category) === group.key);
    const matchesSearch = !normalizedQuery ||
      getCategoryLabel(group.category, i18n.language).toLowerCase().includes(normalizedQuery) ||
      items.some((item) => `${item.name} ${item.detail} ${item.subcategory}`.toLowerCase().includes(normalizedQuery));
    return { ...group, items, matchesSearch };
  }).filter((group) => group.matchesSearch);
  const usedCategoryIcons = new Set<string>();
  const mainCategoryCardsWithVisual = mainCategoryCards.map((category) => ({
    ...category,
    visual: getUniqueCategoryVisual(category.category, usedCategoryIcons, category.items),
  }));
  const selectedCategoryGroup = categoryGroups.find((group) => group.key === activeCategory);
  const subcategoryGroups = [...new Set(filteredItems.map((item) => item.subcategory || 'Other'))]
    .sort((first, second) => first.localeCompare(second))
    .map((subcategory) => ({
      name: subcategory,
      items: filteredItems
        .filter((item) => (item.subcategory || 'Other') === subcategory)
        .sort((first, second) => first.name.localeCompare(second.name)),
    }));
  const listGroups = selectedCategoryGroup ? [{
    heading: selectedCategoryGroup.category,
    subgroups: subcategoryGroups.map((subcategory) => ({
      heading: subcategory.name,
      items: subcategory.items,
    })),
  }] : [];
  const cartItems = itemList.filter((item) => (cart[item.id] ?? 0) > 0);
  const cartCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  const cartTotal = cartItems.reduce((total, item) => total + item.price * cart[item.id], 0);

  const updateCart = (itemId: string, change: number) => {
    setCart((current) => {
      const selectedItem = itemList.find((item) => item.id === itemId);
      if (change > 0 && selectedItem && (current[itemId] ?? 0) >= selectedItem.stock) return current;
      const nextQuantity = (current[itemId] ?? 0) + change;
      const next = { ...current };
      if (nextQuantity <= 0) delete next[itemId];
      else next[itemId] = nextQuantity;
      return next;
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        ref={pageScrollRef}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refreshItems()} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingHorizontal: Math.min(width * 0.055, 24) }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topLine}>
          <View style={styles.titleLine}>
            {activeCategory !== 'All' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to categories"
                onPress={() => {
                  setActiveCategory('All');
                  pageScrollRef.current?.scrollTo({ y: 0, animated: false });
                }}
                style={styles.categoryBackButton}
              >
                <Ionicons name="chevron-back" size={23} color="#152746" />
              </Pressable>
            )}
            <Text style={[styles.title, activeCategory !== 'All' && styles.categoryPageTitle]} numberOfLines={activeCategory === 'All' ? 1 : undefined}>
              {activeCategory === 'All' ? 'Items' : getCategoryLabel(selectedCategoryGroup?.category ?? activeCategory, i18n.language)}
            </Text>
            {activeCategory === 'All' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Info kelayakan Wallet Bantuan Asas"
                onPress={() => setAidInfoVisible(true)}
                style={({ pressed }) => [styles.aidInfoButton, pressed && styles.aidInfoButtonPressed]}
              >
                {({ pressed }) => (
                  <Ionicons name="information-circle-outline" size={21} color={pressed ? '#111827' : '#7B8798'} />
                )}
              </Pressable>
            )}
          </View>
          <View style={styles.headerActions}>
            <Pressable accessibilityRole="button" accessibilityLabel={`View cart, ${cartCount} items`} onPress={() => setCartVisible(true)} style={styles.addButton}>
              <Ionicons name="cart-outline" size={22} color="#FFFFFF" />
              {cartCount > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
        <Text style={styles.subtitle}>
          {activeCategory === 'All' ? 'Browse and manage your products' : 'Browse products by subcategory'}
        </Text>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={20} color="#8290A5" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search items"
            placeholderTextColor="#9AA6B7"
            style={styles.searchInput}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {query.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={19} color="#9AA6B7" />
            </Pressable>
          )}
        </View>

        {activeCategory === 'All' ? (
          <>
            <View style={styles.listHeading}>
              <Text style={styles.sectionTitle}>Category</Text>
              <Text style={styles.itemCount}>{mainCategoryCards.length} {i18n.language === 'ms' ? 'kategori' : 'categories'}</Text>
            </View>
            {mainCategoryCards.length > 0 ? (
              <View style={styles.categoryGrid}>
                {mainCategoryCardsWithVisual.map((category, categoryIndex) => {
                  return (
                    <Pressable
                      key={category.key}
                      accessibilityRole="button"
                      onPress={() => {
                        setActiveCategory(category.key);
                        pageScrollRef.current?.scrollTo({ y: 0, animated: false });
                      }}
                      style={({ pressed }) => [styles.mainCategoryCard, { backgroundColor: getCategoryCardColor(categoryIndex) }, pressed && styles.mainCategoryCardPressed]}
                    >
                      <View style={styles.mainCategoryIcon}>
                        <Ionicons name={category.visual.icon as keyof typeof Ionicons.glyphMap} size={29} color={category.visual.tint} />
                      </View>
                      <Text style={styles.mainCategoryName} numberOfLines={2}>{getCategoryLabel(category.category, i18n.language)}</Text>
                      <Text style={styles.mainCategoryCount}>{category.items.length} {i18n.language === 'ms' ? 'barang' : 'items'}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}><Ionicons name="search-outline" size={24} color="#8290A5" /></View>
                <Text style={styles.emptyTitle}>No categories found</Text>
                <Text style={styles.emptyText}>Try another search.</Text>
              </View>
            )}
          </>
        ) : (
          <>
        {filteredItems.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}><Ionicons name="search-outline" size={24} color="#8290A5" /></View>
            <Text style={styles.emptyTitle}>No items found</Text>
            <Text style={styles.emptyText}>Try another name or category.</Text>
          </View>
        ) : (
          listGroups.map((group, groupIndex) => {
            if (group.subgroups.every((subgroup) => subgroup.items.length === 0)) return null;
            return (
              <View key={`${activeCategory}-${group.heading}-${groupIndex}`} style={styles.group}>
                {activeCategory === 'All' && (
                  <View style={styles.groupHeading}>
                    <Text style={styles.groupTitle}>{getCategoryLabel(group.heading, i18n.language)}</Text>
                  </View>
                )}
                {group.subgroups.map((subgroup, subgroupIndex) => subgroup.items.length > 0 && (
                  <View key={`${group.heading}-${subgroup.heading}-${subgroupIndex}`}>
                    <View style={styles.groupHeading}>
                      <Text style={styles.groupTitle}>{subgroup.heading}</Text>
                    </View>
                    <View style={styles.subcategoryItemsCard}>
                    {subgroup.items.map((item, index) => (
                  <Pressable key={`${group.heading}-${item.id}-${index}`} style={[styles.itemCard, styles.itemCardGrouped, index > 0 && styles.itemCardDivider, item.stock <= 0 && styles.itemCardInactive]}>
                    <View style={[styles.itemIcon, { backgroundColor: item.stock <= 0 ? '#E5E7EB' : item.background }]}>
                        <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={22} color={item.stock <= 0 ? '#9CA3AF' : item.tint} />
                    </View>
                    <View style={styles.itemInfo}>
                      <Text style={[styles.itemName, item.stock <= 0 && styles.itemTextInactive]} numberOfLines={1}>{item.name}</Text>
                      <Text style={[styles.itemDetail, item.stock <= 0 && styles.itemTextInactive]} numberOfLines={1}>{item.categoryName}</Text>
                      <View style={[styles.eligibilityBadge, item.aidEligible ? styles.eligibilityBadgeEligible : styles.eligibilityBadgeIneligible]}>
                        <Text style={[styles.eligibilityText, item.aidEligible ? styles.eligibilityTextEligible : styles.eligibilityTextIneligible]}>
                          {item.aidEligible ? 'Eligible' : 'Non-eligible'}
                        </Text>
                      </View>
                      <View style={styles.stockLine}>
                        <View style={[styles.stockDot, item.stock <= 0 && styles.outOfStockDot, item.stock > 0 && item.stock <= 5 && styles.lowStockDot]} />
                        <Text style={[styles.stockText, item.stock <= 0 && styles.outOfStockText, item.stock > 0 && item.stock <= 5 && styles.lowStockText]}>
                          {item.stock <= 0 ? 'Out of stock' : item.stock <= 5 ? 'Low stock' : 'In stock'} · {item.stock}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.itemRight}>
                      <Text style={[styles.itemPrice, item.stock <= 0 && styles.itemTextInactive]}>{formatPrice(item.price)}</Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${item.name} to cart`}
                        disabled={(cart[item.id] ?? 0) >= item.stock}
                        onPress={() => updateCart(item.id, 1)}
                        style={[styles.addToCartButton, (cart[item.id] ?? 0) >= item.stock && styles.addToCartButtonDisabled]}
                      >
                        <Ionicons name="add" size={19} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  </Pressable>
                    ))}
                    </View>
                  </View>
                ))}
              </View>
            );
          })
        )}
          </>
        )}
        <View style={styles.bottomSpace} />
      </ScrollView>

      <Modal visible={cartVisible} animationType="slide" transparent onRequestClose={() => setCartVisible(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCartVisible(false)} accessibilityLabel="Close cart" />
          <View style={styles.cartSheet}>
            <View style={styles.cartHandle} />
            <View style={styles.cartHeader}>
              <View>
                <View style={styles.cartTitleLine}>
                  <Text style={styles.cartTitle}>Your cart</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="How to remove items"
                    onPress={() => setCartInfoVisible(true)}
                    style={styles.cartInfoButton}
                  >
                    <Ionicons name="information-circle-outline" size={19} color="#7B8798" />
                  </Pressable>
                </View>
                <Text style={styles.cartSubtitle}>{cartCount} {cartCount === 1 ? 'item' : 'items'}</Text>
              </View>
              <Pressable onPress={() => setCartVisible(false)} style={styles.closeCartButton} accessibilityRole="button" accessibilityLabel="Close cart">
                <Ionicons name="close" size={22} color="#52627A" />
              </Pressable>
            </View>

            {cartItems.length === 0 ? (
              <View style={styles.cartEmpty}>
                <View style={styles.cartEmptyIcon}><Ionicons name="cart-outline" size={26} color="#8290A5" /></View>
                <Text style={styles.emptyTitle}>Your cart is empty</Text>
                <Text style={styles.emptyText}>Add items to see them here.</Text>
              </View>
            ) : (
              <ScrollView style={styles.cartList} showsVerticalScrollIndicator={false}>
                {cartItems.map((item, index) => (
                  <SwipeableCartItem
                    key={`${item.id}-cart-${index}`}
                    item={item}
                    quantity={cart[item.id]}
                    onUpdateQuantity={(change) => updateCart(item.id, change)}
                    onRemove={() => updateCart(item.id, -cart[item.id])}
                  />
                ))}
              </ScrollView>
            )}

            <View style={styles.cartFooter}>
              <View style={styles.totalLine}>
                <Text style={styles.totalLabel}>Subtotal</Text>
                <Text style={styles.totalPrice}>{formatPrice(cartTotal)}</Text>
              </View>
              <Pressable
                style={[styles.checkoutButton, cartCount === 0 && styles.checkoutButtonDisabled]}
                disabled={cartCount === 0}
                onPress={() => {
                  setCartVisible(false);
                  navigation.navigate('Checkout', {
                    cartItems: cartItems.map((item) => ({
                      id: item.id,
                      name: item.name,
                      price: item.price,
                      quantity: cart[item.id],
                    })),
                  });
                }}
              >
                <Text style={styles.checkoutText}>Continue</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={aidInfoVisible} animationType="fade" transparent onRequestClose={() => setAidInfoVisible(false)}>
        <View style={styles.aidInfoBackdrop}>
          <View style={styles.aidInfoCard}>
            <View style={styles.aidInfoHeading}>
              <View style={styles.aidInfoIcon}><Ionicons name="information-circle" size={23} color="#1769E0" /></View>
              <Text style={styles.aidInfoTitle}>Item Eligibility Guidelines</Text>
            </View>
            <View style={styles.aidInfoRows}>
              <View style={styles.aidInfoSection}>
                <Text style={styles.aidInfoSectionTitle}>Eligible Items</Text>
                <Text style={styles.aidInfoBody}>Items approved for purchase using the Government Aid Wallet. These items must be related to students' educational and schooling needs.</Text>
              </View>
              <View style={styles.aidInfoSection}>
                <Text style={styles.aidInfoSectionTitle}>Non-Eligible Items</Text>
                <Text style={styles.aidInfoBody}>Items that are not approved for purchase using the Government Aid Wallet. These purchases must be made using the Parent Wallet or another permitted payment method.</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" onPress={() => setAidInfoVisible(false)} style={styles.aidInfoClose}>
              <Text style={styles.aidInfoCloseText}>Tutup</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={cartInfoVisible} animationType="fade" transparent onRequestClose={() => setCartInfoVisible(false)}>
        <View style={styles.aidInfoBackdrop}>
          <View style={styles.aidInfoCard}>
            <View style={styles.aidInfoHeading}>
              <View style={styles.aidInfoIcon}><Ionicons name="information-circle" size={23} color="#1769E0" /></View>
              <Text style={styles.aidInfoTitle}>Remove items</Text>
            </View>
            <View style={styles.aidInfoRows}>
              <View style={styles.aidInfoSection}>
                <Text style={styles.aidInfoBody}>Swipe left on an item to reveal the Remove button.</Text>
                <Text style={styles.aidInfoBody}>Your quantity controls remain available.</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" onPress={() => setCartInfoVisible(false)} style={styles.aidInfoClose}>
              <Text style={styles.aidInfoCloseText}>Tutup</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { paddingTop: 18, paddingBottom: 20 },
  topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleLine: { minHeight: 36, flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  categoryBackButton: { width: 30, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#152746', fontSize: 30, fontWeight: '800', letterSpacing: -0.7 },
  categoryPageTitle: { flex: 1, flexShrink: 1, fontSize: 23, lineHeight: 28, letterSpacing: -0.3 },
  addButton: { width: 46, height: 46, borderRadius: 16, backgroundColor: '#1769E0', alignItems: 'center', justifyContent: 'center', shadowColor: '#1769E0', shadowOpacity: 0.2, shadowRadius: 9, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  cartBadge: { position: 'absolute', top: -5, right: -5, minWidth: 19, height: 19, paddingHorizontal: 4, borderRadius: 10, backgroundColor: '#F15B5D', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F6F8FC' },
  cartBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  subtitle: { marginTop: 3, color: '#78879B', fontSize: 14 },
  searchBox: { height: 52, marginTop: 22, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8EDF4', borderRadius: 16 },
  searchInput: { flex: 1, marginLeft: 10, paddingVertical: 0, color: '#1D2D48', fontSize: 15 },
  filterRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 18, paddingBottom: 4, gap: 8 },
  categoryScroll: { flex: 1, minWidth: 0 },
  categoryRow: { gap: 9 },
  categoryChip: { minHeight: 38, paddingHorizontal: 15, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7ECF3', alignItems: 'center', justifyContent: 'center' },
  categoryChipSelected: { backgroundColor: '#1769E0', borderColor: '#1769E0' },
  categoryText: { color: '#66758B', fontSize: 13, fontWeight: '600' },
  categoryTextSelected: { color: '#FFFFFF' },
  aidInfoButton: { width: 32, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'transparent' },
  aidInfoButtonPressed: { backgroundColor: '#E8EDF4' },
  listHeading: { marginTop: 24, marginBottom: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: '#1B2C48', fontSize: 18, fontWeight: '700' },
  itemCount: { color: '#8491A4', fontSize: 12, fontWeight: '600' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 13, marginTop: 10 },
  mainCategoryCard: { width: '48.2%', minHeight: 166, padding: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 1, borderColor: '#E8EDF4', position: 'relative', shadowColor: '#1E3A5F', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.045, shadowRadius: 8, elevation: 1 },
  mainCategoryCardPressed: { opacity: 0.78 },
  mainCategoryIcon: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.72)' },
  mainCategoryName: { minHeight: 40, marginTop: 12, marginBottom: 22, color: '#1D2D48', fontSize: 14, fontWeight: '700', textAlign: 'center', textAlignVertical: 'center' },
  mainCategoryCount: { position: 'absolute', bottom: 10, right: 10, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.78)', color: '#52627A', fontSize: 10, fontWeight: '700' },
  group: { marginTop: 15 },
  groupHeading: { marginTop: 18, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  groupTitle: { color: '#334155', fontSize: 16, fontWeight: '700' },
  itemCard: { minHeight: 91, padding: 13, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#EDF0F5' },
  itemCardInactive: { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' },
  subcategoryItemsCard: { overflow: 'hidden', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 17, borderWidth: 1, borderColor: '#E8EDF4', backgroundColor: '#FFFFFF' },
  itemCardGrouped: { borderWidth: 0, borderRadius: 0 },
  itemCardDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#CBD5E1' },
  itemIcon: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  itemInfo: { flex: 1, marginLeft: 12, minWidth: 0 },
  itemName: { color: '#1D2D48', fontSize: 14, fontWeight: '700' },
  itemDetail: { marginTop: 3, color: '#8995A6', fontSize: 11 },
  eligibilityBadge: { alignSelf: 'flex-start', marginTop: 5, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  eligibilityBadgeEligible: { backgroundColor: '#E5F7ED' },
  eligibilityBadgeIneligible: { backgroundColor: '#F0F2F5' },
  eligibilityText: { fontSize: 10, fontWeight: '700' },
  eligibilityTextEligible: { color: '#218253' },
  eligibilityTextIneligible: { color: '#667085' },
  stockLine: { marginTop: 7, flexDirection: 'row', alignItems: 'center', gap: 5 },
  stockDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#35B779' },
  lowStockDot: { backgroundColor: '#EAA13B' },
  outOfStockDot: { backgroundColor: '#9CA3AF' },
  stockText: { color: '#74839A', fontSize: 10, fontWeight: '500' },
  lowStockText: { color: '#C78322' },
  outOfStockText: { color: '#6B7280' },
  itemTextInactive: { color: '#9CA3AF' },
  itemRight: { alignItems: 'flex-end', justifyContent: 'space-between', alignSelf: 'stretch', paddingVertical: 2, marginLeft: 8 },
  itemPrice: { color: '#1D2D48', fontSize: 13, fontWeight: '700' },
  addToCartButton: { width: 30, height: 30, borderRadius: 10, backgroundColor: '#1769E0', alignItems: 'center', justifyContent: 'center' },
  addToCartButtonDisabled: { backgroundColor: '#AEBBD0' },
  emptyState: { alignItems: 'center', paddingTop: 55, paddingBottom: 30 },
  emptyIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: '#E9EEF6', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { marginTop: 13, color: '#263852', fontSize: 15, fontWeight: '700' },
  emptyText: { marginTop: 5, color: '#8793A5', fontSize: 13 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(14, 27, 48, 0.42)' },
  aidInfoBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(14, 27, 48, 0.42)' },
  aidInfoCard: { width: '100%', padding: 20, borderRadius: 20, backgroundColor: '#FFFFFF' },
  aidInfoHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aidInfoIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#EEF5FF' },
  aidInfoTitle: { flex: 1, color: '#1B2C48', fontSize: 17, fontWeight: '800' },
  aidInfoRows: { marginTop: 16, gap: 16 },
  aidInfoSection: { gap: 5 },
  aidInfoSectionTitle: { color: '#1B2C48', fontSize: 14, fontWeight: '800' },
  aidInfoBody: { color: '#5F6F85', fontSize: 13, lineHeight: 19 },
  aidInfoClose: { minHeight: 44, marginTop: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: '#1769E0' },
  aidInfoCloseText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  cartSheet: { maxHeight: '82%', minHeight: 390, paddingTop: 10, paddingHorizontal: 22, paddingBottom: 22, backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  cartHandle: { width: 40, height: 4, marginBottom: 18, alignSelf: 'center', borderRadius: 2, backgroundColor: '#D8DEE8' },
  cartHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: '#EDF0F5' },
  cartTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cartTitle: { color: '#1B2C48', fontSize: 22, fontWeight: '800' },
  cartInfoButton: { width: 26, height: 28, alignItems: 'center', justifyContent: 'center' },
  cartSubtitle: { marginTop: 3, color: '#8491A4', fontSize: 12 },
  closeCartButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F1F4F8', alignItems: 'center', justifyContent: 'center' },
  cartEmpty: { flex: 1, minHeight: 210, alignItems: 'center', justifyContent: 'center' },
  cartEmptyIcon: { width: 58, height: 58, borderRadius: 19, backgroundColor: '#EDF2F8', alignItems: 'center', justifyContent: 'center' },
  cartList: { flexGrow: 0, marginTop: 4 },
  cartSwipeContainer: { minHeight: 76, position: 'relative', overflow: 'hidden' },
  cartRemoveAction: { position: 'absolute', top: 0, right: 0, bottom: 0, width: 88, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: '#DC2626' },
  cartRemoveText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  cartItemRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F6', backgroundColor: '#FFFFFF' },
  cartItemIcon: { width: 44, height: 44, borderRadius: 13 },
  cartItemInfo: { flex: 1, minWidth: 0, marginLeft: 11 },
  quantityControl: { flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 8 },
  quantityButton: { width: 28, height: 28, borderRadius: 9, backgroundColor: '#EEF4FF', alignItems: 'center', justifyContent: 'center' },
  quantityButtonDisabled: { opacity: 0.45 },
  quantityText: { minWidth: 14, color: '#263852', textAlign: 'center', fontSize: 13, fontWeight: '700' },
  cartFooter: { paddingTop: 16, borderTopWidth: 1, borderTopColor: '#EDF0F5' },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  totalLabel: { color: '#74839A', fontSize: 14, fontWeight: '600' },
  totalPrice: { color: '#1B2C48', fontSize: 18, fontWeight: '800' },
  checkoutButton: { minHeight: 52, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: 16, backgroundColor: '#1769E0' },
  checkoutButtonDisabled: { backgroundColor: '#AEBBD0' },
  checkoutText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  bottomSpace: { height: 24 },
});
