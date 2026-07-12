import fs from "node:fs/promises";
import path from "node:path";
import { Presentation, PresentationFile } from "@oai/artifact-tool";

const ROOT = path.resolve(".");
const W = 1280, H = 720;
const C = { black: "#0C0C0B", ink: "#171714", cream: "#F0E8D7", white: "#FAF8F1", gold: "#B99754", gold2: "#D6C08A", green: "#123B32", teal: "#168B8C", muted: "#9D9688" };
const FONT = "Tahoma";
const p = Presentation.create({ slideSize: { width: W, height: H } });

async function bytes(file) { const b = await fs.readFile(file); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }
const hero = await bytes(path.join(ROOT, "assets", "hero.png"));
const motion = await bytes(path.join(ROOT, "assets", "motion.png"));

function rect(s, x,y,w,h, fill=C.ink, line="none", radius=0, name="") {
  return s.shapes.add({ geometry: radius ? "roundRect" : "rect", name, position:{left:x,top:y,width:w,height:h}, fill, line:{style:"solid",fill:line,width:line==="none"?0:1}, ...(radius?{borderRadius:"rounded-sm"}:{}) });
}
function txt(s, text, x,y,w,h, size=24, color=C.cream, bold=false, align="right", name="") {
  const q=s.shapes.add({geometry:"textbox",name,position:{left:x,top:y,width:w,height:h},fill:"none",line:{style:"solid",fill:"none",width:0}});
  q.text=text; q.text.style={fontFamily:FONT,fontSize:size,color,bold,alignment:align,verticalAlignment:"middle",wrap:true}; return q;
}
function circle(s,x,y,d,fill=C.ink,line=C.gold,name="") { return s.shapes.add({geometry:"ellipse",name,position:{left:x,top:y,width:d,height:d},fill,line:{style:"solid",fill:line,width:1.5}}); }
function line(s,x,y,w,h=2,color=C.gold) { return rect(s,x,y,w,h,color,"none"); }
function base(num,title, kicker="چارچوب نظری پژوهش") {
 const s=p.slides.add(); s.background.fill=C.black;
 txt(s,kicker,72,34,420,24,13,C.gold,true,"left"); txt(s,String(num).padStart(2,"0"),1130,32,78,26,13,C.muted,true,"right");
 txt(s,title,610,70,598,64,32,C.white,true,"right",`title-${num}`); line(s,72,144,1136,1,C.gold);
 return s;
}
function label(s,t,x,y,w=150,c=C.cream){ txt(s,t,x,y,w,34,18,c,true,"center"); }

// 1 — cinematic opening
{
 const s=p.slides.add(); s.background.fill=C.black;
 s.images.add({blob:hero,contentType:"image/png",alt:"لباس مفهومی معاصر با ساختار خوشنویسی و هندسه اسلامی",fit:"cover",position:{left:0,top:0,width:W,height:H}});
 rect(s,0,0,700,H,"#0C0C0BCC","none"); line(s,78,132,92,3,C.gold);
 txt(s,"چارچوب نظری پژوهش",76,160,550,100,48,C.white,true,"right","title-1");
 txt(s,"نقش خوشنویسی اسلامی در طراحی لباس",76,270,550,74,25,C.gold2,false,"right");
 txt(s,"خوانشی میان فرم، معنا و هویت فرهنگی",76,570,500,38,16,C.cream,false,"right");
 txt(s,"01",1130,652,76,22,12,C.gold,true,"right");
}

// 2 — conceptual constellation
{
 const s=base(2,"چارچوب نظری، شبکه‌ای از پنج دیدگاه است");
 const cx=532,cy=308,d=220; circle(s,cx,cy,d,C.green,C.gold,"central");
 txt(s,"خوشنویسی اسلامی\nدر طراحی لباس",cx+22,cy+54,d-44,100,24,C.white,true,"center");
 const nodes=[ ["هنر اسلامی",120,205],["زیبایی‌شناسی",120,430],["نشانه‌شناسی",930,185],["هویت فرهنگی",970,410],["طراحی معاصر",544,560] ];
 for(const [t,x,y] of nodes){ line(s, x<500?x+170: x>800?cx+d:x+70, y+42, Math.abs((x<500?cx:x>800?x-(cx+d):0)),2,C.gold); circle(s,x,y,150,C.ink,C.gold); txt(s,t,x+8,y+49,134,48,19,C.cream,true,"center"); }
 txt(s,"هر دیدگاه، بخشی از منطق تبدیل خط به لباس را توضیح می‌دهد.",740,610,468,36,17,C.muted,false,"right");
}

