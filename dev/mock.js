const http = require('http'), url = require('url');
const pal = ['#e64980','#7950f2','#1c7ed6','#0ca678','#f59f00','#e8590c','#495057','#ae3ec9','#2f9e44','#1098ad'];
const genres = ['Electronic','Ambient','Techno','Jazz','Rock','Έντεχνο','IDM','House'];
const artists = [], albums = [], songs = [];
const names = ['Aphex Twin','Boards of Canada','Μάνος Χατζιδάκις','Autechre','Burial','Four Tet','Jon Hopkins','Bonobo','Floating Points','Moderat','Caribou','Kiasmos','Tycho','Nils Frahm','Rival Consoles','Σωκράτης Μάλαμας'];
names.forEach((n,i)=>artists.push({id:'ar'+i,name:n,coverArt:'ar-ar'+i,albumCount:0,starred:i%5==0?'2024':undefined}));
for(let i=0;i<300;i++)artists.push({id:'ax'+i,name:'Test Artist '+String(i).padStart(3,'0'),coverArt:'ar-ax'+i,albumCount:i%7});
const artistLog=[];
let sid=0;
for(let i=0;i<90;i++){const ar=artists[i%artists.length];ar.albumCount++;
 const al={id:'al'+i,name:['Selected Ambient Works','Music Has the Right','Untrue','Immunity','Sleep','Τα Παράθυρα','Promises','Migration','Spaces','Dive','Our Love','Awake','Hidden Paths','Late Night Tales and Other Very Long Album Names From The Archive'][i%14]+(i>=14?' Vol. '+(1+Math.floor(i/14)):''),artist:ar.name,artistId:ar.id,coverArt:'al-al'+i,year:1990+(i*7)%34,genre:genres[i%genres.length],songCount:0,duration:0,created:'2024-01-0'+(1+i%9),starred:i%7==0?'2024':undefined};
 if(i===5){al.relYear=al.year;al.origYear=al.year-17;al.year=al.origYear;al.originalReleaseDate={year:al.origYear};} // a remaster: Subsonic year = original year (like Navidrome), tracks keep the release year
 const n=8+(i%7);
 for(let t=1;t<=n;t++){const s={id:'s'+(sid++),title:['Xtal','Roygbiv','Archangel','Open Eye Signal','Says','Το Πέλαγο','Kong','Singularity','Avril 14th','Windowlicker','Olson','Teardrop','Night Owl','Glue'][(t+i)%14]+(t>10?' (Reprise)':''),artist:ar.name,artistId:ar.id,album:al.name,albumId:al.id,coverArt:'mf-s'+sid+'_19a3f',track:t,discNumber:(i%11==0&&t>n/2)?2:1,year:i==3?al.year+(t%3):(al.relYear||al.year),genre:al.genre,duration:120+((t*37+i*13)%300),suffix:['flac','mp3','opus','m4a','ogg'][t%5],bitRate:[980,320,160,256,192][t%5],samplingRate:44100,starred:(sid%23==0)?'2024':undefined};
  // Nils Frahm (ar13) is credited as composer on the first two tracks of al3 and al20 (other artists' albums)
  if((i===3||i===20)&&t<=2)s.composers=['ar13'];
  songs.push(s);al.songCount++;al.duration+=s.duration;}
 albums.push(al);}
