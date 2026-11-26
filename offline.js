window.addEventListener('load',()=>{
  if(window.isSecureContext && 'serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
  }
});