import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { PrismaService } from '../../common/prisma.service';

const ALGORITHM = 'aes-256-gcm';

@Injectable()
export class CredentialService {
  private readonly encryptionKey: Buffer;

  constructor(private readonly prisma: PrismaService) {
    const key = process.env.ENCRYPTION_KEY ?? '';
    this.encryptionKey = Buffer.from(key.padEnd(32, '0').slice(0, 32));
  }

  private encrypt(data: string): string {
    const iv = randomBytes(16);
    const cipher = createCipheriv(ALGORITHM, this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return JSON.stringify({ iv: iv.toString('hex'), encrypted: encrypted.toString('hex'), tag: tag.toString('hex') });
  }

  private decrypt(stored: string): string {
    const { iv, encrypted, tag } = JSON.parse(stored) as { iv: string; encrypted: string; tag: string };
    const decipher = createDecipheriv(ALGORITHM, this.encryptionKey, Buffer.from(iv, 'hex'));
    decipher.setAuthTag(Buffer.from(tag, 'hex'));
    return decipher.update(Buffer.from(encrypted, 'hex')) + decipher.final('utf8');
  }

  async create(workspaceId: string, name: string, type: string, data: Record<string, string>) {
    const encrypted = this.encrypt(JSON.stringify(data));
    return this.prisma.credential.create({
      data: { name, type, data: encrypted, workspaceId },
      select: { id: true, name: true, type: true, createdAt: true },
    });
  }

  async findAll(workspaceId: string) {
    return this.prisma.credential.findMany({
      where: { workspaceId },
      select: { id: true, name: true, type: true, createdAt: true },
    });
  }

  async getDecrypted(id: string): Promise<Record<string, string>> {
    const cred = await this.prisma.credential.findUniqueOrThrow({ where: { id } });
    return JSON.parse(this.decrypt(cred.data)) as Record<string, string>;
  }

  async delete(id: string) {
    return this.prisma.credential.delete({ where: { id } });
  }
}
