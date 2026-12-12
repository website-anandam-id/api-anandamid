import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PriceList } from './entities/pricelist.entity';
import * as fs from 'fs';
import * as path from 'path';

export const PRICELIST_TYPES = ['laptop', 'komponen'] as const;

@Injectable()
export class PricelistService {
  constructor(
    @InjectRepository(PriceList)
    private readonly repo: Repository<PriceList>,
  ) {}

  async upload(type: string, filename: string) {
    if (!PRICELIST_TYPES.includes(type as (typeof PRICELIST_TYPES)[number])) {
      throw new NotFoundException('Invalid pricelist type');
    }

    let existing = await this.repo.findOne({ where: { type } });

    // delete old file if exists
    if (existing?.file_path) {
      const oldPath = path.join(
        process.cwd(),
        'uploads/pricelists',
        existing.file_path,
      );

      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    if (!existing) {
      existing = this.repo.create({
        type,
        file_path: filename,
      });
    } else {
      existing.file_path = filename;
    }

    // Sengaja tidak menyentuh is_published: mengunggah PDF baru tidak otomatis
    // mempublikasikannya, admin memegang kendali toggle-nya sendiri.
    return this.repo.save(existing);
  }

  /** 🌐 Publik: hanya pricelist yang di-publish. */
  async findAllPublished() {
    return this.repo.find({
      where: { is_published: true },
      order: { type: 'ASC' },
    });
  }

  /** 🔒 Admin: semua pricelist, published maupun tidak. */
  async findAll() {
    return this.repo.find({ order: { type: 'ASC' } });
  }

  /** 🌐 Publik: detail per tipe — 404 kalau tipenya tidak di-publish. */
  async findPublishedByType(type: string) {
    const found = await this.repo.findOne({
      where: { type, is_published: true },
    });

    if (!found) {
      throw new NotFoundException(
        `Pricelist "${type}" belum tersedia atau belum di-publish`,
      );
    }

    return found;
  }

  /**
   * Toggle Publish / Tidak Publish.
   *
   * `updated_at` sengaja tidak diubah: tanggal itu bermakna "kapan PDF
   * diunggah" dan ditampilkan sebagai "Terakhir diperbarui" di halaman publik.
   * Mengubahnya di sini akan membuat pricelist lama tampak baru diperbarui.
   *
   * Ditulis sebagai SQL langsung karena seluruh jalur tulis TypeORM
   * (repo.update, query builder, save) otomatis menyentuh kolom
   * @UpdateDateColumn — hanya query mentah yang melewatinya.
   */
  async setPublished(type: string, isPublished: boolean) {
    const existing = await this.repo.findOne({ where: { type } });

    if (!existing) {
      throw new NotFoundException(
        `Pricelist "${type}" belum ada, unggah PDF terlebih dahulu`,
      );
    }

    await this.repo.query(
      `UPDATE "price_lists" SET "is_published" = $1 WHERE "id" = $2`,
      [isPublished, existing.id],
    );

    return { ...existing, is_published: isPublished };
  }
}
