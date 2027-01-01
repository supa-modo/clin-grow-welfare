import { test, expect } from '@playwright/test';
test.setTimeout(90_000);
test('a loan repayment can be recorded with cents',async({page})=>{
 const user={id:'admin',name:'Test Treasurer',roles:['Treasurer'],permissions:['officialsPortal.loans.view','officialsPortal.loans.postRepayment']};
 await page.addInitScript(user=>{localStorage.setItem('clingrow_token','isolated');localStorage.setItem('clingrow_user',JSON.stringify(user));},user);
 let sent:any;
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;let body:any={data:[],unreadCount:0};
  if(path.endsWith('/auth/me'))body={user};
  if(path.endsWith('/repay')){sent=route.request().postDataJSON();body={repayment:{}};}
  if(path.endsWith('/loans'))body={data:[{id:'l1',loanNumber:'LN-1',member:{name:'Test Member',membershipNumber:'CG1'},applicationDate:'2026-07-01',disbursedAt:'2026-07-01',approvedAmount:1000,requestedAmount:1000,totalOutstanding:1100.25,status:'ACTIVE',interestCharges:[],repayments:[],penalties:[]}],meta:{page:1,pageSize:20,total:1,totalPages:1},summary:{total:1,totalOutstanding:1100.25,activeCount:1,approvalQueue:0,atRisk:0}};
  await route.fulfill({json:body});
 });
 await page.goto('/officials/loans');
 await page.getByRole('button',{name:/Repay/}).first().click();
 const amount=page.getByLabel('Repayment amount');
 await amount.fill('1100.25');
 expect(await amount.evaluate((input:HTMLInputElement)=>input.checkValidity())).toBe(true);
 await page.getByRole('button',{name:'Post Repayment',exact:true}).click();
 await expect.poll(()=>sent?.amount).toBe(1100.25);
});
