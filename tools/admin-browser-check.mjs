import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
if(!process.env.TEST_ADMIN_EMAIL||!process.env.TEST_ADMIN_PASSWORD)throw Error('Set temporary local admin credentials')
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:existsSync(edge)?{executablePath:edge}:{})})
try{
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  await page.goto((process.argv[2]||'http://127.0.0.1:58080')+'/admin')
  await page.getByText('Sign in with an administrator account.').waitFor()
  await page.getByRole('button',{name:'Sign in'}).last().click()
  await page.getByLabel('Email',{exact:true}).fill(process.env.TEST_ADMIN_EMAIL)
  await page.getByLabel('Password',{exact:true}).fill(process.env.TEST_ADMIN_PASSWORD)
  await page.getByRole('dialog').getByRole('button',{name:'Sign in'}).click()
  await page.getByRole('heading',{name:'Instances'}).waitFor()
  assert.ok(await page.getByText('Commentary finalized').isVisible())
  assert.ok(await page.getByRole('heading',{name:'Recorded probe'}).isVisible())
  await page.getByText(/Historical runner output/).waitFor()
  await page.screenshot({path:'evidence/admin.png'})
  console.log('PASS admin browser authorization and diagnostics')
}finally{await browser.close()}