const playlists=[{id:'pl1',name:'Late night',owner:'ted',comment:'For the small hours',public:true,changed:'2026-11-28T21:04:00Z',songCount:30,duration:6000,coverArt:'pl-pl1',ids:songs.slice(5,35)},{id:'pl2',name:'Ελληνικά',owner:'ted',songCount:12,duration:3000,coverArt:'pl-pl2',ids:songs.slice(100,112)},{id:'pl3',name:'Focus',owner:'ted',songCount:20,duration:4000,coverArt:'pl-pl3',ids:songs.slice(200,220)}];
for(let i=4;i<=16;i++)playlists.push({id:'pl'+i,name:'Mix '+i,owner:'ted',songCount:10,duration:2000,coverArt:'pl-pl'+i,ids:songs.slice(i*10,i*10+10)});
function wav(){const sr=8000,secs=2,n=sr*secs,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.sin(i/sr*2*Math.PI*220)*2000),44+i*2);return b}
const moods=['Calm','Dark','Happy','Dreamy'];
songs.forEach((x,i)=>{x.userRating=i%7===0?(i%5)+1:undefined;x.mood=moods[i%4];x.path=x.artist+'/'+x.album+'/'+String(x.track).padStart(2,'0')+'.'+x.suffix;x.playCount=i%3===0?0:(i%17)});
// artist page groups: ar4 (Burial) is also album artist of al3 (compilation flag), al6 (Album; Compilation), al11, al18 (Album; Live), al25 (EP); guest on al20 (Appears on)
albums.forEach(a=>{if(['al3','al6','al11','al18','al25'].includes(a.id))a.aa=['ar4'];if(a.id==='al20')a.guests=['ar4'];a.types={al4:['Album','Live'],al3:['Album'],al6:['Album','Compilation'],al18:['Album','Live'],al25:['EP']}[a.id]});
albums.forEach((a,i)=>{a.libraryId=i%3===0?'2':'1';songs.filter(x=>x.albumId===a.id).forEach(x=>x.libraryId=a.libraryId);a.userRating=i%6===0?(i%5)+1:undefined;a.compilation=i%10===0;a.playCount=i%4===0?0:i;a.mood=moods[i%4]});
artists.forEach((a,i)=>{a.userRating=i%3===0?4:undefined});
// OpenSubsonic artists lists; tracks of al20 have guest ar4 as a second track artist
songs.forEach(x=>{const g=(albums.find(a=>a.id===x.albumId)||{}).guests||[];x.artists=[{id:x.artistId,name:x.artist}].concat(g.map(id=>({id,name:(artists.find(a=>a.id===id)||{}).name})))});
// tracks with guests carry them in the ARTIST text too ("Main & Guest"), as tagged with ARTISTS + ARTIST
songs.forEach(x=>{if(x.artists.length>1)x.artist=x.artists.map(a=>a.name).join(' & ')});
albums.forEach(a=>{a.artists=[{id:a.artistId,name:a.artist}].concat((a.aa||[]).map(id=>({id,name:(artists.find(r=>r.id===id)||{}).name})))});
playlists.forEach((p,i)=>{p.starred=i%2===0});
const gid=g=>'g'+genres.indexOf(g), tid=m=>'t'+moods.indexOf(m);
const inLib=(x,v)=>{if(!v||!x.libraryId)return true;const L=[].concat(v).map(String);return L.includes(x.libraryId)};
function natFilter(l,q,kind){
 return l.filter(x=>{
  if(!inLib(x,q.library_id))return false;
  if(q.starred==='true'&&!x.starred)return false;
  if(q.recently_played==='true'&&!(x.playCount>0))return false;
  if(q.has_rating==='true'&&!x.userRating)return false; if(q.has_rating==='false'&&x.userRating)return false;
  if(q.played==='true'&&!x.playCount)return false; if(q.played==='false'&&x.playCount)return false;
  if(q.compilation==='true'&&!x.compilation)return false; if(q.compilation==='false'&&x.compilation)return false;
  if(q.year&&String(x.year)!==q.year)return false;
  if(q.genre_id&&gid(x.genre)!==q.genre_id)return false;
  const aids=[].concat(q.artists_id||q.artist_id||[]); if(aids.length&&!aids.some(aid=>x.artistId===aid||(x.aa||[]).includes(aid)||(x.guests||[]).includes(aid)))return false;
  if(q.album_id&&![].concat(q.album_id).includes(x.albumId))return false;
  if(q.role_composer_id){const c=[].concat(q.role_composer_id);if(!songs.some(s=>s.albumId===x.id&&(s.composers||[]).some(id=>c.includes(id))))return false;}
  if(q.mood&&tid(x.mood)!==q.mood)return false;
  if(q.path&&!(x.path||'').startsWith(q.path))return false;
  const t=(q.title||q.name||'').toLowerCase(); if(t&&!(x.title||x.name).toLowerCase().includes(t))return false;
  return true;})}
