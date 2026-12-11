// PostgreSQL's order depends on the database collation, and the Alpine image
// sorts accented letters after "z".
const collator = new Intl.Collator('und');

export const compareText = (a: string, b: string): number =>
  collator.compare(a, b);
