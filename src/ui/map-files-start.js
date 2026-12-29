// Runs before the large game scripts so the player can pause the first map.
;(()=>{
  const button=document.getElementById('map-files-boot');
  const query=new URLSearchParams(location.search);
  const zh=(query.get('lang')||navigator.language||'zh').toLowerCase().startsWith('zh');
  button.textContent=zh?'加载本地地形包':'Load local terrain';
  button.hidden=false;
  button.onclick=()=>{
    window.localPackRequested=true;
    button.disabled=true;
    button.textContent=zh?'游戏载入后将先选择地形包':'Choose terrain when the game is ready';
  };
  if(query.get('localPack')==='1')button.onclick();
})();
