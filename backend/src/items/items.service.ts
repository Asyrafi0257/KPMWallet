import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Item } from './item.entity';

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
      .where('stock <= 0 AND is_active = true AND is_deleted = false')
      .execute();
  }

  async createItem(data: {
    name: string;
    stock: number;
    price: number;
    category: string;
    description: string;
  }) {
    return this.itemRepository.save(this.itemRepository.create({ ...data, is_active: data.stock > 0, is_deleted: false }));
  }

  async updateItem(itemId: number, data: {
    name: string;
    stock: number;
    price: number;
    category: string;
    description: string;
  }) {
    const item = await this.itemRepository.findOneBy({ item_id: itemId });
    if (!item) throw new NotFoundException('Item not found.');
    Object.assign(item, data, { is_active: data.stock > 0, is_deleted: false });
    return this.itemRepository.save(item);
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
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Item);
      await repository.update({ is_active: true, is_deleted: false }, { is_active: false });
      return repository.save(rows.map((row) => repository.create({ ...row, is_active: row.stock > 0, is_deleted: false })));
    });
  }

  async findAll() {
    return this.itemRepository.find({
      where: { is_active: true, is_deleted: false },
      order: { category: 'ASC', name: 'ASC' },
    });
  }

  async findAllForManagement() {
    return this.itemRepository.find({
      where: [
        { is_active: true, is_deleted: false },
        { is_active: false, is_deleted: false, stock: 0 },
      ],
      order: { category: 'ASC', name: 'ASC' },
    });
  }
}
