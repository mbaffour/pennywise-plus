// node tools/test-statement.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const S = createRequire(import.meta.url)('../statement.js');
let n = 0; const test = (name, fn) => { try { fn(); } catch (e) { e.message = `${name}: ${e.message}`; throw e; } n++; };
const go = (text, plus) => { const file = S.parse(text); return S.read(file, S.detect(file), plus).entries; };
const say = (list) => list.map((e) => `${e.date} ${e.refund ? '↩' : e.type === 'income' ? '+' : '-'}${e.amount} ${e.vendor}${e.skip ? ` (${e.skip})` : ''}`);

test('sums', () => assert.deepEqual(['$1,234.50', '(45.00)', '-45', '45.00-', '−12.5', '1.234,50', '12,50', '-$3.10', '1,234', '', 'abc', '20.00 CR'].map(S.money), [1234.5, -45, -45, -45, -12.5, 1234.5, 12.5, -3.1, 1234, NaN, NaN, 20]));
test('days', () => { assert.deepEqual(['2027-01-05', '01/05/2027', '1/5/27', '20270105', '05 Jan 2027', 'Jan 5, 2027', '2027-01-05T10:00:00Z', '13/40/2027', 'x'].map((d) => S.dateOf(d)), [...Array(7).fill('2027-01-05'), null, null]); assert.equal(S.dateOf('05/01/2027', true), '2027-01-05'); });
test('a checking account: details, posting date, balance', () => assert.deepEqual(say(go(`Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #
DEBIT,01/05/2027,"H-E-B #455 AUSTIN TX",-64.20,DEBIT_CARD,1200.00,,
CREDIT,01/01/2027,"ACME CORP PAYROLL PPD ID: 999",2100.00,ACH_CREDIT,1264.20,,
DEBIT,01/06/2027,"CHASE CREDIT CRD AUTOPAY",-300.00,ACH_DEBIT,900.00,,
DEBIT,01/07/2027,"Online Transfer to SAV ...1234",-50.00,ACCT_XFER,850.00,,`)), ['2027-01-05 -64.2 H-E-B', '2027-01-01 +2100 Acme Corp Payroll', '2027-01-06 -300 Chase Credit Crd Autopay (moved)', '2027-01-07 -50 Online Transfer to SAV ...1234 (moved)']));
test('a card with purchases as minus', () => assert.deepEqual(say(go(`Transaction Date,Post Date,Description,Category,Type,Amount,Memo
01/03/2027,01/04/2027,SQ *BLUE BOTTLE COFFEE,Food & Drink,Sale,-4.75,
01/04/2027,01/05/2027,AMAZON.COM*2K4TY81,Shopping,Sale,-31.18,
01/05/2027,01/05/2027,Payment Thank You-Mobile,,Payment,300.00,
01/06/2027,01/07/2027,TARGET 00012345,Shopping,Return,12.00,`)), ['2027-01-03 -4.75 Blue Bottle Coffee', '2027-01-04 -31.18 Amazon.com', '2027-01-05 +300 Payment Thank You-Mobile (moved)', '2027-01-06 ↩12 Target']));
test('a card with purchases as plain numbers', () => assert.deepEqual(say(go(`Date,Description,Amount
01/03/2027,NETFLIX.COM,15.49
01/04/2027,UBER TRIP,18.20
01/09/2027,AUTOPAY PAYMENT - THANK YOU,-120.00`)), ['2027-01-03 -15.49 Netflix.com', '2027-01-04 -18.2 Uber Trip', '2027-01-09 +120 Autopay Payment - Thank You (moved)']));
test('one purchase, and the person can say which way', () => { const t = 'Date,Description,Amount\n01/03/2027,Shop,15.49'; assert.equal(go(t)[0].type, 'expense'); assert.equal(go(t, 'in')[0].type, 'income'); });
test('separate debit and credit columns, with lines above the headings', () => assert.deepEqual(say(go(`Account Summary
Name: Someone
"Period","01/01/2027 to 01/31/2027"

Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit
2027-01-03,2027-01-04,1234,CHIPOTLE 1234,Dining,12.40,
2027-01-08,2027-01-08,1234,CAPITAL ONE MOBILE PYMT,Payment/Credit,,200.00`)), ['2027-01-03 -12.4 Chipotle', '2027-01-08 +200 Capital One Mobile Pymt (moved)']));
test('no headings at all', () => assert.deepEqual(say(go(`"01/05/2027","-45.00","*","","PURCHASE AUTHORIZED ON 01/04 SHELL OIL 57444"
"01/01/2027","2100.00","*","","ACME PAYROLL"`)), ['2027-01-05 -45 Shell Oil', '2027-01-01 +2100 Acme Payroll']));
test('semicolons, comma decimals, day first', () => assert.deepEqual(say(go('Datum;Name;Betrag\n05.01.2027;REWE Markt;-12,50\n13.01.2027;Gehalt Salary;2.100,00')), ['2027-01-05 -12.5 REWE Markt', '2027-01-13 +2100 Gehalt Salary']));
test('headings in other words', () => assert.deepEqual(say(go('When it was;Who;How much\n05.12.2026;Café;-12,50')), ['2026-12-05 -12.5 Café']));
test('brackets, quotes and a byte mark', () => assert.deepEqual(say(go('\uFEFFDate,Description,Amount\r\n01/05/2027,"Joe ""The Man"", LLC",(20.00)\r\n01/06/2027,Deposit,50.00\r\n')), ['2027-01-05 -20 Joe "The Man", LLC', '2027-01-06 +50 Deposit']));
test('our own export comes back as it was', () => assert.deepEqual(say(go('Date,Amount,Type,Category,Subcategory,Vendor,PaymentMethod,Notes,Tags,NeedsWants,FixedVariable,Recurring\n"2027-01-05","4.75","expense","Food & Dining","","Coffee","card","","","","","no"\n"2027-01-01","2100","income","Income","","Pay","card","","","","","no"')), ['2027-01-05 -4.75 Coffee', '2027-01-01 +2100 Pay']));
test('a bill paid by itself is still a bill', () => assert.deepEqual(go('Date,Description,Amount\n01/05/2027,NETFLIX AUTOPAY,-15.49\n01/05/2027,CITY WATER BILL PAYMENT,-40.00\n01/06/2027,PAYROLL,900.00').map((e) => e.skip), [null, null, null]));
test('rows that cannot be read are left out, not dated today', () => assert.deepEqual(go('Date,Description,Amount\npending,Shop,-5.00\n01/05/2027,Shop,\n01/05/2027,Shop,-5.00\n01/06/2027,Deposit,5.00').map((e) => e.skip), ['unread', 'unread', null, null]));
test('what is here already', () => {
  const t = 'Date,Description,Amount\n01/05/2027,COFFEE HUT,-4.75\n01/05/2027,COFFEE HUT,-4.75\n01/08/2027,H-E-B #455,-64.20\n01/09/2027,GYM,-30.00\n01/10/2027,Deposit,1.00', first = go(t);
  const saved = first.slice(0, 2).map((e) => ({ type: e.type, amount: e.amount, date: e.date, vendor: 'Renamed', bankText: e.raw }));
  const typed = [{ type: 'expense', amount: 64.2, date: '2027-01-06', vendor: 'Groceries' }, { type: 'expense', amount: 30, date: '2027-01-01', vendor: 'Gym' }];
  assert.deepEqual(S.match(go(t), [...saved, ...typed]).map((e) => e.skip), ['here', 'here', 'typed', null, null]);
  assert.deepEqual(S.match(go(t), [saved[0]]).map((e) => e.skip), ['here', null, null, null, null], 'two coffees, one here');
});
test('names', () => assert.deepEqual(['TST* NOODLE BAR', "MCDONALD'S F12345", 'POS DEBIT WALMART SUPERCENTER', '7-ELEVEN', 'Trader Joe s', 'PAYPAL *SPOTIFY'].map(S.tidy), ['Noodle Bar', "Mcdonald's", 'Walmart Supercenter', '7-Eleven', 'Trader Joe s', 'Spotify']));
test('a refund is money back, not income', () => {
  const types = (text, plus) => go(text, plus).map((e) => `${e.refund ? 'back' : e.type === 'income' ? 'in' : 'out'} ${e.amount}${e.skip ? ` ${e.skip}` : ''}`);
  assert.deepEqual(types(`Date,Description,Amount
01/04/2027,AMAZON MKTPLACE REFUND,20.00
01/05/2027,IRS TREAS 310 TAX REF,800.00
01/06/2027,PAYROLL ACME,2000.00
01/07/2027,KROGER 123,-54.20
01/08/2027,RETURNED CHECK,30.00
01/09/2027,STATE TAX REFUND,90.00`), ['back 20', 'in 800', 'in 2000', 'out 54.2', 'in 30', 'in 90']);
  // On a card, anything that comes in and is not a payment or a reward is money back.
  assert.deepEqual(types(`Transaction Date,Post Date,Description,Category,Type,Amount
01/02/2027,01/03/2027,TARGET 0001,Shopping,Sale,-40.00
01/06/2027,01/07/2027,TARGET 0001,Shopping,Return,12.00
01/07/2027,01/08/2027,CASH BACK REWARD,,Adjustment,5.00
01/08/2027,01/09/2027,Payment Thank You,,Payment,300.00`), ['out 40', 'back 12', 'in 5', 'in 300 moved']);
  // The app's own file comes back as it went out.
  const own = '"Date","Amount","Type","Category","Subcategory","Vendor"\n"2027-01-02","40","expense","Shopping","","Target"\n"2027-01-06","-12","expense","Shopping","","Target"\n"2027-01-07","2000","income","Income","","Acme"\n"2027-01-08","9","expense","Shopping","","Target"';
  assert.deepEqual(types(own), ['out 40', 'back 12', 'in 2000', 'out 9']);
  const here = (past) => S.match(go(own), past)[1].skip;
  assert.equal(here([{ date: '2027-01-06', type: 'expense', amount: -12, vendor: 'Target' }]), 'here');
  assert.equal(here([{ date: '2027-01-06', type: 'income', amount: 12, vendor: 'Target' }]), 'here', 'brought in as income before');
  assert.equal(here([{ date: '2027-01-06', type: 'expense', amount: 12, vendor: 'Target' }]), null, 'the purchase is not the refund');
});
test('Venmo, Cash App and mobile money: who it was with, and what for', () => {
  assert.deepEqual(say(go(`Account Statement - (@me),,,,,,
Account Activity,,,,,,
,ID,Datetime,Type,Status,Note,From,To,Amount (total),Amount (tip),Funding Source,Destination
,123,2027-01-03T12:00:00,Payment,Complete,pizza,Me Myself,Sam Lee,- $12.00,,Venmo balance,
,124,2027-01-04T12:00:00,Payment,Complete,rent,Ama O,Me Myself,+ $400.00,,,Venmo balance
,126,2027-01-05T12:00:00,Charge,Complete,tickets,Me Myself,Kofi M,+ $30.00,,,Venmo balance
,125,2027-01-06T12:00:00,Standard Transfer,Issued,,,,- $300.00,,,My bank`)), ['2027-01-03 -12 pizza, Sam Lee', '2027-01-04 +400 rent, Ama O', '2027-01-05 +30 tickets, Kofi M', '2027-01-06 -300 Standard Transfer (moved)']);
  assert.deepEqual(say(go(`Transaction ID,Date,Transaction Type,Currency,Amount,Fee,Net Amount,Asset Type,Status,Notes,Name of sender/receiver,Account
ab1,2027-01-03 12:00:00 CST,Cash Card Debit,USD,-$8.20,$0,-$8.20,,COMPLETE,WENDYS,,Visa Debit
ab2,2027-01-04 12:00:00 CST,Cash Out,USD,-$50.00,$0,-$50.00,,COMPLETE,,,My bank`)), ['2027-01-03 -8.2 Wendys', '2027-01-04 -50 Cash Out (moved)']);
  assert.deepEqual(say(go(`TRANSACTION DATE,FROM ACCT,FROM NAME,TRANS. TYPE,AMOUNT,FEES,BAL BEFORE,BAL AFTER,TO NAME,REF
03-Jan-2027 10:00:00 AM,233,ME M,TRANSFER,50.00,0.50,200,149.5,KOFI M,food
04-Jan-2027 10:00:00 AM,244,AMA O,TRANSFER,80.00,0,149.5,229.5,ME M,books`)), ['2027-01-03 -50 food, KOFI M', '2027-01-04 +80 books, AMA O']);
});
test('a card that calls it a purchase, and a card with two columns', () => {
  assert.deepEqual(say(go(`Transaction Date,Clearing Date,Description,Merchant,Category,Type,Amount (USD),Purchased By
01/03/2027,01/04/2027,TARGET 1234 HOUSTON TX,Target,Shopping,Purchase,27.50,Me
01/02/2027,01/02/2027,ACH DEPOSIT INTERNET TRANSFER,Ach Deposit,Payment,Payment,-90.00,Me`)), ['2027-01-03 -27.5 Target 1234 Houston', '2027-01-02 +90 Deposit Internet Transfer (moved)']);
  assert.deepEqual(say(go(`Status,Date,Description,Debit,Credit
Cleared,01/03/2027,COSTCO WHSE #1 HOUSTON TX,120.40,
Cleared,01/02/2027,"ONLINE PAYMENT, THANK YOU",,-50.00`)), ['2027-01-03 -120.4 Costco Whse', '2027-01-02 +50 Online Payment, Thank You (moved)']);
});
console.log(`${n} checks passed`);
