const fs=require("fs"),path=require("path"),esbuild=require("esbuild");
process.chdir(__dirname)
const read=file=>fs.readFileSync(file,"utf8"),write=(file,content)=>fs.writeFileSync(file,content);
const items=[
 ["Play Menu","play-menu-small.webp","play-menu.webp","Casual, team and ranked match choices against a village backdrop"],
 ["Unit Archive","unit-archive-small.webp","unit-archive.webp","Gold-trimmed character inventory with search and equip controls"],
 ["Speed Upgrade","showcase 1 (1).jpeg",null,"Rocket-themed speed upgrade with level and cost"],
 ["Battle Pass","showcase 2 (1).jpeg",null,"Reward track with a coin reward ready to claim"]
];
const {terms,review,discord}=require('./content.json');
const font='node_modules/@fontsource-variable/space-grotesk/';
const licenses=['node_modules/three/LICENSE',font+'LICENSE'].map(read).join('\n\n');
const bundle=esbuild.buildSync({absWorkingDir:__dirname,entryPoints:['start.js'],bundle:true,minify:true,target:'es2020',write:false,format:'iife'}).outputFiles[0].text;
const marks='<span>'+('CreatorMew <svg><use href="#star"/></svg>').repeat(12)+'</span>';
const cat='<button class="pet cat" aria-label="Pet the cat"><svg viewBox="0 0 61 50" aria-hidden="true"><path fill="currentColor" d="M4 0 21 10H40L57 0 54 19 61 32 45 46H16L0 32 7 19Z"/><g class="gaze"><path class="blink" fill="#0a0b0d" d="M9 22 26 27 24 33 15 32ZM52 22 35 27 37 33 46 32Z"/></g><path fill="#0a0b0d" d="M27 35H34L30.5 39Z"/></svg></button>';
const speaker='<button class="sound" aria-label="Sound effects" aria-pressed="false" title="Turn on sound"><svg viewBox="0 0 24 24"><use href="#speaker"/><g stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"><path class="mute" d="m17 10 5 5m-5 0 5-5"/><path class="waves" d="M16 9q3 3 0 6M19 6q6 6 0 12"/></g></svg></button>';
const html=read('page.html').replaceAll("CAT_BUTTON",cat).replaceAll("SOUND_BUTTON",speaker).replace('translate(29 27)','translate(44 29)').replace('THUMB_LIST',items.map(([title,small,big,alt],i)=>'<button title="'+title+'" aria-label="Show '+title+'" aria-pressed="'+(i===0)+'" data-large="'+(big||small)+'"><img alt="'+alt+'" src="'+small+'"></button>').join('\n')).replaceAll("DISCORD_URL",discord).replace("TERMS",terms).replace('REVIEW',review).replaceAll('BELT_MARKS',marks.repeat(2)).replace('INTRO_JS',()=>read('intro.js'));
const css=read('motion.css')+'\n'+read('extras.css');

fs.copyFileSync(font+'files/space-grotesk-latin-wght-normal.woff2','../space.woff2');
write('../index.html',html);
write('../motion.js','/*! Three.js and Space Grotesk licenses in motion-licenses.txt */\n'+bundle)
write('../motion.css',css);
const wasm='rust/target/wasm32-unknown-unknown/release/mew.wasm';
if(fs.existsSync(wasm))fs.copyFileSync(wasm,'../mew.wasm');
write('../motion-licenses.txt',licenses);
let standalone=html.replace('<link rel="stylesheet" href="motion.css">',()=>'<style>'+css+'</style>').replace('<script src="motion.js"></script>',()=>'<script>/*!'+licenses+'*/\n'+bundle.replaceAll('</script>','<\\/script>')+'</script>');
const data=(file,type)=>'data:'+type+';base64,'+fs.readFileSync(file).toString('base64');
for(const [,sm,big] of [...items,['sound','mew-fx.mp3'],['art','mode-art.webp']])for(const f of [sm,big].filter(Boolean)){
 const ext=path.extname(f).slice(1);

 standalone=standalone.replaceAll(f,data('../'+f,ext==='mp3'?'audio/mpeg':'image/'+ext));
}
standalone=standalone.replace("space.woff2",data('../space.woff2','font/woff2'));
standalone=standalone.replace('<link rel="preload" href="mew.wasm" as="fetch" crossorigin>','').replace("fetch('mew.wasm')","fetch('"+data('../mew.wasm','application/wasm')+"')");
write('CreatorMew-Rust.html',standalone);
