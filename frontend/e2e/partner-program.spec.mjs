import { test, expect } from '@playwright/test'
const base=process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4173'
for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 test(`partner application and safe retry ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  let requests=[]
  await page.route('**/partner-applications',async route=>{requests.push(route.request().postDataJSON());if(requests.length===1)await route.fulfill({status:503,body:'Unavailable'});else await route.fulfill({status:200,contentType:'application/json',body:'{"status":"received"}'})})
  await page.goto(base+'/partners')
  await page.getByRole('button',{name:'Reject',exact:true}).click()
  await expect(page.getByRole('heading',{name:/A better arrival/})).toBeVisible()
  await expect(page.getByText('£1.50 on reservations',{exact:false})).toBeVisible()
  await page.getByLabel('Your name',{exact:true}).fill('QA browser partner')
  await page.getByLabel('Business email',{exact:true}).fill('qa@example.invalid')
  await page.getByLabel('Business or property name',{exact:true}).fill('QA villa')
  await page.getByLabel('How would you refer guests?').fill('Synthetic test; no email')
  await page.getByRole('button',{name:'Send partner application'}).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button',{name:'Send partner application'}).click()
  await expect(page.getByRole('heading',{name:'Application received'})).toBeVisible()
  expect(requests).toHaveLength(2);expect(requests[0].requestKey).toBe(requests[1].requestKey)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
  expect(errors).toEqual([])
 })
}
