const {test,expect,collection,cards,go}=require('./support/b2-harness.cjs');
const {makeAlbum,coverage}=require('../fixtures/collection-filters.cjs');
const { trigger: genreTrigger, option: genreOption } = require("./support/collection-genre.cjs");
async function expectGenre(page, name) {
  await genreTrigger(page).click();
  await expect(genreOption(page, name)).toBeVisible();
  await page.keyboard.press("Escape");
}
const query = page => collection(page).getByRole("searchbox", { name: /Buscar en tu colecci/ });
async function open(page) {
  await page.goto("/?chapter=collection");
  await expect(cards(page).first()).toBeVisible();
}

test("collection cards keep two ellipsized lines and clear space above and below complete rows", async ({ page, request }, testInfo) => {
  const response = await request.get("/api/collection?includeGenres=0");
  const demo = await response.json();
  const records = Array.from({ length: 100 }, (_, index) => ({
    ...demo[index % demo.length],
    id: `spacing-${index}`,
    name: "El disco con un nombre deliberadamente largo",
    artists: [{ id: "artist-spacing", name: "Una banda con un nombre deliberadamente largo" }],
    release_date: "1994",
    genres: ["rock"],
  }));
  await page.route("**/api/collection?*", route => route.fulfill({ json: records }));
  await open(page);
  const frame = collection(page).locator("[data-page-size]");
  const next = collection(page).getByRole("button", { name: "Siguiente", exact: true });
  await expect(next).toBeVisible();

  for (const [width, height, rows] of [[1280, 720, 3], [1440, 900, 4], [1920, 1080, 4]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => frame.evaluate(node => getComputedStyle(node).getPropertyValue("--collection-rows").trim())).toBe(String(rows));
    const geometry = await frame.evaluate(node => {
      const frameBox = node.getBoundingClientRect();
      const visible = [...node.querySelectorAll('[data-collection-album-id][tabindex="0"]')];
      const boxes = visible.map(card => card.getBoundingClientRect());
      const filters = node.parentElement.querySelector('[data-discography="false"]').getBoundingClientRect();
      const next = node.nextElementSibling.querySelector("button").getBoundingClientRect();
      const lines = [...visible[0].querySelectorAll("[class*='details'] > *")];
      return {
        top: Math.min(...boxes.map(box => box.top)) - filters.bottom,
        bottom: next.top - Math.max(...boxes.map(box => box.bottom)),
        inside: boxes.every(box => box.top >= frameBox.top && box.bottom <= frameBox.bottom + 1),
        lines: lines.map(line => ({
          text: line.textContent,
          ellipsis: getComputedStyle(line).textOverflow === "ellipsis" &&
            getComputedStyle(line).whiteSpace === "nowrap" && line.scrollWidth > line.clientWidth,
        })),
      };
    });
    expect(geometry.top).toBeGreaterThanOrEqual(18);
    expect(geometry.bottom).toBeGreaterThanOrEqual(12);
    expect(geometry.inside).toBe(true);
    expect(geometry.lines).toEqual([
      { text: records[0].name, ellipsis: true },
      { text: records[0].artists[0].name, ellipsis: true },
    ]);
    await page.screenshot({ path: testInfo.outputPath(`coleccion-${width}x${height}.png`) });
  }
});

test('metal: resting controls meet contrast and keyboard focus stays visible; album page uses metal around acrylic',async({page},testInfo)=>{
 await open(page);
 const contrasts=await page.locator('[aria-label="Navegación por capítulos"] button, [class*="profileTrigger"] [class*="username"]').evaluateAll(nodes=>{
   const luminance=rgb=>rgb.slice(0,3).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
   return nodes.map(node=>{const style=getComputedStyle(node),surface=getComputedStyle(node.closest('button')||node);const colors=surface.backgroundImage.match(/rgba?\([^)]+\)/g)||[surface.backgroundColor];const ink=luminance(style.color.match(/[\d.]+/g).map(Number));return Math.min(...colors.map(c=>{const bg=luminance(c.match(/[\d.]+/g).map(Number));return(Math.max(bg,ink)+.05)/(Math.min(bg,ink)+.05);}));});
 });expect(contrasts.length).toBeGreaterThanOrEqual(6);for(const value of contrasts)expect(value).toBeGreaterThanOrEqual(4.5);
 const nav=page.getByRole('navigation',{name:'Navegación por capítulos',exact:true});await nav.getByRole('button').first().focus();await page.keyboard.press('Tab');await expect(nav.getByRole('button').nth(1)).toBeFocused();
 expect(await nav.getByRole('button').nth(1).evaluate(n=>getComputedStyle(n).outlineStyle)).toBe('solid');
 await cards(page).first().dblclick();await expect(page.getByTestId('album-detail-page')).toBeVisible();
 const close=page.getByTestId('album-detail-page').locator('header').getByRole('button',{name:'Volver',exact:true});
 expect(await close.locator('[aria-hidden]').evaluate(n=>getComputedStyle(n).color)).toBe('rgb(32, 52, 42)');
 const metadata = page.getByTestId("album-detail-page").locator("header p");
 await expect(metadata).toContainText(/Edici.n \d{4}/);
 expect(await metadata.evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(14);
 await page.screenshot({path:testInfo.outputPath('album-page-final.png')});await close.click();
 for(const [name,index] of [['Batea',2],['Mixtape Lab',4]]){
   await go(page,name,index);
   const chapter=page.locator('[data-rail-wrapper] > div > section').nth(index);
   if(index===2){
     await expect(chapter).toHaveAttribute('aria-label','La Batea');
     await expect(chapter.locator('h2')).toHaveCount(0);
   }else{
     expect(await chapter.locator('h2').first().evaluate(n=>getComputedStyle(n).color)).toBe('rgb(32, 52, 42)');
   }
   await expect(page.getByTestId('deck-now-playing-track')).toBeVisible();
   await page.screenshot({path:testInfo.outputPath(`chapter-${index}-final.png`)});
 }
});
test('metal: slow enrichment renders albums, preserves active filters and ignores older catalog membership',async({page})=>{
 const albums=[makeAlbum('a','1994',[],{name:'Órbita roja'}),makeAlbum('b','2024',[],{name:'Álbum B'})];let release;let entered;
 const started=new Promise(r=>entered=r);const gate=new Promise(r=>release=r);
 await page.route('**/api/collection?*',async r=>{if(r.request().url().includes('includeGenres=0'))return r.fulfill({json:albums,headers:{'X-CDV-Genres-State':'not-requested'}});entered();await gate;return r.fulfill({json:[{...albums[0],release_date:'1970',genres:['rock'],genreMetadata:coverage('complete',1,1)},makeAlbum('old','1970',['ambient'])],headers:{'X-CDV-Genres-State':'complete'}});});
 await open(page);await started;await expect(cards(page)).toHaveCount(2);
 await genreTrigger(page).click();await expect(collection(page)).toContainText('Consultando géneros');await page.keyboard.press("Escape");
 await query(page).fill('orbita roja');
 await expect(cards(page)).toHaveCount(1);
 await collection(page).getByRole('combobox',{name:'Filtrar por década',exact:true}).selectOption('1990s');release();
 await expectGenre(page, 'rock');await expect(cards(page)).toHaveCount(1);await expect(cards(page)).toHaveAttribute('data-collection-album-id','a');await expect(cards(page)).not.toContainText('1994');await expect(query(page)).toHaveValue('orbita roja');
 await genreTrigger(page).click();await expect(collection(page)).toContainText('Géneros parciales');
 await expect(genreOption(page, 'electronic')).toHaveCount(0);
});
