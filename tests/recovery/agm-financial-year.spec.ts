import { test, expect, type Page } from '@playwright/test';
test.setTimeout(90_000);
const year = {id:'fy',name:'FY-2026',status:'CLOSING',startDate:'2026-01-01',endDate:'2026-12-20',agmDate:'2026-12-20',_count:{journalEntries:1,contributions:1}};
async function setup(page:Page, handler:(path:string,method:string,body:any)=>unknown, roles=['SystemAdmin','Secretary']){
 const user={id:'admin',name:'Audit Administrator',roles,permissions:['financialYears.view','financialYears.create','financialYears.update','officialsPortal.reports.view','officialsPortal.yearEnd.manage','officialsPortal.yearEnd.approve','officialsPortal.welfareClaims.view','officialsPortal.welfareClaims.approve','officialsPortal.welfareClaims.pay']};
 await page.addInitScript(user=>{localStorage.setItem('clingrow_token','isolated');localStorage.setItem('clingrow_user',JSON.stringify(user));},user);
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname.replace(/^\/api/,'');
  const body=path==='/auth/me'?{user}:handler(path,req.method(),req.postData()?req.postDataJSON():null)??{data:[],types:[],unreadCount:0};
  await route.fulfill({json:body});
 });
}
test('plan next year with start, AGM and savings dates',async({page})=>{
 let saved:any;
 await setup(page,(path,method,body)=>{if(path==='/ledger/financial-years'){if(method==='POST'){saved=body;return {year:{...body,id:'next',status:'PLANNED'}};}return {years:[year]};}});
 await page.goto('/officials/ledger/financial-years');
 await page.getByRole('button',{name:'New Financial Year',exact:true}).click();
 const modal=page.getByRole('dialog');
 await modal.locator('input[type=date]').nth(0).fill('2027-02-01');
 await modal.getByRole('button',{name:'Plan year',exact:true}).click();
 await expect.poll(()=>saved?.startDate).toBe('2027-02-01');
 expect(saved.agmDate).toBe('2027-12-20');expect(saved.savingsStopDate).toBe('2027-10-31');
 await page.screenshot({path:'../output/ui/financial-years.png',fullPage:true});
});
test('AGM payout requires a reference and clears one member after recording payment',async({page})=>{
 let paid:any=null;
 const member={id:'allocation',memberId:'m',memberName:'Test Member',membershipNumber:'CG1',shareBalance:1000,savingsBalance:4000,allocatedAmount:1100,totalPayout:6100};
 await setup(page,(path,method,body)=>{
  if(path==='/ledger/financial-years')return {years:[year]};
  if(path==='/audit-year-end/year-end/fy')return {data:{financialYear:year,closing:{id:'closing',status:'POSTED'},members:[{...member,...(paid?{paidAt:new Date().toISOString(),paymentReference:paid.paymentReference}:{})}],blockers:[],memberCapital:5000,surplus:1100,totalPayout:6100,paidAmount:paid?6100:0,remainingPayout:paid?0:6100,welfareKitty:2000,availableCash:paid?2000:8100}};
  if(path==='/audit-year-end/allocations/allocation/pay'){paid=body;return {allocation:{confirmationEmail:'QUEUED'}};}
 });
 await page.goto('/officials/ledger/agm-distribution');
 await expect(page.getByRole('button',{name:'Close year',exact:true})).toBeDisabled();
 await page.screenshot({path:'../output/ui/agm-register.png',fullPage:true});
 await page.getByRole('button',{name:'Record payment',exact:true}).click();
 const modal=page.getByRole('dialog');await expect(modal.getByRole('button',{name:'Record payment',exact:true})).toBeDisabled();
 await modal.getByLabel('Payment reference',{exact:true}).fill('BANK-TEST-001');
 await modal.getByRole('button',{name:'Record payment',exact:true}).click();
 await expect.poll(()=>paid?.paymentReference).toBe('BANK-TEST-001');expect(paid.paymentMethod).toBe('BANK');
 await expect(page.getByText('The confirmation email is queued.',{exact:true})).toBeVisible();
 await expect(page.getByText('BANK-TEST-001',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Close year',exact:true})).toBeEnabled();
});
for(const [status,note] of [['NO_EMAIL','The member has no email address, so no confirmation was sent.'],['NOT_CONFIRMED','The confirmation email may not have been sent. Tell the member directly.'],[undefined,null]] as const)
 test(`AGM payout message when the email status is ${status??'not sent by the server'}`,async({page})=>{
  await setup(page,path=>{
   if(path==='/ledger/financial-years')return {years:[year]};
   if(path==='/audit-year-end/year-end/fy')return {data:{financialYear:year,closing:{id:'closing',status:'POSTED'},members:[{id:'allocation',memberId:'m',memberName:'Test Member',membershipNumber:'CG1',shareBalance:1000,savingsBalance:0,allocatedAmount:0,totalPayout:1000}],blockers:[],memberCapital:1000,surplus:0,totalPayout:1000,paidAmount:0,remainingPayout:1000,welfareKitty:0,availableCash:1000}};
   if(path.endsWith('/pay'))return {allocation:{confirmationEmail:status}};
  });
  await page.goto('/officials/ledger/agm-distribution');
  await page.getByRole('button',{name:'Record payment',exact:true}).click();
  await page.getByRole('dialog').getByLabel('Payment reference',{exact:true}).fill('CASH-TEST-002');
  await page.getByRole('dialog').getByRole('button',{name:'Record payment',exact:true}).click();
  await expect(page.getByText('Payment to Test Member recorded',{exact:true})).toBeVisible();
  if(note)await expect(page.getByText(note,{exact:true})).toBeVisible();
  else await expect(page.getByText(/confirmation/)).toHaveCount(0);
  await page.screenshot({path:`../output/ui/agm-payout-${status??'none'}.png`});
 });

test('welfare expense approval precedes recording its payment',async({page})=>{
 const expense:any={id:'e',description:'AGM venue hire',payee:'Meeting venue',amount:500,status:'SUBMITTED',financialYear:year};let payment:any;
 await setup(page,(path,method,body)=>{
  if(path==='/ledger/financial-years')return {years:[year]};
  if(path==='/welfare/expenses')return {data:[expense],sources:{WELFARE_KITTY:2000,GROUP_INCOME:300}};
  if(path==='/welfare/expenses/e/approve'){expense.status='APPROVED';return {data:expense};}
  if(path==='/welfare/expenses/e/pay'){payment=body;expense.status='PAID';expense.paymentReference=body.paymentReference;return {data:expense};}
 });
 await page.goto('/officials/welfare?tab=expenses');
 const panel=page.getByRole('table');
 await panel.getByRole('button',{name:'Approve',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:/^Approve/}).click();
 await panel.getByRole('button',{name:'Record payment',exact:true}).click();
 await expect(page.getByRole('dialog').getByRole('button',{name:'Record payment',exact:true})).toBeDisabled();
 await page.getByLabel('Expense payment reference').fill('KITTY-TEST-001');await page.getByRole('dialog').getByRole('button',{name:'Record payment',exact:true}).click();
 await expect.poll(()=>payment?.paymentReference).toBe('KITTY-TEST-001');await expect(panel.getByText('KITTY-TEST-001',{exact:true})).toBeVisible();await expect(panel.getByRole('button',{name:'Record payment',exact:true})).toHaveCount(0);
 await page.screenshot({path:'../output/ui/welfare-expenses.png',fullPage:true});
});

test('recording an expense asks where the money is deducted from',async({page})=>{
 let saved:any;
 await setup(page,(path,method,body)=>{
  if(path==='/ledger/financial-years')return {years:[{...year,status:'OPEN'}]};
  if(path==='/welfare/expenses'){if(method==='POST'){saved=body;return {expense:{id:'new'}};}return {data:[],sources:{WELFARE_KITTY:2000,GROUP_INCOME:300}};}
 });
 await page.goto('/officials/welfare?tab=expenses');
 await page.getByRole('button',{name:'Add expense',exact:true}).first().click();
 const dialog=page.getByRole('dialog');const submit=dialog.getByRole('button',{name:'Add expense',exact:true});
 await dialog.getByLabel('Expense description').fill('Hall hire');await dialog.getByLabel('Expense payee').fill('Community hall');await dialog.getByLabel('Expense amount').fill('500');
 await expect(submit).toBeDisabled();
 await dialog.getByRole('radio',{name:/Group income/}).check({force:true});
 await expect(dialog.getByText('More than the money available',{exact:true})).toBeVisible();await expect(submit).toBeDisabled();
 await dialog.getByRole('radio',{name:/Collected from members/}).check({force:true});await submit.click();
 await expect.poll(()=>saved?.fundingSource).toBe('MEMBER_CONTRIBUTIONS');expect(saved.amount).toBe(500);
});

const registerMembers = [
 {id:'a',memberId:'a',memberName:'Early Member',membershipNumber:'CG1'},
 {id:'b',memberId:'b',memberName:'Later Member',membershipNumber:'CG2'},
].map(member=>({...member,shareBalance:10000,savingsBalance:0,allocatedAmount:6000,totalPayout:16000}));
const register = {financialYear:year,closing:{id:'closing',status:'READY_FOR_AGM'},members:registerMembers,blockers:[],memberCapital:20000,surplus:12000,totalPayout:32000,paidAmount:0,remainingPayout:32000,welfareKitty:2000,availableCash:34000};

test('AGM approval uses the default formula and no comparison is offered',async({page})=>{
 const mutations:string[]=[];let comparisonReads=0;
 await setup(page,(path,method)=>{
  if(method!=='GET')mutations.push(path);
  if(path==='/ledger/financial-years')return {years:[year]};
  if(path==='/audit-year-end/year-end/fy')return {data:register};
  if(path.endsWith('/comparison'))comparisonReads++;
  return {data:{}};
 });
 await page.goto('/officials/ledger/agm-distribution');
 await expect(page.getByText('Early Member',{exact:true})).toBeVisible();
 await expect(page.getByText(/compar/i)).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Record payment',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Record AGM approval',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Record approval',exact:true}).click();
 await expect.poll(()=>mutations).toEqual(['/audit-year-end/year-end/closing/approve']);
 expect(comparisonReads).toBe(0);
});

test('the payout register can be searched and shows what must be settled first',async({page})=>{
 await setup(page,path=>{
  if(path==='/ledger/financial-years')return {years:[year]};
  if(path==='/audit-year-end/year-end/fy')return {data:{...register,closing:null,blockers:['2 operating meetings remain open.']}};
 },['Treasurer']);
 await page.goto('/officials/ledger/agm-distribution');
 await expect(page.getByText('2 operating meetings remain open.',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Prepare distribution',exact:true})).toBeDisabled();
 await page.getByPlaceholder('Search member').fill('CG2');
 await expect(page.getByText('Later Member',{exact:true})).toBeVisible();
 await expect(page.getByText('Early Member',{exact:true})).toHaveCount(0);
});
