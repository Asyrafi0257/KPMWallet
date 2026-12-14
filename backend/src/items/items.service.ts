import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Item } from './item.entity';
import { Vendor } from '../users/vendor.entity';

const normalizeItemText = (value: string | null | undefined) => (value ?? '').trim().normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ');

function itemIdentityKey(item: Pick<Item, 'name' | 'category' | 'sub_category'>) {
  return JSON.stringify([
    normalizeItemText(item.name),
    normalizeItemText(item.category),
    normalizeItemText(item.sub_category),
  ]);
}

@Injectable()
export class ItemsService implements OnModuleInit {
  constructor(
    @InjectRepository(Item)
    private readonly itemRepository: Repository<Item>,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit() {
    await this.itemRepository.createQueryBuilder()
      .update(Item)
      .set({ is_active: false })
      .where('(stock <= 0 OR is_deleted = true) AND is_active = true')
      .execute();
    await this.itemRepository.createQueryBuilder()
      .update(Item)
      .set({ is_active: true })
      .where('stock > 0 AND is_active = false AND is_deleted = false')
      .execute();
  }

  async createItem(userId: number, data: {
    name: string;
    stock: number;
    price: number;
    category: string;
    sub_category: string;
    description: string;
    is_aid_eligible?: boolean;
  }) {
    return this.withItemWriteLock(async (manager) => {
      const vendor = await this.findVendor(manager, userId);
      const name = data.name.trim();
      const newItem = { ...data, name };
      if (await this.itemExists(newItem, vendor.vendor_id, undefined, manager)) {
        throw new ConflictException('Item yang sama sudah wujud dalam sistem.');
      }
      const repository = manager.getRepository(Item);
      return repository.save(repository.create({ ...newItem, vendor, is_active: data.stock > 0, is_deleted: false }));
    });
  }

  async updateItem(userId: number, itemId: number, data: {
    name: string;
    stock: number;
    price: number;
    category: string;
    sub_category: string;
    description: string;
    is_aid_eligible?: boolean;
  }) {
    return this.withItemWriteLock(async (manager) => {
      const vendor = await this.findVendor(manager, userId);
      const repository = manager.getRepository(Item);
      const item = await repository.findOne({ where: { item_id: itemId, vendor: { vendor_id: vendor.vendor_id } } });
      if (!item) throw new NotFoundException('Item not found.');
      const name = data.name.trim();
      const { is_aid_eligible: isAidEligible, ...updatedItem } = data;
      Object.assign(updatedItem, { name });
      const identityChanged = itemIdentityKey(item) !== itemIdentityKey({ name, category: data.category, sub_category: data.sub_category });
      if (identityChanged && await this.itemExists(updatedItem, vendor.vendor_id, itemId, manager)) {
        throw new ConflictException('Item yang sama sudah digunakan oleh rekod lain.');
      }
      Object.assign(item, updatedItem, { is_active: data.stock > 0, is_deleted: false }, isAidEligible === undefined ? {} : { is_aid_eligible: isAidEligible });
      return repository.save(item);
    });
  }

  async deleteItem(userId: number, itemId: number) {
    const vendor = await this.findVendor(this.dataSource.manager, userId);
    const item = await this.itemRepository.findOne({ where: { item_id: itemId, vendor: { vendor_id: vendor.vendor_id } } });
    if (!item) throw new NotFoundException('Item not found.');
    item.is_active = false;
    item.is_deleted = true;
    await this.itemRepository.save(item);
    return { success: true, item_id: itemId };
  }

  async importItems(userId: number, rows: Array<{
    name: string;
    stock: number;
    price: number;
    category: string;
    sub_category: string;
    description: string;
  }>) {
    return this.withItemWriteLock(async (manager) => {
      const vendor = await this.findVendor(manager, userId);
      const repository = manager.getRepository(Item);
      // Match by normalized item name, category, and subcategory within this vendor's inventory.
      // Status, stock, and price do not determine whether an item already exists.
      const existingItems = await manager.query('SELECT name, category, sub_category FROM items WHERE vendor_id = ?', [vendor.vendor_id]);
      const knownItems = new Set<string>(existingItems.map((item: Pick<Item, 'name' | 'category' | 'sub_category'>) => itemIdentityKey(item)));
      const addedRows: typeof rows = [];
      const skippedNames: string[] = [];

      for (const row of rows) {
        const identity = itemIdentityKey(row);
        if (!normalizeItemText(row.name) || knownItems.has(identity)) {
          skippedNames.push(row.name);
          continue;
        }
        knownItems.add(identity);
        addedRows.push({ ...row, name: row.name.trim() });
      }

      const addedItems = addedRows.length
        ? await repository.save(addedRows.map((row) => repository.create({ ...row, vendor, is_active: row.stock > 0, is_deleted: false })))
        : [];

      return {
        added_count: addedItems.length,
        skipped_count: skippedNames.length,
        added_names: addedItems.map((item) => item.name),
        skipped_names: skippedNames,
      };
    });
  }

  private async itemExists(
    candidate: Pick<Item, 'name' | 'category' | 'sub_category'>,
    vendorId: number,
    exceptItemId: number | undefined,
    manager: EntityManager,
  ) {
    const existingItems = await manager.getRepository(Item).find({
      where: { vendor: { vendor_id: vendorId } },
      select: { item_id: true, name: true, category: true, sub_category: true },
    });
    const candidateKey = itemIdentityKey(candidate);
    return existingItems.some((item) => item.item_id !== exceptItemId && itemIdentityKey(item) === candidateKey);
  }

  private async findVendor(manager: EntityManager, userId: number) {
    const vendor = await manager.getRepository(Vendor).findOne({
      where: { user: { user_id: userId } },
    });
    if (!vendor) throw new NotFoundException('Vendor profile not found.');
    return vendor;
  }

  private async withItemWriteLock<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    const lockName = 'kpmwallet_items_write';
    let transactionStarted = false;
    let lockAcquired = false;
    try {
      const lockResult = await runner.query('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
      lockAcquired = Number(lockResult?.[0]?.acquired) === 1;
      if (!lockAcquired) throw new ConflictException('Sistem sedang menyimpan item. Cuba sekali lagi.');
      await runner.startTransaction();
      transactionStarted = true;
      const result = await work(runner.manager);
      await runner.commitTransaction();
      transactionStarted = false;
      return result;
    } catch (error) {
      if (transactionStarted) await runner.rollbackTransaction();
      throw error;
    } finally {
      try {
        if (lockAcquired) await runner.query('SELECT RELEASE_LOCK(?)', [lockName]);
      } finally {
        await runner.release();
      }
    }
  }

  async findAll(userId: number) {
    const vendor = await this.findVendor(this.dataSource.manager, userId);
    return this.itemRepository.find({
      // Keep zero-stock items visible in the vendor app so they can be shown as out of stock.
      where: { vendor: { vendor_id: vendor.vendor_id }, is_deleted: false },
      order: { category: 'ASC', name: 'ASC' },
    });
  }

  async findAllForManagement(userId: number) {
    const vendor = await this.findVendor(this.dataSource.manager, userId);
    return this.itemRepository.find({
      where: { vendor: { vendor_id: vendor.vendor_id }, is_deleted: false },
      order: { item_id: 'ASC' },
    });
  }
}
