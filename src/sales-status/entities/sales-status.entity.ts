import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
} from 'typeorm';

/** Status penjualan global (Sales Open / Sales Close). Hanya satu baris. */
@Entity('sales_status')
export class SalesStatus {
  @PrimaryGeneratedColumn()
  id: number;

  /** true = Sales Open (checkout & pembayaran berjalan); false = Sales Close (diblokir). */
  @Column({ type: 'boolean', default: true })
  is_open: boolean;

  /** Username admin yang terakhir mengubah status. */
  @Column({ type: 'varchar', length: 255, nullable: true })
  updated_by: string | null;

  @UpdateDateColumn()
  updated_at: Date;
}
