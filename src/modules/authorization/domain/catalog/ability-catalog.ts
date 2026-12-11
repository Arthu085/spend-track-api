import { Action } from '@shared/domain/enums/action.enum';
import { Subject } from '@shared/domain/authorization/subject';
import type { AbilityPair } from '@shared/domain/authorization/ability-pair.type';
import { RoleEnum } from '../enums/role.enum';

export const FINANCIAL_SUBJECTS: readonly Subject[] = [
  Subject.ACCOUNT,
  Subject.TRANSACTION,
  Subject.TRANSACTION_CATEGORY,
  Subject.RECURRENCE,
  Subject.CREDIT_CARD,
  Subject.INVESTMENT,
  Subject.BUDGET,
  Subject.DASHBOARD,
];

function everyActionOn(subjects: readonly Subject[]): AbilityPair[] {
  return subjects.flatMap((subject) =>
    Object.values(Action).map((action) => ({ action, subject })),
  );
}

export const ABILITY_CATALOG: AbilityPair[] = everyActionOn(
  Object.values(Subject),
);

export const ROLE_ABILITY_GRANTS: Record<RoleEnum, AbilityPair[]> = {
  [RoleEnum.ADMIN]: ABILITY_CATALOG,
  [RoleEnum.USER]: [
    { action: Action.READ, subject: Subject.USER },
    ...everyActionOn(FINANCIAL_SUBJECTS),
  ],
};