const W=wav();
function ok(res,body){res.writeHead(200,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'});res.end(JSON.stringify({'subsonic-response':Object.assign({status:'ok',version:'1.16.1',type:'navidrome',serverVersion:process.env.NDVER||'0.65.0 (mock)',openSubsonic:true},body)}))}
const sAlbum=a=>Object.assign({},a);
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,x-nd-authorization,icy-metadata','Access-Control-Expose-Headers':'x-total-count,x-nd-authorization'};
const NATIVE=process.env.NATIVE!=='0';
function nd(res,data,total){res.writeHead(200,Object.assign({'Content-Type':'application/json','x-total-count':String(total),'x-nd-authorization':'Bearer tok2'},CORS));res.end(JSON.stringify(data))}
http.createServer((req,res)=>{const u=url.parse(req.url,true),q=u.query,ep=u.pathname.replace('/rest/','').replace('.view','');
 if(req.method==='OPTIONS'){res.writeHead(204,CORS);return res.end()}
 if(u.pathname==='/auth/login'){if(!NATIVE){res.writeHead(404,CORS);return res.end()}res.writeHead(200,Object.assign({'Content-Type':'application/json'},CORS));return res.end(JSON.stringify({token:'tok1',username:'ted'}))}
 if(u.pathname.startsWith('/api/')){
  if(!/Bearer tok/.test(req.headers['x-nd-authorization']||'')){res.writeHead(401,CORS);return res.end()}
  const r=u.pathname.slice(5),st=+q._start||0,en=+q._end||10;
  if(r==='song'){let l=natFilter(songs,q);const k=q._sort;if(k)l.sort((a,b)=>{const f=k==='createdAt'?(o=>+o.id.slice(1)):k==='rating'?(o=>o.userRating||0):k==='play_count'?(o=>o.playCount||0):k==='starred_at'?(o=>o.starred?1:0):(o=>o[k]);const x=f(a),y=f(b);return (x>y?1:x<y?-1:0)*(q._order==='DESC'?-1:1)});return nd(res,l.slice(st,en).map(s=>({id:s.id,title:s.title,artist:s.artist,artistId:s.artistId,album:s.album,albumId:s.albumId,albumArtistId:(albums.find(a=>a.id===s.albumId)||{}).artistId,participants:Object.assign({artist:s.artists},s.composers?{composer:s.composers.map(id=>({id,name:(artists.find(a=>a.id===id)||{}).name}))}:{}),duration:s.duration+.4,trackNumber:s.track,discNumber:s.discNumber,year:s.year,genre:s.genre,starred:!!s.starred,suffix:s.suffix,bitRate:s.bitRate,sampleRate:44100,rating:s.userRating,playCount:s.playCount})),l.length)}
  if(r==='album'){let l=natFilter(albums,q);const k=q._sort,key={name:a=>a.name,artist:a=>a.artist,max_year:a=>a.year,recently_added:a=>+a.id.slice(2),rating:a=>a.userRating||0,starred_at:a=>a.starred?1:0,play_count:a=>a.songCount,play_date:a=>a.duration}[k];
   if(k==='random')l.sort(()=>Math.random()-.5);else if(key)l.sort((a,b)=>{const x=key(a),y=key(b);return (x>y?1:x<y?-1:0)*(q._order==='DESC'?-1:1)});else if(k){res.writeHead(400,CORS);return res.end()}
   return nd(res,l.slice(st,en).map(a=>({id:a.id,name:a.name,albumArtist:a.artist,albumArtistId:a.artistId,maxYear:a.relYear||a.year,maxOriginalYear:a.origYear||0,compilation:a.id==='al3'||a.id==='al6',tags:a.types?{releasetype:a.types}:undefined,participants:{albumartist:a.artists},songCount:a.songCount,duration:a.duration,genre:a.genre,starred:!!a.starred,rating:a.userRating})),l.length)}
  if(r==='playlist')return nd(res,playlists.map(p=>({id:p.id,name:p.name,starred:p.starred,rules:p.id==='pl3'?{all:[{is:{loved:true}}]}:null})),playlists.length);
  if(r==='genre'){const g=genres.filter(g=>albums.some(a=>a.genre===g&&inLib(a,q.library_id)));return nd(res,g.map(g=>({id:gid(g),name:g})),g.length)}
  if(r==='tag'){const cnt=g=>({albumCount:albums.filter(a=>a.genre===g&&inLib(a,q.library_id)).length,songCount:songs.filter(s=>s.genre===g&&inLib(s,q.library_id)).length});
   let t=genres.map(g=>Object.assign({id:gid(g),tagName:'genre',tagValue:g},cnt(g))).filter(x=>x.albumCount).concat(moods.map(m=>({id:tid(m),tagName:'mood',tagValue:m}))).concat([['recordlabel','Warp'],['recordlabel','Hyperdub'],['releasetype','ep'],['releasecountry','GB'],['my_custom_tag','x']].map(([n,v],i)=>({id:'tx'+i,tagName:n,tagValue:v})));
   if(q.tag_name)t=t.filter(x=>x.tagName.startsWith(q.tag_name));return nd(res,t,t.length)}
  if(r==='artist'){artistLog.push(req.url);const n=(q.name||'').toLowerCase();const roleOk=a=>!q.role||q.role==='artist'||(q.role==='albumartist'?a.albumCount>0:q.role==='composer'?songs.some(s=>(s.composers||[]).includes(a.id)):false);let l=artists.filter(a=>roleOk(a)&&(!n||a.name.toLowerCase().includes(n))&&(q.starred!=='true'||a.starred)&&(q.has_rating!=='true'||a.userRating)&&(q.has_rating!=='false'||!a.userRating));
   const k=q._sort;if(k==='random')l.sort(()=>Math.random()-.5);else if(k==='album_count')l.sort((a,b)=>((a.albumCount-b.albumCount)||a.name.localeCompare(b.name))*(q._order==='DESC'?-1:1));else if(k==='starred_at'){}else if(k==='rated_at')l.sort((a,b)=>((a.userRating||0)-(b.userRating||0))*(q._order==='DESC'?-1:1));else if(k==='song_count')l.sort((a,b)=>(a.albumCount-b.albumCount)*(q._order==='DESC'?-1:1));else if(k==='name')l.sort((a,b)=>a.name.localeCompare(b.name)*(q._order==='DESC'?-1:1));else if(k){res.writeHead(400,CORS);return res.end()}
   return nd(res,l.slice(st,en).map(a=>({id:a.id,name:a.name,albumCount:a.albumCount,starred:!!a.starred,rating:a.userRating})),l.length)}
  if(r==='_artistlog')return nd(res,artistLog,artistLog.length);
  return nd(res,[],0)}
 if(ep==='getCoverArt'){let k=q.id||'x';if(k.startsWith('mf-')){const so=songs.find(x=>x.coverArt===k);if(so)k=albums.find(a=>a.id===so.albumId).coverArt;}let h=0;for(const c of k)h=(h*31+c.charCodeAt(0))|0;const c1=pal[Math.abs(h)%pal.length],c2=pal[Math.abs(h>>3)%pal.length];
  res.writeHead(200,{'Content-Type':'image/svg+xml','Access-Control-Allow-Origin':'*'});
  // like Navidrome: artists with no image get the fixed 300x300 light placeholder, never resized; real art follows ?size
  if(/^ar-(ax|ar\d*[147]$)/.test(k))return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#dcdcdc"/><path d="M150 60l26 60 64 6-48 42 14 64-56-34-56 34 14-64-48-42 64-6z" fill="#fff"/></svg>');
  const SZ=+q.size||300;
  return res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="${SZ}" height="${SZ}" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="${100+Math.abs(h)%120}" cy="${90+Math.abs(h>>5)%120}" r="${40+Math.abs(h>>7)%60}" fill="rgba(255,255,255,.25)"/></svg>`)}
 // radio1 sends ICY now-playing metadata when asked (Icy-MetaData: 1), like an Icecast station with CORS; radio2 sends none
 if(ep==='stream'&&q.id==='radio1'&&req.headers['icy-metadata']==='1'){const MI=4000,t=Buffer.from("StreamTitle='"+(process.env.ICY||'Boards of Canada - Roygbiv')+"';StreamUrl='';"),L=Math.ceil(t.length/16),md=Buffer.alloc(1+L*16);md[0]=L;t.copy(md,1);
  res.writeHead(200,{'Content-Type':'audio/mpeg','icy-metaint':String(MI),'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'icy-metaint'});
  return res.end(Buffer.concat([W.subarray(0,MI),md,W.subarray(MI,2*MI),Buffer.from([0])]))}
 if(ep==='stream'){const rg=/bytes=(\d+)-(\d*)/.exec(req.headers.range||'');  // Range support, so the player can seek like on a real server
  if(rg){const a=+rg[1],z=rg[2]?Math.min(+rg[2],W.length-1):W.length-1;res.writeHead(206,{'Content-Type':'audio/wav','Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+z+'/'+W.length,'Content-Length':z-a+1,'Access-Control-Allow-Origin':'*'});return res.end(W.subarray(a,z+1))}
  res.writeHead(200,{'Content-Type':'audio/wav','Accept-Ranges':'bytes','Content-Length':W.length,'Access-Control-Allow-Origin':'*'});return res.end(W)}
 const size=+q.size||30,off=+q.offset||0;
 switch(ep){
 case 'ping':return ok(res,{});
 case 'getMusicFolders':return ok(res,{musicFolders:{musicFolder:[{id:1,name:'Music'},{id:2,name:'Classical'}]}});
 case 'getAlbumList2':{let l=albums.filter(a=>inLib(a,q.musicFolderId));if(q.type==='random')l.sort(()=>Math.random()-.5);if(q.type==='highest')l=l.filter(a=>a.userRating).sort((a,b)=>b.userRating-a.userRating);if(q.type==='alphabeticalByName')l.sort((a,b)=>a.name.localeCompare(b.name));if(q.type==='byGenre')l=l.filter(a=>a.genre===q.genre);if(q.type==='starred')l=l.filter(a=>a.starred);return ok(res,{albumList2:{album:l.slice(off,off+size)}})}
 case 'getAlbum':{const a=albums.find(x=>x.id===q.id);return ok(res,{album:Object.assign({},a,{song:songs.filter(s=>s.albumId===a.id)},a.id==='al11'?{discTitles:[{disc:1,title:'Studio'},{disc:2,title:'Live at the Roundhouse'}]}:{},a.id==='al4'?{releaseTypes:['Album','Live']}:{},a.id==='al3'?{releaseTypes:['Album'],isCompilation:true}:{},a.id==='al6'?{releaseTypes:['Album','Compilation'],isCompilation:true}:{},a.id==='al11'?{recordLabels:[{name:'Warp Records'}]}:{},a.id==='al25'?{recordLabels:[{name:'Hyperdub'},{name:'Kode9'}]}:{})})}
 case 'getArtists':return ok(res,{artists:{index:[{name:'A',artist:artists}]}});
 case 'getArtist':{const a=artists.find(x=>x.id===q.id);return ok(res,{artist:Object.assign({},a,{album:albums.filter(x=>x.artistId===a.id)})})}
 case 'getAlbumInfo2':return ok(res,{albumInfo:q.id==='al25'?{notes:'Awake Vol. 2 is the second part of a series recorded over one winter in a converted church in <a href="https://en.wikipedia.org/wiki/Cornwall">Cornwall</a>. Built around long-form modular patches and field recordings of the coast, the album moves between dense, slowly shifting drones and sparse rhythmic pieces, and was mixed live to tape in a single session.<br><br>It was later reissued with two previously unreleased tracks and new artwork by the original designer. <a href="https://www.last.fm/music/x">Read more on Last.fm</a>'}:{}});
      case 'getArtistInfo2':return ok(res,{artistInfo2:{biography:Array(5).fill('An influential electronic musician known for intricate rhythms and textures, whose albums shaped ambient and IDM for decades.').join(' ')+'<br><br>Second paragraph: born in Cornwall, later based in London.<br/><br/>Source: Wikipedia',similarArtist:artists.slice(3,9)}});
 case 'getTopSongs':return ok(res,{topSongs:{song:songs.filter(s=>s.artist===q.artist).slice(0,10)}});
 case 'getSimilarSongs2':return ok(res,{similarSongs2:{song:songs.slice(40,60)}});
 case 'getInternetRadioStations':return ok(res,{internetRadioStations:{internetRadioStation:[{id:'rs1',name:'Radio Paradise',coverArt:'ra-rs1_1',streamUrl:'http://localhost:4533/rest/stream.view?id=radio1',homePageUrl:'https://radioparadise.com'},{id:'rs2',name:'ΕΡΤ Τρίτο Πρόγραμμα',streamUrl:'http://localhost:4533/rest/stream.view?id=radio2',homePageUrl:'https://www.ertecho.gr/radio/trito/'},{id:'rs3',name:'Broken Station',streamUrl:'http://localhost:9/none.mp3'}]}});
 case 'getPlaylists':return ok(res,{playlists:{playlist:playlists.map(p=>({id:p.id,name:p.name,owner:p.owner,comment:p.comment,public:!!p.public,songCount:p.songCount,duration:p.duration,coverArt:p.coverArt,created:'2026-01-10T10:00:00Z',changed:p.changed||'2026-10-02T18:30:00Z'}))}});
 case 'getPlaylist':{const p=playlists.find(x=>x.id===q.id);return ok(res,{playlist:Object.assign({},p,{entry:p.ids,ids:undefined})})}
 case 'getGenres':return ok(res,{genres:{genre:genres.map(g=>({value:g,songCount:songs.filter(s=>s.genre===g).length,albumCount:albums.filter(a=>a.genre===g).length}))}});
 case 'search3':{const t=(q.query||'').toLowerCase().replace(/"/g,'');const m=x=>!t||(x.name||x.title).toLowerCase().includes(t);return ok(res,{searchResult3:{artist:artists.filter(m).slice(+q.artistOffset||0,(+q.artistOffset||0)+(+q.artistCount)),album:albums.filter(x=>m(x)&&inLib(x,q.musicFolderId)).slice(0,+q.albumCount),song:songs.filter(x=>m(x)&&inLib(x,q.musicFolderId)).slice(+q.songOffset||0,(+q.songOffset||0)+(+q.songCount))}})}
 case 'getStarred2':return ok(res,{starred2:{artist:artists.filter(a=>a.starred),album:albums.filter(a=>a.starred&&inLib(a,q.musicFolderId)),song:songs.filter(s=>s.starred&&inLib(s,q.musicFolderId))}});
 case 'star':case 'unstar':return ok(res,{});
 case 'setRating':{const all=[...songs,...albums,...artists];const o=all.find(x=>x.id===q.id);if(o)o.userRating=+q.rating||undefined;return ok(res,{})}
 case 'getIndexes':return ok(res,{indexes:{index:[{name:'#',artist:artists.map(a=>({id:'d-'+a.id,name:a.name}))}]}});
 case 'getMusicDirectory':{const id=q.id;if(id.startsWith('d-al')){const al=albums.find(a=>'d-'+a.id===id);return ok(res,{directory:{id,child:songs.filter(x=>al&&x.albumId===al.id).map(x=>Object.assign({isDir:false},x))}})}const ar=artists.find(a=>'d-'+a.id===id);return ok(res,{directory:{id,child:albums.filter(a=>ar&&a.artistId===ar.id).map(a=>({id:'d-'+a.id,title:a.name,isDir:true}))}})}
 case 'getRandomSongs':return ok(res,{randomSongs:{song:songs.filter(x=>inLib(x,q.musicFolderId)).sort(()=>Math.random()-.5).slice(0,size)}});
 case 'scrobble':return ok(res,{});
 case 'getLyricsBySongId':return ok(res,{lyricsList:{structuredLyrics:[{synced:true,line:Array.from({length:30},(_,i)=>({start:i*400,value:['Floating through the static','Μέσα στη νύχτα','Signals in the dark','We fade into the light','','Over and over again'][i%6]}))}]}});
 default:return ok(res,{});
 }}).listen(4533,()=>console.log('mock on 4533'));
