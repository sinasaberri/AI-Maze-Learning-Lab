/* Real-browser checks. Load with require() in a Playwright session; no mocked trainer. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const output = path.join(root, 'output/playwright/release')
const button = (page, name) => page.getByRole('button', { name, exact: true }).filter({ visible: true })
async function checkpoint(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('maze-learning-lab', 1)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const item = db.transaction('checkpoints').objectStore('checkpoints').get('active')
      item.onsuccess = () => { db.close(); resolve(item.result) }
      item.onerror = () => reject(item.error)
    }
  }))
}
async function capture(page, name) {
  await fs.mkdir(output, { recursive: true })
  await page.screenshot({ path: path.join(output, `${name}.png`) })
}
async function ready(page) {
  await page.locator('#maze-heading').waitFor()
  await page.waitForFunction(() => ['connected', 'standby'].includes(document.querySelector('.connection')?.dataset.status))
}
async function finishLesson(page) {
  if (await button(page, 'Next: try').count()) await button(page, 'Next: try').click()
  if (await button(page, 'Next: update').count()) await button(page, 'Next: update').click()
}
async function core(page) {
  await ready(page)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await button(page, 'Quick guide').click()
  await button(page, 'Explain one real move').click()
  await page.waitForFunction(() => document.querySelector('.board-stage')?.dataset.phase === '0')
  const committed = await checkpoint(page)
  const before = await page.locator('.chosen-action strong').innerText()
  assert(Math.abs(Number(before) - committed.last.q_before) < .00006)
  await button(page, 'Next: try').click()
  assert.equal(await page.locator('.chosen-action strong').innerText(), before)
  await page.waitForTimeout(400)
  const agent = await page.locator('.moving-agent').boundingBox()
  const cell = await page.locator('.cell.agent').boundingBox()
  assert(Math.abs(agent.x - cell.x) < 1 && Math.abs(agent.y - cell.y) < 1)
  await button(page, 'Next: update').click()
  const after = await page.locator('.chosen-action strong').innerText()
  assert(Math.abs(Number(after) - committed.last.q_after) < .00006)
  await button(page, /^01 Choose/).click()
  await button(page, /^03 Update/).click()
  assert.deepEqual(await checkpoint(page), committed)
  const help = button(page, 'About Exploration')
  await help.hover()
  await page.getByRole('tooltip').filter({ hasText: 'Exploration' }).waitFor({ state: 'visible' })
  await page.keyboard.press('Escape')
  await help.focus()
  await page.getByRole('tooltip').filter({ hasText: 'Exploration' }).waitFor({ state: 'visible' })
  await page.keyboard.press('Escape')
  for (const name of ['Q-values', 'Policy', 'Trail']) await page.getByRole('group', {name:'Maze overlay',exact:true}).getByRole('button',{name,exact:true}).click()
  await button(page, 'Show shortest-path reference').click()
  assert.equal(await page.locator('.reference-line').count(), 1)
  await button(page, 'Hide reference').click()
  await page.locator('button.cell').nth(1).click()
  await button(page, 'Follow decision').click()
  await button(page, /^(Start|Resume) training$/).click()
  await page.waitForFunction(() => document.querySelector('.board-stage').dataset.phase === '1')
  await button(page, 'Pause training').click()
  const paused = await checkpoint(page)
  await page.waitForTimeout(1700)
  assert.deepEqual(await checkpoint(page), paused)
  await finishLesson(page)
  await button(page, 'Compare before & now').click()
  await page.locator('.comparison-card').first().waitFor()
  assert.deepEqual(await checkpoint(page), paused)
  await page.locator('.policy-comparison').scrollIntoViewIfNeeded()
  await capture(page, 'comparison-dark')
  await button(page, 'Reset training').click()
  await button(page, 'Keep this run').click()
  assert.deepEqual(await checkpoint(page), paused)
  await page.reload()
  await ready(page)
  assert.deepEqual(await checkpoint(page), paused)
  await page.locator('.maze-panel').scrollIntoViewIfNeeded()
  await capture(page, 'desktop-dark')
  await button(page, 'Switch to light theme').click()
  await capture(page, 'desktop-light')
  await button(page, 'Switch to dark theme').click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await page.locator('.moving-agent').evaluate(el => getComputedStyle(el).transitionDuration), '0s')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  assert.deepEqual(errors, [])
  return { chooseTryUpdate:'matches server', replay:'unchanged', pause:'frozen', compare:'unchanged', reload:'exact', help:'hover/focus/Escape', errors }
}
async function mobile(browser, origin) {
  const reports = []
  for (const [width, height] of [[320,740],[375,812],[390,844],[768,1024],[844,390]]) {
    const context = await browser.newContext({ viewport: {width,height}, isMobile:true, hasTouch:true })
    const page = await context.newPage()
    page.setDefaultTimeout(7000)
    await page.goto(origin)
    await ready(page)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `overflow ${width}`)
    await button(page, 'About Map views').tap()
    const tooltip = page.getByRole('tooltip').filter({hasText:'Map views'})
    assert(await tooltip.isVisible())
    const box = await tooltip.boundingBox()
    assert(box.x >= 0 && box.x + box.width <= width + 1)
    await page.keyboard.press('Escape')
    const compact = await page.locator('.setup-toggle').isVisible()
    if (compact) {
      await page.locator('.setup-toggle').click()
      assert.equal(await page.locator('.setup-toggle').getAttribute('aria-expanded'), 'true')
    }
    await button(page, 'Settings').click()
    assert(await page.getByRole('dialog',{name:'Training settings',exact:true}).isVisible())
    await button(page, 'Cancel').click()
    if (compact) await page.locator('.setup-toggle').click()
    const targets = await page.locator('.help-trigger').filter({visible:true}).evaluateAll(nodes => nodes.map(n => {const r=n.getBoundingClientRect();return Math.min(r.width,r.height)}))
    assert(Math.min(...targets) >= 44)
    await page.locator('.board-stage').scrollIntoViewIfNeeded()
    await capture(page, `phone-${width}-dark`)
    await button(page, 'Switch to light theme').click()
    await capture(page, `phone-${width}-light`)
    await page.evaluate(() => document.documentElement.style.fontSize = '200%')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `200% overflow ${width}`)
    await capture(page, `phone-${width}-large-text`)
    reports.push({width,height,overflow:false,text200:true,touchHelp:true,helpTarget:Math.min(...targets)})
    await context.close()
  }
  return reports
}
async function neuralStart(page) {
  await ready(page)
  await page.getByRole('group',{name:'Learning model',exact:true}).getByRole('button',{name:'Neural network',exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('.model-switcher button[aria-pressed=true]')?.textContent==='Neural network')
  await page.waitForFunction(()=>['connected','standby'].includes(document.querySelector('.connection')?.dataset.status))
  let before
  for (let attempt=0;attempt<40;attempt++) {
    before=await checkpoint(page)
    if (before?.neural) break
    await page.waitForTimeout(50)
  }
  assert(before?.neural,'Neural checkpoint is committed before inspection')
  await button(page,'Explain a move').click()
  await page.waitForFunction(()=>document.querySelector('.board-stage')?.dataset.phase==='0')
  const after = await checkpoint(page)
  await page.getByRole('group',{name:'Training visualization',exact:true}).getByRole('button',{name:'Neural network',exact:true}).click()
  await page.locator('.network-graph').waitFor()
  assert(Math.abs(Number(await page.locator('.chosen-output b').innerText())-after.last.q_before)<.0006)
  await button(page,'Next: try').click()
  assert(Math.abs(Number(await page.locator('.chosen-output b').innerText())-after.last.q_before)<.0006)
  await button(page,'Next: update').click()
  assert(Math.abs(Number(await page.locator('.chosen-output b').innerText())-after.last.q_after)<.0006)
  assert.equal(await page.locator('.network-wire.changed').count(),16)
  await page.getByRole('button',{name:/Inspect hidden neuron H1,/}).click()
  await page.locator('.network-connection-picker select').selectOption(`2:0:${after.last.action}`)
  const delta = after.neural.w2[0][after.last.action]-before.neural.w2[0][after.last.action]
  assert(Math.abs(Number((await page.locator('.network-weight-change b').innerText()).replace('Δ','').trim())-delta)<.0000006)
  await button(page,/^01 Choose/).click()
  await button(page,/^03 Update/).click()
  assert.deepEqual(await checkpoint(page),after)
  await page.locator('.network-graph').scrollIntoViewIfNeeded()
  await capture(page,'network-learning')
  await page.getByRole('group',{name:'Playback speed',exact:true}).getByRole('button',{name:'16× playback speed',exact:true}).click()
  await button(page,'Resume training').click()
  return {outputs:'match actual forward pass',visibleChanges:16,weightDelta:delta,replay:'unchanged',started:true}
}
async function neuralFinish(page) {
  await page.waitForFunction(()=>document.querySelector('[data-testid=episodes]')?.textContent?.replace(/\s/g,'')==='300/300',{},{timeout:240000})
  const saved = await checkpoint(page)
  assert.equal(saved.completed,300)
  await page.getByRole('group',{name:'Training visualization',exact:true}).getByRole('button',{name:'Maze',exact:true}).click()
  await button(page,'Test policy').click()
  await page.waitForFunction(()=>document.querySelector('.preview-result strong')?.textContent==='Goal reached')
  assert.deepEqual(await checkpoint(page),saved)
  await page.locator('.board-stage').scrollIntoViewIfNeeded()
  await capture(page,'trained-maze')
  await button(page,'Back to training view').click()
  await button(page,'Compare before & now').click()
  await page.locator('.comparison-card').first().waitFor()
  assert((await page.locator('.comparison-card').nth(1).innerText()).includes('Reached the coin'))
  assert.deepEqual(await checkpoint(page),saved)
  await page.locator('.policy-comparison').scrollIntoViewIfNeeded()
  await capture(page,'trained-comparison')
  await page.getByRole('group',{name:'Training visualization',exact:true}).getByRole('button',{name:'Neural network',exact:true}).click()
  await page.locator('.network-graph').scrollIntoViewIfNeeded()
  await capture(page,'trained-network')
  await page.reload()
  await ready(page)
  assert.deepEqual(await checkpoint(page),saved)
  await page.getByRole('group',{name:'Training visualization',exact:true}).getByRole('button',{name:'Neural network',exact:true}).click()
  await page.setViewportSize({width:375,height:812})
  await page.locator('.network-graph').scrollIntoViewIfNeeded()
  await capture(page,'phone-network')
  await page.evaluate(()=>document.documentElement.style.fontSize='200%')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  await capture(page,'phone-network-large-text')
  await page.evaluate(()=>document.documentElement.style.fontSize='')
  await page.setViewportSize({width:1440,height:1000})
  return {episodes:saved.completed,steps:saved.total_steps,recentSuccess:saved.history.slice(-20).filter(e=>e.success).length,policy:'goal',evaluation:'unchanged',comparison:'unchanged',reload:'all weights exact',neuralPhone200:true}
}
module.exports = {core,mobile,neuralStart,neuralFinish,ready,checkpoint,capture,button,finishLesson,output}
if (require.main === module) {
  ;(async()=>{
    const {chromium}=require('playwright')
    const fsSync=require('node:fs')
    const installedChrome=process.platform==='win32' ? path.join(process.env.ProgramFiles || 'C:/Program Files','Google/Chrome/Application/chrome.exe') : ''
    const executablePath=process.env.MAZE_BROWSER || (fsSync.existsSync(installedChrome) ? installedChrome : undefined)
    const browser=await chromium.launch({headless:true,executablePath})
    try {
      const origin=process.env.MAZE_QA_URL || 'http://127.0.0.1:8011'
      const context=await browser.newContext({viewport:{width:1440,height:1000}})
      const page=await context.newPage()
      await page.goto(origin)
      const results={core:await core(page),mobile:await mobile(browser,origin)}
      const neuralContext=await browser.newContext({viewport:{width:1440,height:1000}})
      const neuralPage=await neuralContext.newPage()
      await neuralPage.goto(origin)
      results.neuralStart=await neuralStart(neuralPage)
      results.neural=await neuralFinish(neuralPage)
      await fs.writeFile(path.join(output,'browser-results.json'),JSON.stringify(results,null,2)+'\n')
      console.log(JSON.stringify(results,null,2))
    } finally {await browser.close()}
  })().catch(error=>{console.error(error);process.exitCode=1})
}
