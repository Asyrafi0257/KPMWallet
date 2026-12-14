import React, { useCallback, useMemo, useState } from 'react';
import { LocalizedText as Text } from '../../components/LocalizedText';
import {
  ScrollView,
  RefreshControl,
  StyleSheet,


  View,
  Pressable,
  useWindowDimensions,
  Modal,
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

function mapItemFromApi(raw: any): VendorItem {
  const visualByCategory: Record<Category, Pick<VendorItem, 'icon' | 'tint' | 'background'>> = {
    'Food & Drink': { icon: 'fast-food-outline', tint: '#E68132', background: '#FFF1E5' },
    Snacks: { icon: 'gift-outline', tint: '#D59B20', background: '#FFF7DF' },
    Stationery: { icon: 'book-outline', tint: '#7663C8', background: '#F0EDFF' },
    Clothing: { icon: 'shirt-outline', tint: '#287A6A', background: '#E8F6F2' },
    Other: { icon: 'pricetag-outline', tint: '#64748B', background: '#F1F5F9' },
  };
  const name = String(raw.name ?? '');
  const detail = String(raw.description ?? '');
  const categoryName = String(raw.category ?? '').trim();
  const visualCategory = normalizeCategory(raw.category, `${name} ${detail}`);
  const category = categoryName || visualCategory;
  const subcategory = String(raw.sub_category ?? '').trim() || (visualCategory === 'Clothing'
    ? getClothingSubcategory(raw.category, `${name} ${detail}`)
    : 'Other');
  const visual = visualByCategory[visualCategory];
  const icon = name.toLowerCase().includes('water')
    ? 'water-outline'
    : name.toLowerCase().includes('milo')
      ? 'cafe-outline'
      : name.toLowerCase().includes('pen')
        ? 'pencil-outline'
        : visual.icon;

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
  const [query, setQuery] = useState('');
  const [itemList, setItemList] = useState<VendorItem[]>(getVendorItems);
  const [refreshing, setRefreshing] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartVisible, setCartVisible] = useState(false);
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

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return itemList.filter((item) => {
      const matchesCategory = activeCategory === 'All' || getCategoryGroupKey(item.category) === activeCategory;
      const matchesSearch = !normalizedQuery ||
        `${item.name} ${item.detail} ${item.category} ${item.subcategory}`.toLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, itemList, query]);

  const categoryGroups = [...new Set(itemList.map((item) => item.category.trim()).filter(Boolean))]
    .reduce<Array<{ key: string; category: string; values: string[] }>>((groups, category) => {
      const key = getCategoryGroupKey(category);
      const existing = groups.find((group) => group.key === key);
      if (existing) existing.values.push(category);
      else groups.push({ key, category, values: [category] });
      return groups;
    }, [])
    .sort((first, second) => getCategoryLabel(first.category, i18n.language).localeCompare(getCategoryLabel(second.category, i18n.language)));
  const categories = [{ key: 'All', category: 'All', values: [] }, ...categoryGroups];
  const visibleCategories = activeCategory === 'All' ? categoryGroups : categoryGroups.filter((group) => group.key === activeCategory);
  const listGroups = visibleCategories.map((categoryGroup) => {
    const categoryItems = filteredItems.filter((item) => categoryGroup.values.includes(item.category));
    const subcategories = [...new Set(categoryItems.map((item) => item.subcategory || 'Other'))]
      .sort((first, second) => first.localeCompare(second));
    return {
      heading: categoryGroup.category,
      subgroups: subcategories.map((subcategory) => ({
        heading: subcategory,
        items: categoryItems
          .filter((item) => (item.subcategory || 'Other') === subcategory)
          .sort((first, second) => first.name.localeCompare(second.name)),
      })),
    };
  });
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refreshItems()} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingHorizontal: Math.min(width * 0.055, 24) }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topLine}>
          <View>
            <Text style={styles.title}>Items</Text>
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
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Info kelayakan Wallet Bantuan Asas"
              onPress={() => setAidInfoVisible(true)}
              style={styles.aidInfoButton}
            >
              <Ionicons name="information-circle-outline" size={21} color="#111827" />
            </Pressable>
          </View>
        </View>
        <Text style={styles.subtitle}>Browse and manage your products</Text>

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

        <View style={styles.filterRow}>
          <ScrollView style={styles.categoryScroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
            {categories.map((category, categoryIndex) => {
              const selected = activeCategory === category.key;
              return (
                <Pressable
                  key={`${category.key}-${categoryIndex}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setActiveCategory(category.key)}
                  style={[styles.categoryChip, selected && styles.categoryChipSelected]}
                >
                  <Text style={[styles.categoryText, selected && styles.categoryTextSelected]}>{category.key === 'All' ? 'All' : getCategoryLabel(category.category, i18n.language)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.listHeading}>
          <Text style={styles.sectionTitle}>{activeCategory === 'All'
            ? 'All products'
            : getCategoryLabel(categoryGroups.find((group) => group.key === activeCategory)?.category ?? activeCategory, i18n.language)}</Text>
          <Text style={styles.itemCount}>{filteredItems.length} items</Text>
        </View>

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
                    {subgroup.items.map((item, index) => (
                  <Pressable key={`${group.heading}-${item.id}-${index}`} style={[styles.itemCard, index > 0 && styles.itemCardSpacing, item.stock <= 0 && styles.itemCardInactive]}>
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
                ))}
              </View>
            );
          })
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
                <Text style={styles.cartTitle}>Your cart</Text>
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
                  <View key={`${item.id}-cart-${index}`} style={styles.cartItemRow}>
                    <View style={[styles.itemIcon, styles.cartItemIcon, { backgroundColor: item.background }]}>
                      <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={20} color={item.tint} />
                    </View>
                    <View style={styles.cartItemInfo}>
                      <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                      <Text style={styles.itemDetail}>{formatPrice(item.price)} each</Text>
                    </View>
                    <View style={styles.quantityControl}>
                      <Pressable onPress={() => updateCart(item.id, -1)} style={styles.quantityButton} accessibilityRole="button" accessibilityLabel={`Remove one ${item.name}`}>
                        <Ionicons name="remove" size={16} color="#1769E0" />
                      </Pressable>
                      <Text style={styles.quantityText}>{cart[item.id]}</Text>
                      <Pressable onPress={() => updateCart(item.id, 1)} disabled={cart[item.id] >= item.stock} style={[styles.quantityButton, cart[item.id] >= item.stock && styles.quantityButtonDisabled]} accessibilityRole="button" accessibilityLabel={`Add one ${item.name}`}>
                        <Ionicons name="add" size={16} color="#1769E0" />
                      </Pressable>
                    </View>
                  </View>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { paddingTop: 18, paddingBottom: 20 },
  topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#152746', fontSize: 30, fontWeight: '800', letterSpacing: -0.7 },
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
  aidInfoButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: '#F1F3F5', borderWidth: 1, borderColor: '#E2E5E9' },
  listHeading: { marginTop: 24, marginBottom: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: '#1B2C48', fontSize: 18, fontWeight: '700' },
  itemCount: { color: '#8491A4', fontSize: 12, fontWeight: '600' },
  group: { marginTop: 15 },
  groupHeading: { marginBottom: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  groupTitle: { color: '#61718A', fontSize: 13, fontWeight: '700' },
  itemCard: { minHeight: 91, padding: 13, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#EDF0F5' },
  itemCardInactive: { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' },
  itemCardSpacing: { marginTop: 9 },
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
  cartTitle: { color: '#1B2C48', fontSize: 22, fontWeight: '800' },
  cartSubtitle: { marginTop: 3, color: '#8491A4', fontSize: 12 },
  closeCartButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F1F4F8', alignItems: 'center', justifyContent: 'center' },
  cartEmpty: { flex: 1, minHeight: 210, alignItems: 'center', justifyContent: 'center' },
  cartEmptyIcon: { width: 58, height: 58, borderRadius: 19, backgroundColor: '#EDF2F8', alignItems: 'center', justifyContent: 'center' },
  cartList: { flexGrow: 0, marginTop: 4 },
  cartItemRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F2F6' },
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
