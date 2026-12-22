// Run with Playwright and Chrome. All writes go to a temporary browser profile.
const {chromium} = require('playwright');
const fs = require('fs');
const assert = require('assert').strict;
(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ?
    {executablePath:process.env.CHROMIUM_PATH} : {channel:'chrome'});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    const url = 'https://editor.invalid/';
    await page.route(url, r => r.fulfill({path:'LyricsEditor.html',contentType:'text/html;charset=utf-8'}));
    await page.goto(url);
    const files = {};
    for (const name of ['lyrics.json', 'score.txt']) {
      files[name] = fs.readFileSync('media/meguru-kisetsu/' + name, 'utf8');
    }
    await page.evaluate(async files => {
      const dir = await navigator.storage.getDirectory();
      window.showDirectoryPicker = async () => dir;
      window.replaceFile = async (name, data) => {
        const h = await dir.getFileHandle(name, {create:true});
        const w = await h.createWritable();
        await w.write(data);
        await w.close();
      };
      window.readFile = async name => (await (await dir.getFileHandle(name)).getFile()).text();
      for (const [name, value] of Object.entries(files)) await replaceFile(name, value);
    }, files);
    await page.click('#start');
    await page.fill('#text','あいう');
    await page.click('#undo');
    const original = JSON.parse(files['lyrics.json']).lines;
    assert.equal(await page.inputValue('#text'), original[0].text);
    await page.fill('#text','アイウ');
    await page.fill('#zh','校对测试');
    await page.click('#save');
    await page.locator('#status').filter({hasText:'保存成功'}).waitFor();
    const saved = await page.evaluate(() => readFile('lyrics.json'));
    const lines = JSON.parse(saved).lines;
    assert.deepEqual(lines.slice(1), original.slice(1));
    assert.equal(lines[0].start, original[0].start);
    assert.equal(lines[0].end, original[0].end);
    assert.equal(lines[0].zh, '校对测试');
    const score = await page.evaluate(() => readFile('score.txt'));
    assert.match(score, /^アイウ\|あ い う\|1150 \d+ \d+ 1562\|校对测试/);
    await page.fill('#zh','测试文件冲突');
    await page.evaluate(() => replaceFile('score.txt','external'));
    await page.click('#save');
    await page.locator('#status').filter({hasText:'外部修改'}).waitFor();
    assert.equal(await page.evaluate(() => readFile('lyrics.json')), saved);
    assert.equal(await page.evaluate(() => readFile('score.txt')), 'external');
    assert.deepEqual(errors, []);
    console.log('PASS editor timing, readings, undo, synced save and conflict protection');
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e);process.exitCode=1});
