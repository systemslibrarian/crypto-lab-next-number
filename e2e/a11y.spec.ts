import AxeBuilder from '@axe-core/playwright';
import { auditControlNames, formatControlNameFailures } from './control-names';
import {expect,test,type Page} from '@playwright/test';

const WCAG=['wcag2a','wcag2aa','wcag21a','wcag21aa'];

// The shared Challenge panel shows its state with an icon, words and a colour. Until the first run two icons are
// the single symbol ○, and axe never decides contrast for text that is only symbols (messageKey nonBmp). So this
// gate measures those two itself, against the 4.5:1 that text needs, and accepts no other undecided node.
const SYMBOL_ICONS=['#student-state-icon','#student-trial-icon'];
async function symbolContrast(page:Page,selector:string):Promise<number>{
  return page.locator(selector).evaluate((node)=>{
    const context=Object.assign(document.createElement('canvas'),{width:1,height:1}).getContext('2d',{willReadFrequently:true})!;
    const pixel=(colour:string)=>{context.clearRect(0,0,1,1);context.fillStyle=colour;context.fillRect(0,0,1,1);return [...context.getImageData(0,0,1,1).data]};
    let behind:Element|null=node,back=pixel('transparent');
    while(behind&&back[3]===0){back=pixel(getComputedStyle(behind).backgroundColor);behind=behind.parentElement}
    const ink=pixel(getComputedStyle(node).color);
    if(ink[3]!==255||back[3]!==255)throw new Error('the icon or its background is see-through');
    const light=(p:number[])=>{const [r,g,b]=p.slice(0,3).map(v=>{const c=v/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4});return 0.2126*r+0.7152*g+0.0722*b};
    const [a,b]=[light(ink),light(back)].sort((x,y)=>y-x);
    return (a+0.05)/(b+0.05);
  });
}
async function scan(page:Page){
  // The sticky top bar covers whatever has scrolled under it, and axe 4.14 leaves text behind it
  // undecided (bgOverlap) instead of measuring it. That is the scroll position, not the colours:
  // scan from the top, where nothing sits under the bar.
  await page.evaluate(()=>window.scrollTo(0,0));
  await expect(page.locator('main#app h1')).toHaveCount(1);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
  expect(overflow,'WCAG 1.4.10: no horizontal scroll at viewport width').toBe(false);
  const result=await new AxeBuilder({page}).withTags(WCAG).analyze();
  expect(result.violations.map(v=>`${v.id}: ${v.nodes.map(n=>n.target.join(',')).join('; ')}`)).toEqual([]);
  const undecided:string[]=[];
  for(const rule of result.incomplete.filter(v=>WCAG.some(t=>v.tags.includes(t))))for(const node of rule.nodes){
    const target=node.target.join(',');
    const keys=node.any.map(check=>(check.data as {messageKey?:string}|null)?.messageKey);
    if(rule.id==='color-contrast'&&SYMBOL_ICONS.includes(target)&&keys.length>0&&keys.every(key=>key==='nonBmp')){
      expect(await symbolContrast(page,target),`${target}: measured contrast`).toBeGreaterThanOrEqual(4.5);
    }else undecided.push(`${rule.id}: ${target}`);
  }
  expect(undecided,'axe must decide WCAG checks, not leave inconclusive contrast').toEqual([]);
  const best=await new AxeBuilder({page}).withRules(['region','landmark-one-main']).analyze();
  expect(best.violations.map(v=>v.id)).toEqual([]);
  // axe's `label` rule accepts a bare `placeholder` as an accessible name, so a
  // deleted label can leave this gate green. See `control-names.ts`.
  expect(formatControlNameFailures(await auditControlNames(page)),'form controls named only by placeholder/title').toEqual([]);
  const rgb=await page.evaluate(()=>{const h=getComputedStyle(document.documentElement),b=getComputedStyle(document.body);return [h.backgroundColor,b.color]});
  expect(rgb[0]).not.toBe('rgba(0, 0, 0, 0)');
}
for(const width of [1280,380])test(`production page: reachable states pass WCAG A/AA at ${width}px`,async({page})=>{
  test.setTimeout(120000);
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width,height:850});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('./');await expect(page.locator('#exhibit section').first()).toBeVisible();
  expect(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  await scan(page);
  await page.getByRole('button',{name:'Try all hidden bits'}).click();await expect(page.locator('#java-out')).toContainText(/state recovered|candidate states fit|No state fits/,{timeout:30000});await scan(page);await page.locator('#java-first').fill('1');await expect(page.locator('#java-out')).toContainText('Retired');await scan(page);
  expect(errors).toEqual([]);
});
