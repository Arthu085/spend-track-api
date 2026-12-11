import { MigrationInterface, QueryRunner } from "typeorm";

export class AddFinancialSubjectsToAbilities1796999433031 implements MigrationInterface {
    name = 'AddFinancialSubjectsToAbilities1796999433031'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."uq_abilities_action_subject"`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum" ADD VALUE 'ACCOUNT'`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum" ADD VALUE 'TRANSACTION'`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum" ADD VALUE 'TRANSACTION_CATEGORY'`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum" ADD VALUE 'RECURRENCE'`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum" ADD VALUE 'CREDIT_CARD'`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum" ADD VALUE 'INVESTMENT'`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum" ADD VALUE 'BUDGET'`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum" ADD VALUE 'DASHBOARD'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_abilities_action_subject" ON "abilities"  ("action", "subject") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."uq_abilities_action_subject"`);
        await queryRunner.query(`CREATE TYPE "public"."abilities_subject_enum_old" AS ENUM('USER', 'ROLE', 'ABILITY')`);
        await queryRunner.query(`ALTER TABLE "abilities" ALTER COLUMN "subject" TYPE "public"."abilities_subject_enum_old" USING "subject"::"text"::"public"."abilities_subject_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."abilities_subject_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum_old" RENAME TO "abilities_subject_enum"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_abilities_action_subject" ON "abilities" USING btree ("action", "subject") `);
    }

}
