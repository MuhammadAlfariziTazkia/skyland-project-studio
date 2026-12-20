// Eksperimen mandiri. Seluruh nilai uang dalam ribuan rupiah, kecuali tampilan.
import assert from 'node:assert/strict';

const median = values => {
  const a = values.toSorted((x,y) => x-y);
  return (a[Math.floor((a.length-1)/2)] + a[Math.floor(a.length/2)]) / 2;
};
const rupiah = k => 'Rp' + (k*1000).toLocaleString('id-ID');
const pct = x => (x*100).toFixed(1)+'%';
const target = 0.9;
const cost = 35; // skenario, belum diukur
const reserve = 0.2;
const ceil = (x, step) => Math.ceil(x / step) * step;

// Proksi jam dengan komponen siap pakai, termasuk QA dan satu revisi ringan.
// Pilih satu fondasi. Tiap tambahan hanya menghitung pekerjaan inkremental.
const work = {
  web:7, sales:1, design:3, editorial:4, cms:8, collection:4, media:2,
  catalog:3, request:13, member:5, capacity:7, email:2, gateway:12,
  cart:20, appStyle:6, digitalOrder:10, delivery:4,
  ledger:22, invoiceExport:7, rolesPdfBackup:9
};
function hours(keys) {
  const unique = new Set(keys);
  assert.ok([...unique].every(k => Object.hasOwn(work,k)));
  return [...unique].reduce((sum,k) => sum + work[k],0);
}
// Nomor mengikuti tabel sumber di catatan. Brief disederhanakan secara manual.
// Harga pasar dipisah dari fungsi penawaran.
const data = [
  ['A',300,['web']], ['B',400,['web','sales']],
  ['C',500,['web','editorial']], ['D',750,['web','cms']],
  ['E',900,['web','cms','collection']], ['F',1400,['ledger','invoiceExport']],
  ['G',1500,['ledger','rolesPdfBackup']],
  ['H',2500,['web','catalog','cart','gateway','appStyle']],
  ['I',350,['web']], ['J',1000,['ledger']], ['K',560,['web','sales']],
  ['L',250,['web','design']], ['M',1200,['web','cms','media']],
  ['N',500,['gateway']], ['O',800,['web','digitalOrder','gateway','member','delivery']]
];
const rate = rows => median(rows.map(([,p,keys])=>p/hours(keys)));
const model = (h,reference,unitCost=cost) => ceil(h*Math.max(target*reference,unitCost*(1+reserve)),10);
const reference = rate(data);
function evaluate(rows,prices) {
  const ratios = rows.map(([,p],i)=>prices[i]/p);
  const errors = ratios.map(x=>Math.abs(x/target-1));
  console.table(rows.map(([id,p,keys],i)=>({id, h:hours(keys), market:p, goal:Math.round(p*target), quote:prices[i], delta:pct(ratios[i]/target-1)})));
  console.log({n:rows.length,within15:errors.filter(x=>x<=0.15).length,lower:ratios.filter(x=>x<1).length,
    medianAbsError:pct(median(errors)),medianVsMarket:pct(median(ratios)-1),meanVsMarket:pct(ratios.reduce((a,b)=>a+b,0)/rows.length-1)});
}
console.log('V0 dan V1, 13 studi awal, lalu 11 kasus yang tercakup');
const initial = [...data.slice(0,8),['umrah',3360],['logistik',5750],['WA',500],['member',1400],['slot',1500]];
const layouts = [[1],[1],[3],[1,1],[4,1],[5,1],[5,1],[4,1,0,1],[5,1,1],[5,1,0,1],[1,0,1],[3,1,1],[3,1,1]];
const v0 = layouts.map(([pages,admin=0,booking=0,pay=0])=>350+100*(pages-1)+350*admin+500*booking+500*pay);
const v1 = h => ceil(45*h,25);
function score(name,rows,prices){
  const e=rows.flatMap(([,p],i)=>prices[i]==null?[]:[Math.abs(prices[i]/(target*p)-1)]);
  console.log(name, e.filter(x=>x<=.15).length+'/'+e.length, pct(median(e)));
}
const covered = v0.map((p,i)=>[8,9].includes(i)?null:p);
score('V0',initial,v0);
score('V0 tercakup',initial,covered);
score('V1',initial,[7,7,11,15,19,29,31,48,null,null,10,28,30].map(h=>h==null?null:v1(h)));
score('V1 tambahan', [350,1000,890,1000,1500,4500].map(p=>['',p]),[10,28,10,32,22,42].map(v1));
score('V2 tambahan', data.slice(10),data.slice(10).map(([,p,k])=>v1(hours(k))));
console.log('V3, tarif simulasi per jam sebelum faktor posisi',reference);
evaluate(data,data.map(([,p,keys],i)=>model(hours(keys),rate(data.filter((_,j)=>j!==i)))));
console.log('V3, seluruh data kalibrasi');
evaluate(data,data.map(([,p,keys])=>model(hours(keys),reference)));

