import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Publish / Tidak Publish untuk pricelist.
 *
 * `is_published = true` → pricelist tampil di halaman publik (bisa dilihat &
 * diunduh). `false` → disembunyikan dari halaman publik.
 *
 * Baris yang sudah ada di-set published supaya halaman publik tetap berjalan
 * seperti sebelumnya tepat setelah deploy; admin bisa mematikannya kapan saja.
 */
export class AddPublishedToPriceLists1793000000000 implements MigrationInterface {
  name = 'AddPublishedToPriceLists1793000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "price_lists" ADD "is_published" boolean NOT NULL DEFAULT true`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "price_lists" DROP COLUMN "is_published"`,
    );
  }
}
