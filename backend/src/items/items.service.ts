import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Item } from './item.entity';

const normalizeItemText = (value: string | null | undefined) => (value ?? '').trim().normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ');

function itemIdentityKey(item: Pick<Item, 'name' | 'category'>) {
  return JSON.stringify([
    normalizeItemText(item.name),
    normalizeItemText(item.category),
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

  async createItem(data: {
    name: string;
    stock: number;
    price: number;
    category: string;
    description: string;
    is_aid_eligible?: boolean;
  }) {
    return this.withItemWriteLock(async (manager) => {
      const name = data.name.trim();
      const newItem = { ...data, name };
      if (await this.itemExists(newItem, undefined, manager)) {
        throw new ConflictException('Item yang sama sudah wujud dalam sistem.');
      }
      const repository = manager.getRepository(Item);
      return repository.save(repository.create({ ...newItem, is_active: data.stock > 0, is_deleted: false }));
    });
  }

  async updateItem(itemId: number, data: {
    name: string;
    stock: number;
    price: number;
    category: string;
    description: string;
    is_aid_eligible?: boolean;
  }) {
    return this.withItemWriteLock(async (manager) => {
      const repository = manager.getRepository(Item);
      const item = await repository.findOneBy({ item_id: itemId });
      if (!item) throw new NotFoundException('Item not found.');
      const name = data.name.trim();
      const { is_aid_eligible: isAidEligible, ...updatedItem } = data;
      Object.assign(updatedItem, { name });
      const identityChanged = itemIdentityKey(item) !== itemIdentityKey({ name, category: data.category });
      if (identityChanged && await this.itemExists(updatedItem, itemId, manager)) {
        throw new ConflictException('Item yang sama sudah digunakan oleh rekod lain.');
      }
      Object.assign(item, updatedItem, { is_active: data.stock > 0, is_deleted: false }, isAidEligible === undefined ? {} : { is_aid_eligible: isAidEligible });
      return repository.save(item);
    });
  }

  async deleteItem(itemId: number) {
    const item = await this.itemRepository.findOneBy({ item_id: itemId });
    if (!item) throw new NotFoundException('Item not found.');
    item.is_active = false;
    item.is_deleted = true;
    await this.itemRepository.save(item);
    return { success: true, item_id: itemId };
  }

  async importItems(rows: Array<{
    name: string;
    stock: number;
    price: number;
    category: string;
    description: string;
  }>) {
    return this.withItemWriteLock(async (manager) => {
      const repository = manager.getRepository(Item);
      // Match by normalized item name and category across every stored row.
      // Status, stock, and price do not determine whether an item already exists.
      const existingItems = await manager.query('SELECT name, category FROM items');
      const knownItems = new Set<string>(existingItems.map((item: Pick<Item, 'name' | 'category'>) => itemIdentityKey(item)));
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
        ? await repository.save(addedRows.map((row) => repository.create({ ...row, is_active: row.stock > 0, is_deleted: false })))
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
    candidate: Pick<Item, 'name' | 'category'>,
    exceptItemId: number | undefined,
    manager: EntityManager,
  ) {
    const existingItems = await manager.getRepository(Item).find({
      select: { item_id: true, name: true, category: true },
    });
    const candidateKey = itemIdentityKey(candidate);
    return existingItems.some((item) => item.item_id !== exceptItemId && itemIdentityKey(item) === candidateKey);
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

  async findAll() {
    return this.itemRepository.find({
      where: { is_active: true, is_deleted: false },
      order: { category: 'ASC', name: 'ASC' },
    });
  }

  async findAllForManagement() {
    return this.itemRepository.find({
      where: { is_deleted: false },
      order: { item_id: 'ASC' },
    });
  }
}