// Percabangan deterministik setelah ekstraksi maksud. Tidak memanggil model bahasa.
// null menandai informasi yang belum ada. Harga pada kartu saran belum disetujui.
function travel({mode, pay, external=false, member=false, accepted=false}) {
  if (external) return {status:'di luar paket',alternative:'Gunakan kuota sendiri tanpa sinkronisasi'};
  if (!mode) return {status:'tanya',ask:'Setelah memilih paket, pelanggan perlu bisa apa?'};
  if (!['wa','request','auto'].includes(mode)) return {status:'klarifikasi'};
  if (mode==='auto' && pay==null) return {status:'tanya',ask:'Kapan pelanggan membayar?'};
  if (mode!=='auto' && pay) return {status:'klarifikasi'};
  if (mode==='wa' && member) return {status:'klarifikasi'};
  const keys=['web','catalog'];
  if (mode!=='wa') keys.push('request');
  if (mode==='auto') keys.push('capacity');
  if (member) keys.push('member');
  if (pay) keys.push('gateway');
  return {status:accepted?'tetap':'saran',keys,price:model(hours(keys),reference)};
}
assert.equal(travel({}).status,'tanya');
assert.equal(travel({mode:'auto'}).status,'tanya');
assert.equal(travel({mode:'wa',pay:true}).status,'klarifikasi');
assert.equal(travel({mode:'auto',external:true,accepted:true}).price,undefined);
assert.equal(hours(['web','catalog','catalog']),10);
assert.equal(travel({mode:'wa'}).status,'saran');
const journeys=[{mode:'wa'},{mode:'request'},{mode:'auto',pay:false},{mode:'auto',pay:true}];
const prices=journeys.map(state=>travel({...state,accepted:true}).price);
assert.deepEqual(prices,[440,1000,1310,1830]);
for(const [i,state] of journeys.entries()){
  const result=travel({...state,accepted:true});
  assert.equal(result.status,'tetap');
  assert.equal(travel(state).price,result.price);
  assert.ok(result.price >= hours(result.keys)*cost*(1+reserve));
  console.log(state,hours(result.keys),rupiah(prices[i]));
}
console.log('Uji biaya per jam untuk 30 jam', [35,45,60].map(c=>rupiah(model(30,reference,c))));

// Harga uji berikut disembunyikan saat memilih pekerjaan dan menghitung estimasi.
// P mirip L dengan teknologi berbeda. T–V hanya untuk mengukur risiko jika memaksa harga.
const next = [['P',250,10],['Q',400,12],['R',125,7]];
const assembly = 4, otherScreen = 2;
const stress = [['S',850,assembly+2*otherScreen],['T',2000,assembly+2*otherScreen],
  ['U',750,12],['V',1500,assembly+12+2+4]];
for (const [label,rows] of [['V3 uji lanjut',next],['V4 uji batas',stress]]) {
  const prices = rows.map(([,p,h])=>model(h,reference));
  score(label,rows,prices);
  console.table(rows.map(([id,p,h],i)=>({id,h,market:p,goal:p*target,quote:prices[i]})));
}
// Harga kerja standar. Batas atas jam sebelum harga tidak memenuhi biaya + cadangan.
for(const [label,h] of Object.entries({siap:4,profil:7,promosi:8,wa:10,permintaan:23,kuota:30,dp:42})){
  const p=model(h,reference);
  console.log(label,rupiah(p),'batas jam', (p/(cost*(1+reserve))).toFixed(2));
}

// V5 memeriksa kelayakan tiap paket sebelum dimasukkan ke katalog.
// Pembanding tunggal atau iklan hanya menghasilkan hipotesis pilot.
function pilot(h, comparables, internalCost=cost){
  const midpoint=median(comparables);
  const candidate=ceil(target*midpoint,10);
  const minimum=ceil(h*internalCost*(1+reserve),10);
  return {candidate,minimum,feasible:minimum<=candidate};
}
const pilotCases = {
  profil:pilot(7,[300,350,400]),
  wa:pilot(10,[500]),
  manual:pilot(23,[1000,1400]),
  auto:pilot(30,[1000,1500]),
  autoOptimized:pilot(26,[1000,1500])
};
console.table(pilotCases);
assert.equal(pilotCases.auto.feasible,false);
assert.equal(pilotCases.autoOptimized.feasible,true);
assert.equal(pilotCases.wa.candidate,450);
assert.equal(pilot(10,[500],45).feasible,false);