// 3 — form meaning identity
{
 const s=base(3,"زیبایی اسلامی، فرم را به معنا پیوند می‌دهد");
 const items=[ ["فرم","هندسه • تکرار • تناسب"],["معنا","خط • نظم • تعالی"],["هویت","حافظه • تعلق • تمایز"] ];
 items.forEach(([a,b],i)=>{ const x=92+i*388; circle(s,x+78,220,170,i===1?C.green:C.ink,C.gold); txt(s,a,x+100,265,126,40,28,C.white,true,"center"); txt(s,b,x,420,326,42,18,C.gold2,false,"center"); if(i<2){ line(s,x+260,304,128,2,C.gold); txt(s,"←",x+308,270,56,56,27,C.gold,false,"center"); }});
 txt(s,"زیبایی در این سنت، تزئین صرف نیست؛ نظامی برای تجربه معناست.",250,550,780,50,21,C.cream,true,"center");
}

// 4 — transformation sequence
{
 const s=base(4,"خط، از نوشتار به منطق ساخت لباس تبدیل می‌شود");
 const names=["کلمه","فرم","الگو","لباس"]; const sub=["معنا و محتوا","کشش و انحنا","تکرار و سطح","حجم و حرکت"];
 names.forEach((n,i)=>{const x=82+i*300; rect(s,x,232,218,218,i===3?C.green:C.ink,C.gold,4); txt(s,i===0?"نـ ـو ر":i===1?"◜  ◝":i===2?"⌁  ⌁  ⌁":"◢",x+28,258,162,76,i===0?30:46,C.gold2,true,"center"); txt(s,n,x+24,344,170,40,23,C.white,true,"center"); txt(s,sub[i],x+20,390,178,30,16,C.muted,false,"center"); if(i<3){txt(s,"←",x+224,304,72,42,28,C.gold,false,"center");}});
 txt(s,"اصل طراحی: ساختار خط حفظ می‌شود، نه صرفاً ظاهر آن.",670,560,538,42,19,C.cream,true,"right");
}

// 5 — aesthetics triad
{
 const s=base(5,"سه اصل، کیفیت بصری خط را شکل می‌دهد");
 const data=[ ["۰۱","تناسب","تعادل اندازه‌ها و نسبت اجزا"],["۰۲","ریتم و حرکت","توالی، کشش و مکث بصری"],["۰۳","فضای مثبت و منفی","تنفس میان خط و زمینه"] ];
 data.forEach(([n,a,b],i)=>{const x=72+i*388; rect(s,x,200,356,330,i===1?C.green:C.ink,C.gold,4); txt(s,n,x+24,220,64,34,14,C.gold,true,"left"); if(i===0){circle(s,x+132,270,92,"none",C.gold2); circle(s,x+166,303,42,C.gold2,C.gold2);} if(i===1){line(s,x+84,322,188,3,C.gold2); circle(s,x+84,296,54,C.gold2,C.gold2); circle(s,x+222,296,54,C.ink,C.gold2);} if(i===2){circle(s,x+112,278,110,C.gold2,C.gold2);circle(s,x+151,317,38,C.ink,C.ink);} txt(s,a,x+28,410,300,40,23,C.white,true,"center"); txt(s,b,x+30,458,296,42,16,C.muted,false,"center");});
}

// 6 — full bleed motion
{
 const s=p.slides.add(); s.background.fill=C.black; s.images.add({blob:motion,contentType:"image/png",alt:"حرکت لباس معاصر و جریان خطوط خوشنویسی روی پارچه",fit:"cover",position:{left:0,top:0,width:W,height:H}});
 rect(s,770,0,510,H,"#0C0C0BD9","none"); txt(s,"خط، همراه بدن و پارچه حرکت می‌کند",820,100,388,100,35,C.white,true,"right"); line(s,840,236,368,2,C.gold);
 ["حرکت","ریتم","جریان"].forEach((t,i)=>{txt(s,t,890,285+i*70,250,44,22,i===1?C.teal:C.gold2,true,"right");});
 txt(s,"Motion  •  Rhythm  •  Flow",838,548,370,28,15,C.cream,true,"right"); txt(s,"06",1130,650,78,22,12,C.gold,true,"right");
}

// 7 — semiotics
{
 const s=base(7,"لباس، نشانه را به تجربه مخاطب تبدیل می‌کند");
 const y=244; const xs=[106,452,798]; const top=["نشانه","معنا","مخاطب"]; const bot=["خوشنویسی روی لباس","رمزگشایی فرهنگی","دریافت و بازتفسیر"];
 top.forEach((t,i)=>{circle(s,xs[i],y,190,i===1?C.green:C.ink,C.gold);txt(s,t,xs[i]+25,y+55,140,42,25,C.white,true,"center");txt(s,bot[i],xs[i]+10,y+105,170,38,15,C.gold2,false,"center");if(i<2){line(s,xs[i]+190,y+95,156,2,C.gold);txt(s,"←",xs[i]+236,y+66,70,48,27,C.gold,false,"center");}});
 ["هویت ایرانی","معنویت اسلامی","تاریخ فرهنگی"].forEach((t,i)=>label(s,t,302+i*228,530,190,i===1?C.teal:C.cream));
}

