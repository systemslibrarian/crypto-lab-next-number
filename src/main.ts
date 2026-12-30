import './styles.css';
import { inBand, onesBand, runsBand } from './sampleBands';
import { allMultiplierGoodPercent, oddMultiplierGoodPercent } from './latticeSample';
import {JavaRandom} from './gen/javaRandom';
import {toyNext} from './gen/toyDecimal';
import {Q,W,advance,output,randomBelow} from './gen/lcg';
import {recoverLcg} from './attack/lattice2d';
import {verifyLcg} from './verify/verify';
import type {GameResult,Kind} from './game/nextBit';
import { mountNextChallenge } from './student-challenge';
import { watchExhibitStrip } from './exhibit-strip';

const root=document.querySelector<HTMLElement>('#exhibit')!;
root.innerHTML=`
<section aria-labelledby="intro"><h2 id="intro">Can you guess the next output?</h2><p>A simulation generator can make a stream that looks random but follows a public rule. Seeing its output can reveal what it will say next. A cryptographic generator must make prediction computationally infeasible; the next-bit game makes that demand precise.</p><p class="warn card"><strong>Scope:</strong> The decimal generator is a toy. Java's <code>Random</code> is implemented from the Java SE 21 formula; the 512-bit example is Boneh and Shoup's LCG, not a deployed generator. ChaCha20 is the real RFC 8439 control. None of this is a proof of ChaCha20 security. Not production crypto — a teaching demo.</p></section>
<section id="exhibit-1" aria-labelledby="toy"><h2 id="toy">1 · Guess the fourth number</h2><p>Public rule: multiply by 21, add 7, keep the last four digits. Each output is the whole state. Apply the rule to the third number.</p><div id="toy-seq" class="output mono"></div><label for="toy-guess">Your guess (0–9999)</label><input id="toy-guess" type="number" min="0" max="9999"><button id="toy-check">Check</button><button id="toy-new">Try another start</button><output id="toy-out" aria-live="polite">Your guess has not been checked.</output></section>
<section id="exhibit-2" aria-labelledby="java"><h2 id="java">2 · Hide sixteen bits: java.util.Random</h2><p><code>nextInt()</code> shows the top 32 bits of a 48-bit state. Try the 65,536 possible low bits, advance each with <code>(state × 0x5DEECE66D + 0xB) mod 2⁴⁸</code>, and keep those that match the second output. The worker counts actual guesses.</p><div class="grid"><div><label for="java-first">First signed nextInt</label><input id="java-first" inputmode="numeric"><label for="java-second">Second signed nextInt</label><input id="java-second" inputmode="numeric"></div><div><button id="java-new">Generate two outputs</button><button id="java-break">Try all hidden bits</button><button id="java-cancel" disabled>Cancel search</button><output id="java-out" aria-live="polite">No state recovered.</output></div></div><details><summary>Why the book says 2²² for Java's Math.random</summary><p>Java's nextDouble combines next(26) then next(27). The first half hides 22 of 48 bits, which is the 2²² search the book describes for Math.random; the second hides 21. These are state recoveries, not guesses of a weak seed.</p><button id="double-run">Run the 2²² first-half search</button><button id="double-cancel" disabled>Cancel</button><output id="double-out" aria-live="polite">Search not run.</output></details></section>
<section id="exhibit-3" aria-labelledby="lattice"><h2 id="lattice">3 · Too many hidden bits to enumerate</h2><p>For the book's q = 2⁵¹², c = 32, w = 2²⁵¹, one output hides 251 bits. Two truncated outputs constrain a lattice point to a tiny square. Exact BigInt Gauss reduction and nearest-plane rounding find candidate states; a prediction appears only when exactly one candidate fits.</p><div class="grid"><div class="card"><h3>A small picture before the large numbers</h3><svg viewBox="0 0 250 130" role="img" aria-label="The observed corner g at 9,7; the nearby lattice point u at 7,6; error e spans two units left and one down"><path d="M25 105H230 M25 105V12" stroke="#b8cbd9" fill="none"/><path d="M165 45h34v16h-34z" fill="none" stroke="#ffce75" stroke-width="2"/><circle cx="165" cy="61" r="5" fill="#50e1c5"/><circle cx="199" cy="45" r="5" fill="#ffadad"/></svg><p>Book Fig. 3.9: basis (1,5), (0,29), observed corner g=(9,7), nearby u=(7,6). The diagram illustrates proximity, not a continuous real-number generator.</p></div><div><button id="lattice-run">Run a 512-bit instance</button><button id="lattice-rate">Try 200 random odd multipliers</button><button id="lattice-cancel" disabled>Cancel trial run</button><output id="lattice-out" aria-live="polite">No trial run.</output><output id="lattice-sample" aria-live="polite">No instance yet.</output></div></div></section>
<section id="exhibit-4" aria-labelledby="game"><h2 id="game">4 · The next-bit game</h2><p>The adversary sees two earlier outputs and guesses one bit of the next output. On an unresolved recovery it falls back to a fresh random bit; the same predictor tries both Java output and ChaCha20 bytes. A measured half-win rate for this predictor is only evidence about this predictor.</p><label for="game-kind">Generator</label><select id="game-kind"><option value="toy">Toy decimal</option><option value="java">java.util.Random</option><option value="lattice">512-bit LCG</option><option value="chacha">ChaCha20 (RFC 8439 control)</option></select><label for="game-trials">Independent trials: <span id="trial-label">100</span></label><input id="game-trials" type="range" min="20" max="200" step="20" value="100"><button id="game-run">Play the game</button><button id="game-cancel" disabled>Cancel</button><output id="game-out" aria-live="polite">No game yet.</output><details><summary>The precise claim</summary><p>Boneh–Shoup §3.5, Attack Game 3.2: the adversary chooses an index, sees the prefix, and guesses the next bit. Theorems 3.4 and 3.6 connect unpredictability and pseudorandomness. The theorem quantifies over every efficient predictor; this lab tests only one.</p></details></section>
<section id="exhibit-5" aria-labelledby="frequency"><h2 id="frequency">5 · Looks random, and predictable</h2><div id="frequency-out" class="output" aria-live="polite"></div><p>Each count has its own central 99% reference interval for 1,000 independent fair bits. The number of ones counts 1,000 bit values. The number of runs is one plus the number of changes between 999 adjacent pairs. Simple frequency and run counts can look ordinary while the published recurrence reveals future states. These checks are illustrative and are not NIST SP 800-22 tests. Java explicitly says Random is not cryptographically secure; use SecureRandom in Java and <code>crypto.getRandomValues</code> in browsers when unpredictability matters.</p><details><summary>Sources, boundaries, and related labs</summary><ul><li><a href="https://toc.cryptobook.us/">Boneh &amp; Shoup, v0.6 §§3.5–3.7.1</a></li><li><a href="https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Random.html">Java SE 21 Random specification</a></li><li><a href="https://www.rfc-editor.org/rfc/rfc8439">RFC 8439 ChaCha20</a> (96-bit nonce and 32-bit counter, unlike the book's original 64/64 layout)</li><li><a href="https://v8.dev/blog/math-random">V8's Math.random() account</a> — xorshift128+, not an LCG; it is also unsuitable for security</li><li><a href="https://github.com/systemslibrarian/crypto-lab-good-randomness">Good Randomness</a> — guessing a sound generator's seed</li><li><a href="https://github.com/systemslibrarian/crypto-lab-drbg-arena">DRBG Arena</a> — constructions and statistical checks</li><li><a href="https://github.com/systemslibrarian/crypto-lab-lattice-gentle">Lattice Gentle</a> — the 2-D nearest-plane geometry</li></ul><p>Outside scope: Mersenne Twister and V8 state recovery, BBS (Residue Gate), DRBG internals, general LLL, and statistical test batteries.</p></details></section>`;
const el=(id:string)=>document.getElementById(id)!;
let toy=Number(randomBelow(10000n)),java=new JavaRandom(randomBelow(1n<<48n)),challengeState=0n,observed:number[]=[],jworker:Worker|null=null,dworker:Worker|null=null,lworker:Worker|null=null,gworker:Worker|null=null;
const retire=(id:string)=>{el(id).textContent='Retired: inputs changed. Run again.';el(id).className=''};
function drawToy(){let s=toy;const numbers:number[]=[];for(let i=0;i<3;i++){s=toyNext(s);numbers.push(s)}el('toy-seq').textContent=`${numbers.map(n=>String(n).padStart(4,'0')).join('   →   ')}   →   ?`;}
function resetJava(){stopJava();java=new JavaRandom(randomBelow(1n<<48n));observed=[java.nextInt(),java.nextInt()];challengeState=java.state;(el('java-first') as HTMLInputElement).value=String(observed[0]);(el('java-second') as HTMLInputElement).value=String(observed[1]);retire('java-out')}
// A run that is still working belongs to the old inputs. Stop it, so that its result cannot replace the notice.
function stopJava(){if(!jworker)return;jworker.terminate();jworker=null;(el('java-cancel') as HTMLButtonElement).disabled=true;(el('java-break') as HTMLButtonElement).disabled=false}
function stopGame(){if(!gworker)return;gworker.terminate();gworker=null;(el('game-cancel') as HTMLButtonElement).disabled=true;(el('game-run') as HTMLButtonElement).disabled=false}
function makeWorker():Worker{return new Worker(new URL('./worker/jobs.ts',import.meta.url),{type:'module'})}
function job<T>(handle:(result:T)=>void, progress:(n:number)=>void, type:'java'|'lattice'|'game',payload:object,assign:(worker:Worker|null)=>void){
 const w=makeWorker();assign(w);
 w.onmessage=(event:MessageEvent<{error?:string;progress?:number;candidates?:T;result?:T}>)=>{
  if(event.data.error){progress(-1);w.terminate();assign(null);return}
  if(event.data.progress!==undefined){progress(event.data.progress);return}
  handle((type==='java'?event.data.candidates:event.data.result) as T);w.terminate();assign(null);
 };
 w.onerror=()=>{progress(-1);w.terminate();assign(null)};
 w.postMessage({type,...payload});
}
el('toy-check').addEventListener('click',()=>{let s=toy;for(let i=0;i<4;i++)s=toyNext(s);const raw=(el('toy-guess') as HTMLInputElement).value;const answer=Number(raw);if(!/^\d{1,4}$/.test(raw)||answer>9999){el('toy-out').textContent='Enter a whole number from 0 to 9999.';return}el('toy-out').className=answer===s?'alarm':'warn';el('toy-out').textContent=answer===s?`ALARM — predicted ${String(s).padStart(4,'0')} using only the public rule.`:`Your ${answer} differs. Apply (21 × the third number + 7) mod 10000.`});
el('toy-new').addEventListener('click',()=>{toy=Number(randomBelow(10000n));drawToy();retire('toy-out')});
el('java-new').addEventListener('click',resetJava);
for(const id of ['java-first','java-second'])el(id).addEventListener('input',()=>{stopJava();retire('java-out')});
el('java-cancel').addEventListener('click',()=>{stopJava();el('java-out').textContent='Cancelled: partial search; no state claimed.'});
el('java-break').addEventListener('click',()=>{
 const inputs=['java-first','java-second'].map(id=>(el(id) as HTMLInputElement).value);
 if(inputs.some(v=>!/^[-]?\d+$/.test(v)||Number(v)<-2147483648||Number(v)>2147483647)){el('java-out').textContent='Enter two signed 32-bit integers (−2147483648 to 2147483647).';return}
 const values=inputs.map(Number),same=values.every((v,i)=>v===observed[i]);
 (el('java-break') as HTMLButtonElement).disabled=true;(el('java-cancel') as HTMLButtonElement).disabled=false;
 job<{state:string;next:number[]}[]>(candidates=>{
  (el('java-break') as HTMLButtonElement).disabled=false;(el('java-cancel') as HTMLButtonElement).disabled=true;
  const independent=new JavaRandom(0n);independent.state=challengeState;
  const observedFuture=Array.from({length:10},()=>independent.nextInt());
  const valid=same?candidates.filter(c=>c.next.every((v,i)=>v===observedFuture[i])):[];
  const unique=same&&candidates.length===1&&valid.length===1;
  el('java-out').className=unique?'alarm':'warn';
  el('java-out').textContent=candidates.length===0?'No state fits both observations; they may not be consecutive.':unique?`ALARM — state recovered from two public nextInt outputs. ${candidates.length} candidate. State after output 2: 0x${BigInt(candidates[0].state).toString(16)}. Predicted next ten: ${candidates[0].next.join(', ')}. Independent continuation matched all ten.`:`${candidates.length} candidate states fit. ${same?'More output is needed to resolve them.':'External continuation unavailable for pasted outputs; no private prediction is claimed.'}`;
 },n=>{el('java-out').textContent=n<0?'Worker failed; no state claimed.':`Tested ${n.toLocaleString()} of 65,536 hidden states.`},'java',{values,bits:32},w=>{jworker=w});
});
el('double-cancel').addEventListener('click',()=>{dworker?.terminate();dworker=null;el('double-out').textContent='Cancelled; no result claimed.';(el('double-run') as HTMLButtonElement).disabled=false;(el('double-cancel') as HTMLButtonElement).disabled=true});
el('double-run').addEventListener('click',()=>{
 const sample=new JavaRandom(randomBelow(1n<<48n)),a=Number(sample.next(26)),b=Number(sample.next(27));
 (el('double-run') as HTMLButtonElement).disabled=true;(el('double-cancel') as HTMLButtonElement).disabled=false;
 const start=performance.now();
 job<{state:string;next:number[]}[]>(matches=>{(el('double-run') as HTMLButtonElement).disabled=false;(el('double-cancel') as HTMLButtonElement).disabled=true;el('double-out').textContent=`Searched 2²² possibilities in ${((performance.now()-start)/1000).toFixed(1)}s for Java's consecutive next(26), next(27) halves (${a}, ${b}) of one nextDouble. ${matches.length} candidate(s).`},n=>{el('double-out').textContent=n<0?'Search failed.':`${n.toLocaleString()} / 4,194,304 tried…`},'java',{values:[a,b],bits:26,secondBits:27},w=>{dworker=w});
});
el('lattice-run').addEventListener('click',()=>{
 const p={q:Q,w:W,a:randomBelow(Q/2n)*2n+1n,b:randomBelow(Q)},s=randomBelow(Q),obs=[output(s,p),output(advance(s,p),p)];
 const result=recoverLcg(obs[0],obs[1],p);const verified=result.candidates.length===1&&verifyLcg(result.candidates[0],obs,p);
 const future:bigint[]=[], independent:bigint[]=[];
 if(verified){let predicted=advance(result.candidates[0],p),real=advance(s,p);for(let i=0;i<5;i++){predicted=advance(predicted,p);real=advance(real,p);future.push(output(predicted,p));independent.push(output(real,p))}}
 el('lattice-sample').className=verified&&result.candidates[0]===s?'alarm':'warn';
 el('lattice-sample').textContent=verified&&result.candidates[0]===s&&future.every((v,i)=>v===independent[i])?`ALARM — unique 512-bit state recovered.\nq = 2^512, a = ${p.a}, b = ${p.b}, w = 2^251\nr₀ = ${obs[0]}\nr₁ = ${obs[1]}\nRecovered s = ${result.candidates[0]}\nPredicted r₂…r₆ = ${future.join(', ')}; independent generator agrees.`:`Refused: ${result.reason??'candidate did not reproduce both outputs'}. No prediction is shown.`;
});
el('lattice-cancel').addEventListener('click',()=>{lworker?.terminate();lworker=null;el('lattice-out').textContent='Cancelled: partial sample is not a success rate.';(el('lattice-cancel') as HTMLButtonElement).disabled=true;(el('lattice-rate') as HTMLButtonElement).disabled=false});
el('lattice-rate').addEventListener('click',()=>{(el('lattice-rate') as HTMLButtonElement).disabled=true;(el('lattice-cancel') as HTMLButtonElement).disabled=false;job<{wins:number;ambiguous:number;trials:number}>(r=>{(el('lattice-rate') as HTMLButtonElement).disabled=false;(el('lattice-cancel') as HTMLButtonElement).disabled=true;el('lattice-out').textContent=`Measured ${r.wins} exact recoveries in ${r.trials} random odd-multiplier trials (${(100*r.wins/r.trials).toFixed(1)}%); ${r.ambiguous} ambiguous. Odd means invertible modulo 2⁵¹². Lemma 3.7's ${allMultiplierGoodPercent.toFixed(4)}% lower bound ranges over all multipliers in S_q, not just this odd subset. Applied to the q/2 odd values without an additional distribution theorem, it gives only the conservative ${oddMultiplierGoodPercent.toFixed(3)}% lower bound. Neither percentage guarantees this 200-trial sample.`},n=>{el('lattice-out').textContent=n<0?'Trial failed.':`Completed ${n} / 200 trials…`},'lattice',{trials:200},w=>{lworker=w})});
el('game-trials').addEventListener('input',()=>{el('trial-label').textContent=(el('game-trials') as HTMLInputElement).value;stopGame();retire('game-out')});
el('game-kind').addEventListener('change',()=>{stopGame();retire('game-out')});
el('game-cancel').addEventListener('click',()=>{stopGame();el('game-out').textContent='Cancelled: no partial rate claimed.'});
el('game-run').addEventListener('click',()=>{
 (el('game-run') as HTMLButtonElement).disabled=true;(el('game-cancel') as HTMLButtonElement).disabled=false;
 const kind=(el('game-kind') as HTMLSelectElement).value as Kind,trials=Number((el('game-trials') as HTMLInputElement).value);
 job<GameResult>(r=>{(el('game-run') as HTMLButtonElement).disabled=false;(el('game-cancel') as HTMLButtonElement).disabled=true;el('game-out').className=r.wins/r.trials>.9?'alarm':'';el('game-out').textContent=`${kind}: ${r.wins}/${r.trials} next bits guessed (${(100*r.wins/r.trials).toFixed(1)}%). Wilson 95% interval: ${(100*r.low).toFixed(1)}–${(100*r.high).toFixed(1)}%. Measured advantage |wins/N − ½| = ${r.advantage.toFixed(3)}. Unresolved recoveries using fresh random guesses: ${r.unresolved}. ${r.low > .5 ? 'The interval lies above the 50% chance rate.' : r.high < .5 ? 'The interval lies below the 50% chance rate.' : 'The interval includes the 50% chance rate.'} This sample describes this predictor and generator.`},n=>{el('game-out').textContent=n<0?'Game failed.':`Completed ${n}/${trials} trials…`},'game',{kind,trials},w=>{gworker=w});
});
function frequency() {
  const generator = new JavaRandom(42n);
  const bits = Array.from({ length: 1000 }, () => generator.nextInt() & 1);
  const ones = bits.reduce((sum, bit) => sum + bit, 0);
  const runs = 1 + bits.slice(1).filter((bit, i) => bit !== bits[i]).length;
  const inside = inBand(ones, onesBand) && inBand(runs, runsBand);
  const output = el('frequency-out');
  output.className = inside ? 'alarm' : 'warn';
  const verdict = inside ? 'LOOKS RANDOM — AND PREDICTED' : 'At least one count is outside its reference interval.';
  output.textContent = `OpenJDK-compatible seed 42 · 1,000 nextInt low bits: ${ones} ones (reference ${onesBand.low}–${onesBand.high}), ${runs} runs (reference ${runsBand.low}–${runsBand.high}). ${verdict}`;
}
drawToy();resetJava();frequency();
mountNextChallenge(document.querySelector<HTMLElement>('#app')!);
watchExhibitStrip();
