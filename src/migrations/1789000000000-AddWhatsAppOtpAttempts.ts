import { MigrationInterface, QueryRunner } from "typeorm";

export class AddWhatsAppOtpAttempts1789000000000 implements MigrationInterface {
    name = 'AddWhatsAppOtpAttempts1789000000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD "whatsapp_otp_attempts" integer NOT NULL DEFAULT 0`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "whatsapp_otp_attempts"`);
    }
}