// 8 — comparison
{
 const s=base(8,"طراح لباس، واسطه میان جهان و حافظه فرهنگی است");
 rect(s,72,190,450,360,C.ink,C.muted,4); rect(s,758,190,450,360,C.green,C.gold,4);
 txt(s,"مد جهانی",112,220,370,48,27,C.white,true,"right"); txt(s,"همسان‌شدن زبان بصری\nکاهش نشانه‌های بومی\nسرعت چرخه‌های مصرف",112,292,370,150,19,C.muted,false,"right");
 txt(s,"هویت فرهنگی",798,220,370,48,27,C.white,true,"right"); txt(s,"بازخوانی خوشنویسی\nتداوم حافظه جمعی\nتمایز در طراحی معاصر",798,292,370,150,19,C.gold2,false,"right");
 circle(s,548,280,184,C.black,C.gold); txt(s,"طراح\nبه‌مثابه واسطه",570,327,140,70,21,C.white,true,"center");
}

// 9 — roadmap
{
 const s=base(9,"نوآوری، از بازخوانی آگاهانه میراث آغاز می‌شود");
 line(s,150,360,980,4,C.gold);
 const data=[ ["میراث گذشته","شناخت قواعد خط",150],["بازخوانی خلاقانه","انتخاب، حذف، ترکیب",545],["طراحی معاصر","فرم تازه و کاربرد امروز",940] ];
 data.forEach(([a,b,x],i)=>{circle(s,x,315,92,i===1?C.teal:C.green,C.gold);txt(s,String(i+1).padStart(2,"0"),x+22,338,48,30,17,C.white,true,"center");txt(s,a,x-65,210,220,42,23,C.white,true,"center");txt(s,b,x-70,430,232,38,16,C.gold2,false,"center");});
 txt(s,"تداوم سنت، در تکرار گذشته نیست؛ در تولید امکان تازه است.",320,560,640,46,20,C.cream,true,"center");
}

// 10 — methods
{
 const s=base(10,"چهار راهبرد برای حضور خط در لباس");
 const data=[ ["حروف ← الگو","تکرار، برش و شبکه"],["ساختار خط ← فرم","انحنا، امتداد و حجم"],["سنت + فناوری","چاپ دستی و ساخت دیجیتال"],["پارچه هویت‌مند","سطح، بافت و روایت"] ];
 data.forEach(([a,b],i)=>{const x=72+(i%2)*568,y=194+Math.floor(i/2)*210; rect(s,x,y,520,170,i===2?C.green:C.ink,C.gold,4); txt(s,"۰"+(i+1),x+28,y+24,60,32,14,C.gold,true,"left"); txt(s,a,x+104,y+26,372,42,22,C.white,true,"right"); txt(s,b,x+104,y+82,372,34,17,C.muted,false,"right"); line(s,x+104,y+135,260,2,i===2?C.teal:C.gold2);});
}

// 11 — synthesis
{
 const s=base(11,"خوشنویسی، هم‌زمان فرم، معنا و هویت می‌سازد");
 circle(s,483,215,314,C.green,C.gold,"synthesis"); txt(s,"خوشنویسی\nاسلامی",548,303,184,92,30,C.white,true,"center");
 const out=[ ["زیبایی‌شناسی",90,270],["معنا",894,235],["هویت فرهنگی",895,410] ];
 out.forEach(([t,x,y],i)=>{line(s,x<400?x+230:797,y+58,x<400?163:97,2,C.gold);rect(s,x,y,230,116,i===1?C.ink:C.black,C.gold,4);txt(s,t,x+18,y+36,194,44,21,i===1?C.teal:C.gold2,true,"center");});
 txt(s,"نتیجه: لباس به رسانه‌ای برای تجربه‌پذیر کردن میراث تبدیل می‌شود.",236,590,808,42,20,C.cream,true,"center");
}

await fs.mkdir(path.join(ROOT,"preview"),{recursive:true}); await fs.mkdir(path.join(ROOT,"layout"),{recursive:true});
for (const [i,s] of p.slides.items.entries()) {
 const n=String(i+1).padStart(2,"0");
 const img=await p.export({slide:s,format:"png",scale:1}); await fs.writeFile(path.join(ROOT,"preview",`slide-${n}.png`),new Uint8Array(await img.arrayBuffer()));
 const layout=await s.export({format:"layout"}); await fs.writeFile(path.join(ROOT,"layout",`slide-${n}.json`),await layout.text());
}
const montage=await p.export({format:"png",montage:true,scale:0.5}); await fs.writeFile(path.join(ROOT,"preview","montage.png"),new Uint8Array(await montage.arrayBuffer()));
const out=await PresentationFile.exportPptx(p); await out.save(path.resolve("..","outputs","charcheb-nazari-khoshnevisi-dar-lebas.pptx"));
