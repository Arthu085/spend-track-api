import { MigrationInterface, QueryRunner } from "typeorm";

const ACTIONS = ["CREATE", "READ", "UPDATE", "DELETE"];

const FINANCIAL_SUBJECTS = ["ACCOUNT", "TRANSACTION", "TRANSACTION_CATEGORY", "RECURRENCE", "CREDIT_CARD", "INVESTMENT", "BUDGET", "DASHBOARD"];

const SUBJECTS = ["USER", "ROLE", "ABILITY", ...FINANCIAL_SUBJECTS];

export class GrantFinancialAbilitiesToUserRole1796999542279 implements MigrationInterface {
    name = 'GrantFinancialAbilitiesToUserRole1796999542279'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // PostgreSQL rejects enum values added by ALTER TYPE ... ADD VALUE until their transaction commits,
        // and every pending migration shares one transaction. Recreating the type with the same values
        // makes them usable here and leaves the schema unchanged.
        const values = SUBJECTS.map((subject) => `'${subject}'`).join(", ");
        await queryRunner.query(`CREATE TYPE "public"."abilities_subject_enum_usable" AS ENUM(${values})`);
        await queryRunner.query(`ALTER TABLE "abilities" ALTER COLUMN "subject" TYPE "public"."abilities_subject_enum_usable" USING "subject"::"text"::"public"."abilities_subject_enum_usable"`);
        await queryRunner.query(`DROP TYPE "public"."abilities_subject_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."abilities_subject_enum_usable" RENAME TO "abilities_subject_enum"`);

        await queryRunner.query(
            `INSERT INTO "abilities" ("action", "subject")
             SELECT action::"public"."abilities_action_enum", subject::"public"."abilities_subject_enum"
             FROM unnest($1::text[]) AS action, unnest($2::text[]) AS subject
             ON CONFLICT ("action", "subject") DO NOTHING`,
            [ACTIONS, FINANCIAL_SUBJECTS],
        );

        await queryRunner.query(
            `INSERT INTO "role_abilities" ("role_id", "ability_id")
             SELECT r.id, a.id
             FROM "roles" r
             JOIN "abilities" a ON a.subject::text = ANY($1::text[])
             WHERE r.name = 'USER'
               AND r.deleted_at IS NULL
               AND a.status = 'ACTIVE'
               AND a.deleted_at IS NULL
             ON CONFLICT DO NOTHING`,
            [FINANCIAL_SUBJECTS],
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DELETE FROM "abilities" WHERE "subject"::text = ANY($1::text[])`,
            [FINANCIAL_SUBJECTS],
        );
    }

}
