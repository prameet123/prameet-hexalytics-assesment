// src/services/user.service.ts
import { AppDataSource } from '../config/data-source';
import { User } from '../entities/User';
import { redis } from '../config/redis';
import { Repository } from 'typeorm';

const USER_KEY = (id: number) => `user:id:${id}`;
const USER_LIST_KEY = (page: number, size: number, q?: string) =>
	`user:list:page=${page}:size=${size}:q=${q || ''}`;

export class UserService {
	private repo: Repository<User>;

	// TTLs (seconds)
	private readonly ITEM_TTL = 60 * 10; // 10 minutes for single user
	private readonly LIST_TTL = 60 * 2; // 2 minutes for lists

	constructor() {
		this.repo = AppDataSource.getRepository(User);
	}

	// ---- READ single user with cache-aside ----
	async getById(id: number) {
		const key = USER_KEY(id);

		// 1) Attempt cache
		const cached = await redis.get(key);
		if (cached) {
			// cached JSON string
			return JSON.parse(cached) as User;
		}

		// 2) Cache miss -> read DB
		const user = await this.repo.findOneBy({ id });
		if (!user) return null;

		// 3) Set cache
		await redis.set(key, JSON.stringify(user), 'EX', this.ITEM_TTL);

		return user;
	}

	// ---- READ list with cache-aside (simple pagination) ----
	async list(page = 1, size = 10, q?: string) {
		const key = USER_LIST_KEY(page, size, q);

		const cached = await redis.get(key);
		if (cached) {
			return JSON.parse(cached) as { items: User[]; total: number; page: number; size: number };
		}

		// Build query - simple example
		const qb = this.repo.createQueryBuilder('user');
		if (q) {
			qb.where('user.name ILIKE :q OR user.email ILIKE :q', { q: `%${q}%` });
		}

		qb.skip((page - 1) * size).take(size);
		const [items, total] = await qb.getManyAndCount();

		const payload = { items, total, page, size };

		await redis.set(key, JSON.stringify(payload), 'EX', this.LIST_TTL);

		return payload;
	}

	// ---- CREATE (use transaction and cache update/invalidation) ----
	async create(data: Partial<User>) {
		// we use transaction to ensure DB is committed before cache set
		return await AppDataSource.manager.transaction(async (manager) => {
			const user = manager.create(User, data);
			const saved = await manager.save(user);

			// Update single-item cache
			const key = USER_KEY(saved.id);
			await redis.set(key, JSON.stringify(saved), 'EX', this.ITEM_TTL);

			// Invalidate list caches (pattern): preventing stale data
			await this.invalidateListKeys();

			return saved;
		});
	}

	// ---- UPDATE ----
	async update(id: number, patch: Partial<User>) {
		return await AppDataSource.manager.transaction(async (manager) => {
			// ensure exists
			const existing = await manager.findOne(User, { where: { id } });
			if (!existing) return null;

			manager.merge(User, existing, patch);
			const updated = await manager.save(existing);

			// Update cache for single item
			await redis.set(USER_KEY(id), JSON.stringify(updated), 'EX', this.ITEM_TTL);

			// Invalidate list caches
			await this.invalidateListKeys();

			return updated;
		});
	}

	// ---- DELETE ----
	async delete(id: number) {
		return await AppDataSource.manager.transaction(async (manager) => {
			const res = await manager.delete(User, { id });
			// Remove single item cache
			await redis.del(USER_KEY(id));
			// Invalidate list caches
			await this.invalidateListKeys();
			return res.affected && res.affected > 0;
		});
	}

	// helper: invalidate list caches (simple approach: delete keys by pattern)
	private async invalidateListKeys() {
		// Note: Redis `keys` is O(N). For large scale use Redis sets or tagged keys or maintain list of list-keys in a Redis set.
		const pattern = 'user:list:*';
		const stream = redis.scanStream({ match: pattern, count: 100 });
		const pipeline = redis.pipeline();
		for await (const keys of stream) {
			if (keys.length) {
				keys.forEach((k: string) => pipeline.del(k));
			}
		}
		await pipeline.exec();
	}
}
