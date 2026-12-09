import { getDb, policies } from '../src/db';
import { getPolicyDetail } from '../src/lib/policy-service';

async function main() {
  const db = await getDb();
  const rows = await db.select().from(policies);
  console.log('policies', rows.length, rows.map(p => `${p.policyNumber}:${p.status}`).join(', '));
  const d = await getPolicyDetail('pol_brightleaf');
  console.log('brightleaf balance', d?.statement.balanceCents, 'due', d?.statement.balanceDueCents);
  console.log('rows', d?.statement.rows.map(r => `${r.type} ${r.chargeCents ?? r.paymentCents ?? r.refundCents} => ${r.balanceCents}`).join(' | '));
  console.log('charges', d?.charges.map(c => `${c.description}: ${c.amountCents} open ${c.openCents}`).join(' | '));
}
main().catch(e => { console.error(e); process.exit(1); });
