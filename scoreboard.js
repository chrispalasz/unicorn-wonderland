const colors=['#7155af','#197d71','#a34d69'];
export const seatColor=seat=>colors[seat%colors.length] ?? colors[0];

export class Scoreboard{
  constructor(view){
    this.view=view;
    this.signature='';
  }

  show(scores,local){
    const signature=JSON.stringify([scores,local]);
    if(this.signature===signature)return;
    this.signature=signature;
    const reusedSeat=new Set(scores.map(score=>score.seat)).size<scores.length;
    this.view.classList.toggle('reused-seats',reusedSeat);
    const rows=scores.map(score=>{
      const row=document.createElement('div');
      row.className='tally';
      row.setAttribute('role','listitem');
      row.style.setProperty('--seat',seatColor(score.seat));
      if(score.id===local)row.classList.add('own-tally');
      const mascot=document.createElement('span');
      mascot.className='tally-animal';
      mascot.dataset.animal=score.name;
      const playerNumber=(score.order??score.seat)+1;
      if(reusedSeat)mascot.dataset.player=String(playerNumber);
      mascot.setAttribute('role','img');
      mascot.setAttribute('aria-label',(score.id===local?'You, player ':'Player ')+playerNumber+', '+score.name);
      row.append(mascot);
      for(const [icon,count,word] of [['snack',score.snacks,'snacks eaten'],['flower',score.flowers,'flowers made']]){
        const metric=document.createElement('span');
        metric.className='tally-metric';
        metric.setAttribute('role','img');
        metric.setAttribute('aria-label',count+' '+word);
        const symbol=document.createElement('span');
        symbol.className='tally-icon '+icon;
        symbol.setAttribute('aria-hidden','true');
        const number=document.createElement('span');
        number.className='tally-value';
        number.textContent=String(count);
        number.setAttribute('aria-hidden','true');
        metric.append(symbol,number);
        row.append(metric);
      }
      return row;
    });
    this.view.replaceChildren(...rows);
  }
}