export const frames = Object.freeze({unicorn:0,rex:1,flower:2,strawberry:3,giraffe:0,shark:1,tree:4,bush:5,rocks:6,wildflowers:7});
export const actorSheets = {giraffe:'animal-duo',shark:'animal-duo'};
export function sprite(scene,x,y,name,size=128) {
  return scene.add.image(x,y,actorSheets[name] ?? 'meadow-art',frames[name]).setOrigin(.5,123/128).setScale(size/128);
}