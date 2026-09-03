import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Tabel singleton status penjualan (Sales Open / Sales Close).
 * Satu baris saja; `is_open = true` → penjualan dibuka (checkout boleh),
 * `is_open = false` → penjualan ditutup (checkout & pembayaran diblokir).
 */
export class CreateSalesStatus1792000000000 implements MigrationInterface {
  name = 'CreateSalesStatus1792000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "sales_status" (
        "id" SERIAL NOT NULL,
        "is_open" boolean NOT NULL DEFAULT true,
        "updated_by" character varying(255),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sales_status" PRIMARY KEY ("id")
      )
    `);
    // Seed baris default (open) hanya bila tabel masih kosong.
    await queryRunner.query(`
      INSERT INTO "sales_status" ("is_open")
      SELECT true WHERE NOT EXISTS (SELECT 1 FROM "sales_status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "sales_status"`);
  }
}
