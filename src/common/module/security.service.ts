import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';

@Injectable()
export class SecurityService {
  private IV_LENGTH!: number;
  private ENCRYPTION_KEY!: string;
  constructor(private configService: ConfigService) {
    this.IV_LENGTH = Number(
      this.configService.get<number>('IV_LENGTH') as number,
    );
    this.ENCRYPTION_KEY = this.configService.get<string>(
      'ENCRYPTION_KEY',
    ) as string;
  }

  async encryption(plainText: string): Promise<string> {
    const iv = crypto.randomBytes(this.IV_LENGTH);
    const cipherIv = crypto.createCipheriv(
      'aes-256-cbc',
      this.ENCRYPTION_KEY,
      iv,
    );
    let cipherText = cipherIv.update(plainText, 'utf-8', 'hex');
    cipherText += cipherIv.final('hex');
    return `${iv.toString('hex')}::${cipherText}`;
  }

  async decryption(cipherText: string): Promise<string> {
    let [iv, encryptedData] = cipherText.split('::') as [
      string | Buffer,
      string,
    ];
    iv = Buffer.from(iv as string, 'hex');
    const deCipherIv = crypto.createDecipheriv(
      'aes-256-cbc',
      this.ENCRYPTION_KEY,
      iv,
    );
    let plainText = deCipherIv.update(encryptedData, 'hex', 'utf-8');
    plainText += deCipherIv.final('utf-8');
    return plainText;
  }

  async hash(
    plainText: string,
    salt: number = 12,
    minor: 'a' | 'b' = 'b',
  ): Promise<string> {
    const saltRound = await bcrypt.genSalt(salt, minor);
    return await bcrypt.hash(plainText, saltRound);
  }

  async compare(plainText: string, cipherText: string): Promise<boolean> {
    return await bcrypt.compare(plainText, cipherText);
  }
}