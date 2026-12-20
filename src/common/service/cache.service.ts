import { Inject, Injectable } from '@nestjs/common';
import { type RedisClientType } from '@redis/client';

@Injectable()
export class CacheService {
  constructor(@Inject('REDIS_CLIENT') private client: RedisClientType) {}

  async set({ key, value, ttl }: { key: string; value: any; ttl?: number }) {
    if (typeof value !== 'string') {
      value = JSON.stringify(value);
    }
    return this.client.set(key, value, {
      ...(ttl !== undefined ? { EX: ttl } : {}),
    });
  }

  async get({ key }: { key: string }) {
    const value = await this.client.get(key);

    if (value === null) return null;

    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  async exist({ key }: { key: string }) {
    return this.client.exists(key);
  }

  async update({ key, value, ttl }: { key: string; value: any; ttl?: number }) {
    if (!(await this.exist({ key }))) {
      return 0;
    }
    return this.set({ key, value, ttl });
  }

  async keys({ prefix }: { prefix: string }) {
    return this.client.keys(`${prefix}*`);
  }

  async ttl({ key }: { key: string }) {
    return this.client.ttl(key);
  }

  async expire({ key, ttl }: { key: string; ttl: number }) {
    return this.client.expire(key, ttl);
  }

  async incrBy({ key, value = 1 }: { key: string; value?: number }) {
    return this.client.incrBy(key, value);
  }

  async sAdd({ key, value }: { key: string; value: string }) {
    return this.client.sAdd(key, value);
  }

  async sRem({ key, value }: { key: string; value: string }) {
    return this.client.sRem(key, value);
  }

  async sMembers({ key }: { key: string }) {
    return this.client.sMembers(key);
  }

  async sCard({ key }: { key: string }) {
    return this.client.sCard(key);
  }
}